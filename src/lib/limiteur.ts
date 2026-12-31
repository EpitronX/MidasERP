// Limiteur de tentatives partagé via Postgres (T-024).
// Remplace l'ancien Map en mémoire par une table `rate_limit_counters`
// pour supporter plusieurs instances derrière un répartiteur de charge.
// Fenêtre glissante de 15 min gérée par expiration (expireLe) : l'upsert
// atomique incrémente et renvoie le compteur actuel ; le nettoyage des
// lignes expirées est paresseux (au prochain accès sur la même clé).
//
// API async (Promise) : rupture assumée — les 5 routes consommatrices
// doivent `await` les appels.
//
// Choix de résilience (fail-open) : en cas d'erreur DB (table absente,
// migration pas encore appliquée, panne réseau), on laisse passer la
// requête (ne pas verrouiller les utilisateurs). L'erreur est loggée
// pour alerter l'équipe. Ce comportement est documenté ici et non
// configurable : le limiteur est critique pour l'auth, mais ne doit
// jamais devenir un point de défaillance unique.

import { db } from "@/db";
import { compteursRateLimit } from "@/db/schema-metier";
import { eq, sql } from "drizzle-orm";

const FENETRE_MS = 15 * 60 * 1000; // 15 minutes
const TENTATIVES_MAX = 5;

function calculerExpiration(): Date {
  return new Date(Date.now() + FENETRE_MS);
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
 * Vérifie si une clé a atteint le plafond (5 tentatives / 15 min).
 * Retourne true si limité, false sinon.
 * En cas d'erreur DB : fail-open (false) + console.error.
 */
export async function estLimite(cle: string): Promise<boolean> {
  try {
    await nettoyerSiExpire(cle);
    const [ligne] = await db
      .select({ compteur: compteursRateLimit.compteur })
      .from(compteursRateLimit)
      .where(eq(compteursRateLimit.cle, cle))
      .limit(1);
    return (ligne?.compteur ?? 0) >= TENTATIVES_MAX;
  } catch (erreur) {
    console.error("[limiteur] estLimite erreur DB, fail-open:", erreur);
    return false; // fail-open : ne pas bloquer si la DB est indisponible
  }
}

/**
 * Incrémente le compteur d'échecs pour une clé (upsert atomique).
 * Crée la ligne avec compteur=1 si absente, sinon incrémente.
 * En cas d'erreur DB : fail-open (ne rien faire) + console.error.
 */
export async function enregistrerEchec(cle: string): Promise<void> {
  try {
    const expiration = calculerExpiration();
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
          expireLe: expiration, // rafraîchit la fenêtre à chaque échec
          misAJourLe: new Date(),
        },
      });
  } catch (erreur) {
    console.error("[limiteur] enregistrerEchec erreur DB, fail-open:", erreur);
    // fail-open : on ne bloque pas l'utilisateur si le compteur échoue
  }
}

/**
 * Réinitialise (supprime) le compteur pour une clé.
 * Utilisé après une connexion réussie (login) ou manuellement en test.
 * En cas d'erreur DB : fail-open + console.error.
 */
export async function reinitialiser(cle: string): Promise<void> {
  try {
    await db.delete(compteursRateLimit).where(eq(compteursRateLimit.cle, cle));
  } catch (erreur) {
    console.error("[limiteur] reinitialiser erreur DB, fail-open:", erreur);
  }
}