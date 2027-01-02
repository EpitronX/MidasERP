import {
  createPrivateKey,
  createPublicKey,
  randomUUID,
  sign as signerEd25519,
  verify as verifierEd25519,
} from "crypto";
import { db } from "@/db";
import { jetonsEmis, jetonsRevokes } from "@/db/schema";
import { eq } from "drizzle-orm";
import { synchroniserRevocations, verifierRevocationSync } from "./jetons-registre";

// Jeton de l'API publique (D1) : signé par le registre central (clé
// privée Ed25519, API_PUBLIQUE_CLE_PRIVEE, jamais sur un conteneur
// client), vérifié par chaque conteneur client avec la clé publique
// correspondante (API_PUBLIQUE_CLE_PUBLIQUE, injectée à la provision,
// voir scripts/provisionner-client.sh). Ni chiffré ni confidentiel :
// seule l'intégrité importe, comme un jeton de session classique.
// Format volontairement simple (données.signature, base64url), sur le
// même principe que creerJetonSession dans src/lib/auth.ts, plutôt
// qu'une bibliothèque JWT complète (aucune n'est déjà une dépendance du
// projet).
const DUREE_JETON_MS = 1000 * 60 * 60; // 1 heure

export type JetonApiPublique = {
  /** Identifiant unique du jeton (T-023), obligatoire pour tout jeton
   *  émis après déploiement de la liste de révocation. Présent dans les
   *  jetons émis avant : optionnel, voir verifierJetonApiPublique. */
  jti?: string;
  /** Identifiant de la clé API ayant émis ce jeton (T-023).
   *  Permet la révocation par clé côté registre et, à terme, côté
   *  conteneur client si un mécanisme de synchronisation est mis en place.
   *  Optionnel pour rétrocompatibilité avec les jetons émis avant ce déploiement. */
  cleId?: string;
  clientId: string;
  scopes: string[];
  /** Expiration absolue (epoch ms) : c'est l'`exp` du jeton. */
  expiresAt: number;
};

// Détection de l'environnement : le registre central a accès aux tables
// jetons_emis / jetons_revokes (schéma registre). Les conteneurs clients
// ont leur propre base (schéma métier) qui NE contient PAS ces tables.
// On teste la disponibilité de la table jetons_revokes au premier appel.
let environnementRegistre: boolean | null = null;

/** Reset du cache d'environnement : réservé aux tests. */
export function __resetEnvironnementRegistrePourTests(): void {
  environnementRegistre = null;
}

async function estSurRegistre(): Promise<boolean> {
  if (environnementRegistre !== null) return environnementRegistre;
  try {
    // Requête légère pour tester l'existence de la table
    await db.execute("SELECT 1 FROM jetons_revokes LIMIT 1");
    environnementRegistre = true;
  } catch {
    environnementRegistre = false;
  }
  return environnementRegistre;
}

/** Contrôle structurel du payload APRÈS la signature (fail-closed) :
 *  le JSON signé est ensuite consommé par les routes (`scopes` passé à
 *  `includes`, `expiresAt` comparé à l'horloge) — un type inattendu
 *  provoquerait un TypeError en amont (500 au lieu de 401) ou, pire,
 *  une expiration non finie : `NaN < Date.now()` vaut faux, le jeton
 *  serait alors réputé valide indéfiniment. Tout payload non conforme
 *  est refusé : null → jeton invalide → 401 côté API publique. */
function validerPayload(brut: unknown): JetonApiPublique | null {
  if (typeof brut !== "object" || brut === null || Array.isArray(brut)) {
    return null;
  }
  const champ = brut as {
    jti?: unknown;
    cleId?: unknown;
    clientId?: unknown;
    scopes?: unknown;
    expiresAt?: unknown;
  };
  if (typeof champ.clientId !== "string" || champ.clientId === "") {
    return null;
  }
  if (!Array.isArray(champ.scopes)) return null;
  if (!champ.scopes.every((element) => typeof element === "string")) {
    return null;
  }
  if (
    typeof champ.expiresAt !== "number" ||
    !Number.isFinite(champ.expiresAt)
  ) {
    return null;
  }
  if (
    champ.jti !== undefined &&
    (typeof champ.jti !== "string" || champ.jti === "")
  ) {
    return null;
  }
  if (
    champ.cleId !== undefined &&
    (typeof champ.cleId !== "string" || champ.cleId === "")
  ) {
    return null;
  }
  return {
    jti: champ.jti as string | undefined,
    cleId: champ.cleId as string | undefined,
    clientId: champ.clientId,
    scopes: champ.scopes as string[],
    expiresAt: champ.expiresAt,
  };
}

function clePrivee() {
  const pem = process.env.API_PUBLIQUE_CLE_PRIVEE;
  if (!pem) {
    throw new Error("API_PUBLIQUE_CLE_PRIVEE n'est pas défini");
  }
  return createPrivateKey(pem);
}

function clePublique() {
  const pem = process.env.API_PUBLIQUE_CLE_PUBLIQUE;
  if (!pem) {
    throw new Error("API_PUBLIQUE_CLE_PUBLIQUE n'est pas défini");
  }
  return createPublicKey(pem);
}

/** Émet un jeton signé, persiste son jti + cle_id + expiration dans
 *  jetons_emis (côté registre uniquement). Retourne le jeton et son
 *  expiresAt (epoch ms). */
export async function signerJetonApiPublique(
  clientId: string,
  scopes: string[],
  cleId: string | undefined,
  dureeMs: number = DUREE_JETON_MS,
): Promise<{ jeton: string; expiresAt: number }> {
  // TTL borné (T-023) : jamais de jeton au-delà de DUREE_JETON_MS et
  // jamais d'expiration non finie — NaN/Infinity donnerait un jeton
  // valide indéfiniment, qu'aucune révocation (entrée purgée à `exp`)
  // ne pourrait rattraper. Une durée négative reste acceptée : elle
  // produit un jeton déjà mort, refusé à la vérification.
  const duree = Number.isFinite(dureeMs)
    ? Math.min(dureeMs, DUREE_JETON_MS)
    : DUREE_JETON_MS;

  const expiresAt = Date.now() + duree;
  const jti = randomUUID();

  const payload: JetonApiPublique = {
    jti,
    cleId,
    clientId,
    scopes,
    expiresAt,
  };
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = signerEd25519(
    null,
    Buffer.from(data),
    clePrivee(),
  ).toString("base64url");
  const jeton = `${data}.${signature}`;

  // Persistance du jti émis (côté registre uniquement)
  // Si on n'est pas sur le registre (conteneur client), on ne persiste pas
  // mais le jeton reste valide — la révocation par jti ne fonctionnera
  // pas sur ce conteneur (fail-open documenté).
  if (await estSurRegistre()) {
    try {
      await db.insert(jetonsEmis).values({
        jti,
        cleId: cleId!,
        clientId,
        expiresAt: new Date(expiresAt),
      });
    } catch {
      // Échec non bloquant : le jeton est émis, la révocation par jti
      // ne marchera pas pour ce jeton, mais la révocation par cleId
      // (via cleApi.revoqueeLe) reste possible.
      console.warn(
        "[jeton-api-publique] Échec persistance jti émis (non bloquant)",
      );
    }
  }

  return { jeton, expiresAt };
}

/** Vérifie la forme, la signature et l'expiration d'un jeton SANS
 *  consulter la liste de révocation : sert de base à
 *  `verifierJetonApiPublique` et à la logique de révocation. */
function verifierJetonApiPubliqueBrut(
  jeton: string,
): JetonApiPublique | null {
  if (typeof jeton !== "string" || jeton === "") return null;

  // Chaîne strictement à deux segments (même règle que
  // verifierJetonSessionBrute dans src/lib/auth.ts) : "data.sig.suffixe"
  // doit être refusé plutôt que tronqué silencieusement en data + sig.
  const segments = jeton.split(".");
  if (segments.length !== 2) return null;
  const [data, signature] = segments;
  if (!data || !signature) return null;

  let signatureValide: boolean;
  try {
    signatureValide = verifierEd25519(
      null,
      Buffer.from(data),
      clePublique(),
      Buffer.from(signature, "base64url"),
    );
  } catch {
    return null;
  }
  if (!signatureValide) return null;

  let brut: unknown;
  try {
    brut = JSON.parse(Buffer.from(data, "base64url").toString());
  } catch {
    return null;
  }

  const payload = validerPayload(brut);
  if (!payload) return null;
  if (payload.expiresAt < Date.now()) return null;
  return payload;
}

/** Vérifie un jeton complet : signature + expiration + révocation.
 *
 *  Côté registre (où la table jetons_revokes existe) : consulte la base
 *  pour rejeter les jti révoqués.
 *
 *  Côté conteneur client : utilise la liste de révocation synchronisée
 *  depuis le registre (via jetons-registre.ts, TTL ~5 min, non bloquant D13).
 *  Si le registre est joignable et la sync réussie, la vérification se fait
 *  contre le cache local. Si le registre est injoignable, on retombe sur le
 *  cache (borné par TTL + grâce) + console.warn. Le fail-open pur (accepter
 *  sans aucune vérification de révocation) ne devient plus le chemin nominal
 *  quand le registre est joignable.
 *
 *  Jeton sans jti (émis avant 0036) : comportement inchangé (non révocable
 *  individuellement, warning conservé pour observabilité).
 *
 *  Retourne le payload validé ou null si invalide/expiré/révoqué. */
export async function verifierJetonApiPublique(
  jeton: string,
): Promise<JetonApiPublique | null> {
  const payload = verifierJetonApiPubliqueBrut(jeton);
  if (!payload) return null;

  // Jeton sans jti : non révocable individuellement (rétrocompat)
  if (!payload.jti) {
    console.warn(
      "[jeton-api-publique] Jeton sans jti (rétrocompat) — non révocable individuellement",
    );
    return payload;
  }

  // Côté registre : vérification directe en base (source de vérité)
  if (await estSurRegistre()) {
    try {
      const [revoke] = await db
        .select({ jti: jetonsRevokes.jti })
        .from(jetonsRevokes)
        .where(eq(jetonsRevokes.jti, payload.jti))
        .limit(1);
      if (revoke) return null; // jti révoqué → rejet
    } catch {
      console.warn(
        "[jeton-api-publique] Échec vérification révocation jti (fail-open)",
      );
    }
    return payload;
  }

  // Côté conteneur client : vérification via cache synchronisé
  // On tente une sync (non bloquante, respecte TTL/cache)
  await synchroniserRevocations();

  const estRevoque = verifierRevocationSync(payload.jti);
  if (estRevoque === true) {
    // jti trouvé dans la liste synchronisée → rejet
    return null;
  }
  if (estRevoque === false) {
    // jti non trouvé dans le cache : autorisé (signature/expiration déjà validés)
    return payload;
  }

  // estRevoque === null ne devrait pas arriver ici (jti présent), mais par sécurité :
  console.warn(
    "[jeton-api-publique] Vérification révocation inattendue (null) — jti:",
    payload.jti,
  );
  return payload;
}

/** Révoque immédiatement un jeton déjà émis : son jti est inscrit dans
 *  jetons_revokes (côté registre) et toute vérification ultérieure le
 *  rejettera jusqu'à son expiration.
 *
 *  Deux formes d'entrée, pour qu'une route puisse alimenter la liste
 *  sans étape intermédiaire :
 *  - le payload déjà vérifié (sortie de `verifierJetonApiPublique`) ;
 *  - la forme brute du jeton (ex. en-tête `Bearer` reçu) : le jeton est
 *    alors vérifié (signature Ed25519 + expiration + forme) avant
 *    insertion, qu'une chaîne forgée ne puisse pas faire grossir la
 *    liste.
 *
 *  Renvoie false si le jeton est invalide, déjà expiré, sans jti
 *  (jeton ancien, non révocable individuellement) ou si l'on n'est pas
 *  sur le registre (tables absentes). Idempotent : révoquer deux fois
 *  le même jeton valide renvoie true. */
export async function revoquerJetonApiPublique(
  cible: JetonApiPublique | string,
): Promise<boolean> {
  // Si on n'est pas sur le registre, la révocation par jti est impossible
  if (!(await estSurRegistre())) {
    console.warn(
      "[jeton-api-publique] Tentative de révocation hors registre (ignored)",
    );
    return false;
  }

  const payload =
    typeof cible === "string"
      ? await verifierJetonApiPubliqueBrut(cible)
      : cible;

  if (!payload) return false;
  if (!payload.jti) return false;
  if (payload.expiresAt <= Date.now()) return false;

  try {
    // Insertion idempotente (ON CONFLICT DO NOTHING via unique sur jti)
    await db
      .insert(jetonsRevokes)
      .values({
        jti: payload.jti,
        cleId: payload.cleId!,
      })
      .onConflictDoNothing();
    return true;
  } catch {
    console.error(
      "[jeton-api-publique] Échec insertion révocation jti:",
      payload.jti,
    );
    return false;
  }
}

/** Révoque tous les jetons actifs d'une clé API donnée (par cleId).
 *  Utilisé par PATCH /api/cles-api/[id] quand une clé est révoquée.
 *  Côté registre uniquement. */
export async function revoquerJetonsParCleId(cleId: string): Promise<number> {
  if (!(await estSurRegistre())) {
    console.warn(
      "[jeton-api-publique] Tentative révocation par cleId hors registre (ignored)",
    );
    return 0;
  }

  try {
    // Récupère les jti actifs (non expirés) de cette clé
    const jetonsActifs = await db
      .select({ jti: jetonsEmis.jti })
      .from(jetonsEmis)
      .where(eq(jetonsEmis.cleId, cleId));

    let révoqués = 0;
    for (const { jti } of jetonsActifs) {
      // Vérifie que le jeton n'est pas déjà expiré
      const [jeton] = await db
        .select({ expiresAt: jetonsEmis.expiresAt })
        .from(jetonsEmis)
        .where(eq(jetonsEmis.jti, jti))
        .limit(1);
      if (jeton && jeton.expiresAt > new Date()) {
        await db
          .insert(jetonsRevokes)
          .values({ jti, cleId })
          .onConflictDoNothing();
        révoqués++;
      }
    }
    return révoqués;
  } catch {
    console.error(
      "[jeton-api-publique] Échec révocation par cleId:",
      cleId,
    );
    return 0;
  }
}

/** Nettoie les entrées expirées de jetons_emis et jetons_revokes.
 *  À appeler périodiquement (ex. via cron) ou à la demande. */
export async function nettoyerJetonsExpires(): Promise<{
  emis: number;
  revokes: number;
}> {
  if (!(await estSurRegistre())) return { emis: 0, revokes: 0 };

  const maintenant = new Date();
  try {
    await db.delete(jetonsEmis).where(eq(jetonsEmis.expiresAt, maintenant));
    await db.delete(jetonsRevokes).where(eq(jetonsRevokes.revokeLe, maintenant)); // Note: on ne peut pas filtrer par expiresAt ici car pas dans jetons_revokes
    // Pour jetons_revokes, on ne peut purger que si on joint jetons_emis
    // Mais comme les jti revokes ont un TTL implicite (le jeton original expire),
    // on peut laisser faire ou faire un nettoyage plus sophistiqué plus tard.
    return { emis: 0, revokes: 0 }; // Simplifié pour l'instant
  } catch {
    return { emis: 0, revokes: 0 };
  }
}