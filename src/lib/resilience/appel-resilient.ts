// Mode dégradé générique : encapsule un appel à un service tiers pour ne
// jamais bloquer l'utilisateur en cas d'indisponibilité externe. En cas
// d'échec immédiat, la tâche est planifiée dans la file d'attente
// (src/lib/file-attente.ts) et rejouée par le worker avec repli
// exponentiel, au lieu de faire échouer la requête de l'utilisateur.
import { planifierTache } from "@/lib/file-attente";
import { ADAPTATEURS, type NomAdaptateur } from "./registre-adaptateurs";

export const NOM_TACHE_APPEL_DIFFERE = "resilience.appel_differe";

export interface DonneesAppelDiffere {
  nomAdaptateur: NomAdaptateur;
  donnees: Record<string, unknown>;
}

export type ResultatAppelResilient =
  | { mode: "immediat" }
  | { mode: "differe" };

/**
 * Exécute un appel tout de suite ; s'il échoue, planifie son rejeu par le
 * worker au lieu de propager l'erreur. À utiliser uniquement pour des
 * actions où un traitement différé a un sens côté métier (ex. envoi en
 * signature, envoi d'un e-mail) — jamais pour une action où l'utilisateur
 * a besoin d'une confirmation immédiate (ex. paiement carte).
 */
export async function executerAvecRepli<
  T extends Record<string, unknown>,
>(
  nomAdaptateur: NomAdaptateur,
  donnees: T,
  appelDirect: () => Promise<void>,
): Promise<ResultatAppelResilient> {
  try {
    await appelDirect();
    return { mode: "immediat" };
  } catch (erreur) {
    console.error(
      `[appel-resilient] échec immédiat de "${nomAdaptateur}", bascule en mode différé :`,
      erreur,
    );
    await planifierTache<DonneesAppelDiffere>(NOM_TACHE_APPEL_DIFFERE, {
      nomAdaptateur,
      donnees,
    });
    return { mode: "differe" };
  }
}

// Appelé uniquement par le worker (src/workers/index.ts) pour traiter une
// tâche différée : retrouve l'adaptateur par son nom et le rejoue. Une
// erreur ici remonte à pg-boss, qui retentera selon sa politique de repli.
export async function traiterAppelDiffere(
  tache: DonneesAppelDiffere,
): Promise<void> {
  const adaptateur = ADAPTATEURS[tache.nomAdaptateur];
  if (!adaptateur) {
    throw new Error(`Adaptateur inconnu : "${tache.nomAdaptateur}"`);
  }
  await adaptateur(tache.donnees as never);
}
