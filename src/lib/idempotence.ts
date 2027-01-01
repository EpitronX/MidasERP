/**
 * Middleware d'idempotence pour les routes API critiques (POST).
 *
 * Objectif : éviter les doubles effets (double paiement, double création de billet,
 * double écriture comptable, etc.) quand un client rejoue la même requête (retry
 * réseau, double-clic, webhook livré plusieurs fois).
 *
 * Stratégie : clé d'idempotence côté client (`Idempotency-Key`) + empreinte SHA-256
 * du corps de requête, persistées en base Postgres (table `clefs_idempotence`).
 * Pas de Redis : la source de vérité est la base, cohérente avec le reste de l'ERP.
 *
 * Cas gérés :
 * - même clé + même corps + réponse déjà stockée  -> rejeu de la réponse stockée
 * - même clé + corps différent                     -> 409 Conflict
 * - clé absente sur route critique                 -> 400 (si requis)
 * - clé inconnue / expirée                         -> traitement normal puis enregistrement
 */
import { and, eq, lt } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { clefsIdempotence } from "@/db/schema-metier";

/** Nom de l'en-tête HTTP transportant la clé d'idempotence. */
export const ENTETE_IDEMPOTENCE = "Idempotency-Key";

/** Durée de vie par défaut d'une clé d'idempotence (en heures). */
const TTL_HEURES_DEFAUT = 24;

export type OptionsIdempotence = {
  /**
   * Si true (défaut), l'en-tête `Idempotency-Key` est obligatoire.
   * Si false, l'absence d'en-tête laisse passer la requête sans vérification
   * (utile pour des appels internes/legacy non encore instrumentés).
   */
  requis?: boolean;
  /** Durée de vie de la clé en heures (défaut : 24, ou `IDEMPOTENCE_TTL_HOURS`). */
  ttlHeures?: number;
};

export type ResultatIdempotence = {
  /** true = la requête peut être traitée normalement. */
  valide: boolean;
  /** Réponse à renvoyer immédiatement (rejeu ou conflit). Présente quand valide=false. */
  reponseExistante?: Response;
};

/**
 * Calcule l'empreinte SHA-256 hexadécimale d'une chaîne.
 * Utilise l'API Web Crypto (native Node/Edge), sans dépendance externe.
 */
async function calculerEmpreinte(contenu: string): Promise<string> {
  const donnees = new TextEncoder().encode(contenu);
  const empreinte = await crypto.subtle.digest("SHA-256", donnees);
  return Array.from(new Uint8Array(empreinte))
    .map((octet) => octet.toString(16).padStart(2, "0"))
    .join("");
}

function lireTtlHeures(options?: OptionsIdempotence): number {
  if (typeof options?.ttlHeures === "number" && Number.isFinite(options.ttlHeures) && options.ttlHeures > 0) {
    return options.ttlHeures;
  }
  const brut = process.env.IDEMPOTENCE_TTL_HOURS;
  if (brut) {
    const parse = Number(brut);
    if (Number.isFinite(parse) && parse > 0) return parse;
  }
  return TTL_HEURES_DEFAUT;
}

function calculerExpiration(ttlHeures: number): Date {
  return new Date(Date.now() + ttlHeures * 60 * 60 * 1000);
}

/**
 * Vérifie si une clé d'idempotence a déjà été traitée pour le même corps de requête.
 *
 * @param request - Requête entrante (conservée pour signature stable / évolution future).
 * @param clef - Valeur de l'en-tête `Idempotency-Key`.
 * @param corpsRequete - Corps de requête brut (chaîne) utilisé pour calculer l'empreinte.
 */
export async function verifierIdempotence(
  _request: Request,
  clef: string,
  corpsRequete: string,
): Promise<ResultatIdempotence> {
  void _request;

  const corpsHash = await calculerEmpreinte(corpsRequete);
  const maintenant = new Date();

  const [existante] = await db
    .select()
    .from(clefsIdempotence)
    .where(eq(clefsIdempotence.clef, clef))
    .limit(1);

  if (!existante) {
    return { valide: true };
  }

  // Clé expirée : on la supprime pour laisser place à un nouveau traitement.
  if (existante.expireLe <= maintenant) {
    await db.delete(clefsIdempotence).where(eq(clefsIdempotence.clef, clef));
    return { valide: true };
  }

  // Même clé mais corps différent : refus explicite (risque de réutilisation accidentelle).
  if (existante.corpsRequeteHash !== corpsHash) {
    return {
      valide: false,
      reponseExistante: NextResponse.json(
        { error: "Idempotency-Key déjà utilisée avec un corps différent" },
        { status: 409 },
      ),
    };
  }

  // Même clé + même corps + réponse déjà stockée : rejeu déterministe.
  if (existante.reponseStatus !== null) {
    const corps = existante.reponseBody ?? null;
    // 204 No Content : pas de corps JSON à renvoyer.
    if (existante.reponseStatus === 204) {
      return {
        valide: false,
        reponseExistante: new NextResponse(null, {
          status: 204,
          headers: { "Idempotency-Replayed": "true" },
        }),
      };
    }
    return {
      valide: false,
      reponseExistante: NextResponse.json(corps, {
        status: existante.reponseStatus,
        headers: { "Idempotency-Replayed": "true" },
      }),
    };
  }

  // Même clé + même corps mais aucune réponse stockée (requête en cours) :
  // on refuse pour éviter un double traitement concurrent.
  return {
    valide: false,
    reponseExistante: NextResponse.json(
      { error: "Une requête avec cette clé d'idempotence est déjà en cours de traitement" },
      { status: 409 },
    ),
  };
}

/**
 * Enregistre la réponse d'une requête traitée avec succès (ou erreur métier)
 * afin de pouvoir la rejouer en cas de retry avec la même clé.
 *
 * Utilise un upsert sur la clé pour rester sûr en cas de course résiduelle.
 */
export async function enregistrerReponse(
  clef: string,
  methode: string,
  chemin: string,
  corpsHash: string,
  status: number,
  body: unknown,
  ttlHeures?: number,
): Promise<void> {
  const maintenant = new Date();
  const expireLe = calculerExpiration(lireTtlHeures({ ttlHeures }));

  await db
    .insert(clefsIdempotence)
    .values({
      clef,
      methode,
      chemin,
      corpsRequeteHash: corpsHash,
      reponseStatus: status,
      reponseBody: body,
      utiliseeLe: maintenant,
      expireLe,
    })
    .onConflictDoUpdate({
      target: clefsIdempotence.clef,
      set: {
        methode,
        chemin,
        corpsRequeteHash: corpsHash,
        reponseStatus: status,
        reponseBody: body,
        utiliseeLe: maintenant,
        expireLe,
      },
    });
}

/**
 * Supprime les clés d'idempotence expirées.
 * Destiné à être appelé par un cron de maintenance.
 *
 * @returns Nombre de lignes supprimées.
 */
export async function nettoyerIdempotence(expireAvant: Date): Promise<number> {
  const supprimees = await db
    .delete(clefsIdempotence)
    .where(lt(clefsIdempotence.expireLe, expireAvant))
    .returning({ id: clefsIdempotence.id });
  return supprimees.length;
}

/**
 * Réserve une clé d'idempotence avant traitement.
 * Retourne false si la clé est déjà réservée (course concurrente).
 */
async function reserverClef(
  clef: string,
  methode: string,
  chemin: string,
  corpsHash: string,
  ttlHeures: number,
): Promise<boolean> {
  const maintenant = new Date();
  const expireLe = calculerExpiration(ttlHeures);

  // Nettoie une éventuelle clé expirée résiduelle (sécurité supplémentaire).
  await db
    .delete(clefsIdempotence)
    .where(and(eq(clefsIdempotence.clef, clef), lt(clefsIdempotence.expireLe, maintenant)));

  const inserees = await db
    .insert(clefsIdempotence)
    .values({
      clef,
      methode,
      chemin,
      corpsRequeteHash: corpsHash,
      reponseStatus: null,
      reponseBody: null,
      utiliseeLe: maintenant,
      expireLe,
    })
    .onConflictDoNothing({ target: clefsIdempotence.clef })
    .returning({ id: clefsIdempotence.id });

  return inserees.length > 0;
}

/**
 * Lit le corps d'une réponse JSON sans consommer l'original.
 * Retourne `null` si le corps n'est pas du JSON valide.
 */
async function lireCorpsReponseJson(reponse: Response): Promise<unknown> {
  try {
    const texte = await reponse.clone().text();
    if (!texte) return null;
    return JSON.parse(texte) as unknown;
  } catch {
    return null;
  }
}

/**
 * Enveloppe un handler Next.js pour appliquer automatiquement l'idempotence.
 *
 * - Extrait `Idempotency-Key` (obligatoire par défaut sur POST).
 * - Calcule l'empreinte SHA-256 du corps.
 * - Rejoue la réponse stockée si la clé a déjà été traitée avec le même corps.
 * - Refuse (409) si la même clé est réutilisée avec un corps différent.
 * - Réserve la clé avant traitement pour limiter les doubles exécutions concurrentes.
 * - Enregistre la réponse après traitement (sauf réponses 5xx, pour autoriser un retry).
 */
export function avecIdempotence<TContext = unknown>(
  handler: (request: NextRequest, context: TContext) => Promise<Response> | Response,
  options?: OptionsIdempotence,
): (request: NextRequest, context: TContext) => Promise<Response> {
  const requis = options?.requis ?? true;
  const ttlHeures = lireTtlHeures(options);

  return async (request: NextRequest, context: TContext): Promise<Response> => {
    const clefBrute = request.headers.get(ENTETE_IDEMPOTENCE);
    const clef = clefBrute?.trim();

    if (!clef) {
      if (requis) {
        return NextResponse.json(
          { error: "En-tête Idempotency-Key requis" },
          { status: 400 },
        );
      }
      return await handler(request, context);
    }

    // On lit le corps en clone pour ne pas consommer le flux du handler.
    const corpsRequete = await request.clone().text();
    const corpsHash = await calculerEmpreinte(corpsRequete);

    // Vérification préalable (rejeu / conflit de hash / en cours).
    const verification = await verifierIdempotence(request, clef, corpsRequete);
    if (!verification.valide) {
      return verification.reponseExistante as Response;
    }

    // Réservation atomique (insert ... on conflict do nothing) pour limiter la course.
    const reservee = await reserverClef(
      clef,
      request.method.toUpperCase(),
      new URL(request.url).pathname,
      corpsHash,
      ttlHeures,
    );

    if (!reservee) {
      // Course : une autre requête a réservé la clé entre la vérification et l'insert.
      // On revérifie pour rejouer la réponse si elle est maintenant disponible.
      const reverification = await verifierIdempotence(request, clef, corpsRequete);
      if (!reverification.valide) {
        return reverification.reponseExistante as Response;
      }
      // Cas très rare : clé réservée puis expirée/supprimée entre-temps. On refuse
      // prudemment pour éviter un double traitement.
      return NextResponse.json(
        { error: "Conflit d'idempotence, veuillez réessayer" },
        { status: 409 },
      );
    }

    try {
      const reponse = await handler(request, context);

      // On ne persiste pas les réponses 5xx : elles doivent pouvoir être retentées.
      if (reponse.status < 500) {
        const body = await lireCorpsReponseJson(reponse);
        await enregistrerReponse(
          clef,
          request.method.toUpperCase(),
          new URL(request.url).pathname,
          corpsHash,
          reponse.status,
          body,
          ttlHeures,
        );
      } else {
        // Réponse serveur en erreur : on libère la clé pour autoriser un retry.
        await db.delete(clefsIdempotence).where(eq(clefsIdempotence.clef, clef));
      }

      return reponse;
    } catch (erreur) {
      // En cas d'exception inattendue, on libère la clé pour ne pas bloquer les retries.
      await db.delete(clefsIdempotence).where(eq(clefsIdempotence.clef, clef));
      throw erreur;
    }
  };
}




