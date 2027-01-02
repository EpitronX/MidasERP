// Enchaîne les étapes d'une déconnexion côté client (bouton « Déconnexion ») :
//
//   1. POST /api/auth/logout — fermeture de la session côté serveur ;
//   2. réinitialisation de l'identité de suivi UX (P1-C09 / RGPD) : sans ce
//      point, le module OpenReplay (persistant, sans rechargement de page)
//      conserve l'identité du user précédent après `router.push("/login")` ;
//   3. navigation vers /login.
//
// Chaque étape est en best effort : une étape qui échoue (réseau, tracker)
// ne doit jamais empêcher les suivantes — en particulier la navigation.
// Extrait ici (pur, sans React ni navigateur) pour être testable en unitaire.

export type EtapesDeconnexion = {
  // Fermeture de session (renvoie la réponse HTTP, quel que soit son statut).
  envoyerLogout: () => Promise<unknown>;
  // Purge de l'identité de suivi UX (best effort, peut lever).
  reinitialiserIdentite: () => void;
  // Navigation client vers /login.
  naviguer: () => void;
};

export async function executerDeconnexion({
  envoyerLogout,
  reinitialiserIdentite,
  naviguer,
}: EtapesDeconnexion): Promise<void> {
  try {
    await envoyerLogout();
  } catch {
    // Best effort : la déconnexion se poursuit même si l'appel réseau échoue.
  }

  try {
    reinitialiserIdentite();
  } catch {
    // Best effort : la réinitialisation d'identité ne casse jamais la navigation.
  }

  naviguer();
}
