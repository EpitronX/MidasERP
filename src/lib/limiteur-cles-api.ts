// Limiteur de débit par clé API publique via Postgres (T-024 / T-022).
// Réutilise le modèle de `src/lib/limiteur.ts` (table `rate_limit_counters`),
// avec fenêtres et seuils configurables par clé API (cleId du JWT).
//
// API async (Promise) : les routes consommatrices doivent `await` les appels.
//
// Choix de résilience (fail-open) : en cas d'erreur DB (table absente,
// migration pas encore appliquée, panne réseau), on laisse passer la
// requête (ne pas bloquer les intégrations légitimes). L'erreur est loggée
// pour alerter l'équipe. Ce comportement est documenté ici et non
// configurable : le limiteur ne doit jamais devenir un point de défaillance unique.
//
// Clé de comptage : `api:cle:<cleId>:<route>:<droit>` — une clé par API key,
// par route, par type d'opération (lecture/ecriture). Permet des seuils
// distincts selon la sensibilité de l'endpoint.

import { db } from "@/db";
import { compteursRateLimit } from "@/db/schema-metier";
import { eq, sql } from "drizzle-orm";

export type ConfigDebitCleApi = {
  /** Nombre max de requêtes acceptées dans la fenêtre. */
  maxRequetes: number;
  /** Fenêtre glissante en millisecondes. */
  fenetreMs: number;
};

// Seuils par défaut (peuvent être surchargés par la route ou via configuration palier).
export const DEFAUT_CLE_API_LECTURE: ConfigDebitCleApi = {
  maxRequetes: 120,
  fenetreMs: 60_000,
};
export const DEFAUT_CLE_API_ECRITURE: ConfigDebitCleApi = {
  maxRequetes: 30,
  fenetreMs: 60_000,
};

/** Seuil pour la vérification de licence (route registre) : 600 requêtes / minute. */
export const QUOTA_LICENCE_VERIFIER: ConfigDebitCleApi = {
  maxRequetes: 600,
  fenetreMs: 60_000,
};

function calculerExpiration(fenetreMs: number): Date {
  return new Date(Date.now() + fenetreMs);
}

function cleExpiree(expireLe: Date): boolean {
  return expireLe.getTime() <= Date.now();
}

async function nettoyerSiExpire(cle: string): Promise<void> {
  try {
    const [ligne] = await db
      .select({ expireLe: compteursRateLimit.expireLe })
      .from(compteursRateLimit)
      .where(eq(compteursRateLimit.cle, cle))
      .limit(1);
    if (ligne && cleExpiree(ligne.expireLe)) {
      await db.delete(compteursRateLimit).where(eq(compteursRateLimit.cle, cle));
    }
  } catch {
    // Fail-open : on ignore l'erreur de nettoyage, l'upsert suivant
    // gérera le cas (clé absente = nouveau compteur).
  }
}

/**
 * Construit la clé de comptage pour une clé API.
 * Format : `api:cle:<cleId>:<route>:<action>`
 * Exemple : `api:cle:abc123:evenements:lecture`, `api:cle:abc123:licence:verifier`
 */
export function construireCleComptage(
  cleId: string,
  route: string,
  action: string,
): string {
  return `api:cle:${cleId}:${route}:${action}`;
}

/**
 * Vérifie si une clé API a atteint le plafond pour une route/action donnés.
 * Retourne true si limité, false sinon.
 * En cas d'erreur DB : fail-open (false) + console.error.
 */
export async function estLimiteCleApi(
  cleId: string,
  route: string,
  action: string,
  config: ConfigDebitCleApi,
): Promise<boolean> {
  const cle = construireCleComptage(cleId, route, action);
  try {
    await nettoyerSiExpire(cle);
    const [ligne] = await db
      .select({ compteur: compteursRateLimit.compteur })
      .from(compteursRateLimit)
      .where(eq(compteursRateLimit.cle, cle))
      .limit(1);
    return (ligne?.compteur ?? 0) >= config.maxRequetes;
  } catch (erreur) {
    console.error("[limiteur-cles-api] estLimiteCleApi erreur DB, fail-open:", erreur);
    return false; // fail-open : ne pas bloquer si la DB est indisponible
  }
}

/**
 * Incrémente le compteur pour une clé API (upsert atomique).
 * Crée la ligne avec compteur=1 si absente, sinon incrémente.
 * En cas d'erreur DB : fail-open (ne rien faire) + console.error.
 */
export async function enregistrerRequeteCleApi(
  cleId: string,
  route: string,
  action: string,
  config: ConfigDebitCleApi,
): Promise<void> {
  const cle = construireCleComptage(cleId, route, action);
  try {
    const expiration = calculerExpiration(config.fenetreMs);
    await db
      .insert(compteursRateLimit)
      .values({
        cle,
        compteur: 1,
        expireLe: expiration,
      })
      .onConflictDoUpdate({
        target: compteursRateLimit.cle,
        set: {
          compteur: sql`${compteursRateLimit.compteur} + 1`,
          expireLe: expiration, // rafraîchit la fenêtre à chaque requête
          misAJourLe: new Date(),
        },
      });
  } catch (erreur) {
    console.error("[limiteur-cles-api] enregistrerRequeteCleApi erreur DB, fail-open:", erreur);
    // fail-open : on ne bloque pas l'intégration si le compteur échoue
  }
}

/**
 * Réinitialise (supprime) le compteur pour une clé API.
 * Utilisé en test ou après révocation de clé.
 * En cas d'erreur DB : fail-open + console.error.
 */
export async function reinitialiserCleApi(
  cleId: string,
  route: string,
  action: string,
): Promise<void> {
  const cle = construireCleComptage(cleId, route, action);
  try {
    await db.delete(compteursRateLimit).where(eq(compteursRateLimit.cle, cle));
  } catch (erreur) {
    console.error("[limiteur-cles-api] reinitialiserCleApi erreur DB, fail-open:", erreur);
  }
}

/**
 * Vérifie et consomme une unité de débit pour une clé API.
 * À appeler en PREMIÈRE ligne du handler, après vérification du JWT
 * (pour avoir le `cleId`) et avant tout traitement métier.
 *
 * Renvoie null si la requête passe, sinon une NextResponse 429.
 */
import { type NextRequest, NextResponse } from "next/server";

export async function verifierDebitCleApi(
  request: NextRequest,
  cleId: string,
  route: string,
  action: string,
  config: ConfigDebitCleApi,
): Promise<NextResponse | null> {
  const limite = await estLimiteCleApi(cleId, route, action, config);
  if (limite) {
    return NextResponse.json(
      { error: "Trop de requêtes, réessayez plus tard" },
      {
        status: 429,
        headers: { "retry-after": String(Math.ceil(config.fenetreMs / 1000)) },
      },
    );
  }
  // Enregistre la requête (compteur + 1) seulement si pas limitée
  await enregistrerRequeteCleApi(cleId, route, action, config);
  return null;
}

/**
 * Variante RFC 7807 (problem+json) de `verifierDebitCleApi`, pour les routes
 * `/api/public/v1/*` (même format que `reponseProbleme` de
 * `src/lib/api-publique-v1.ts`). Renvoie null si la requête passe ;
 * sinon convertit la réponse 429 en problem+json en conservant l'en-tête
 * `retry-after`.
 */
export async function verifierDebitCleApiProbleme(
  request: NextRequest,
  cleId: string,
  route: string,
  action: string,
  config: ConfigDebitCleApi,
): Promise<NextResponse | null> {
  const refus = await verifierDebitCleApi(request, cleId, route, action, config);
  if (refus === null || refus.status !== 429) return refus;

  const retryAfter = refus.headers.get("retry-after");
  const reponse = NextResponse.json(
    {
      type: "about:blank",
      title: "Trop de requêtes",
      status: 429,
      detail: "Quota de requêtes dépassé, réessayez plus tard.",
    },
    { status: 429 },
  );
  // NextResponse.json force application/json : on impose le type RFC 7807.
  reponse.headers.set("content-type", "application/problem+json");
  if (retryAfter !== null) reponse.headers.set("retry-after", retryAfter);
  return reponse;
}
