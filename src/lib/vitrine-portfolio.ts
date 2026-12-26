// Option payante (hébergement supplémentaire : événements à venir et
// informations générales affichés publiquement), distincte du module
// Pages publiques de base.
//
// Activation automatique : suit la souscription enregistrée au registre
// central (options_abonnement), via /api/licence/verifier — en cohérence
// avec D13 (vérification non bloquante, le conteneur client doit
// tolérer l'indisponibilité du registre). Mise en cache en mémoire pour
// éviter un appel réseau à chaque requête ; si le registre ne répond pas,
// on retombe sur la dernière valeur connue, ou sur VITRINE_PORTFOLIO_ACTIVE
// (réglage manuel local) si aucune valeur n'a encore été obtenue — utile
// aussi en développement, sans registre central disponible.
const DUREE_CACHE_MS = 5 * 60 * 1000;

let dernierResultat: boolean | undefined;
let dernierAppel = 0;

async function interrogerRegistre(): Promise<boolean | undefined> {
  const urlRegistre = process.env.REGISTRE_URL;
  const clientId = process.env.CLIENT_ID;
  if (!urlRegistre || !clientId) return undefined;

  try {
    const reponse = await fetch(
      `${urlRegistre}/api/licence/verifier?clientId=${encodeURIComponent(clientId)}`,
      { signal: AbortSignal.timeout(3000) },
    );
    if (!reponse.ok) return undefined;

    const corps = (await reponse.json()) as { options?: string[] };
    return (corps.options ?? []).includes("portfolio_vitrine");
  } catch {
    return undefined;
  }
}

export async function portfolioActif(): Promise<boolean> {
  const maintenant = Date.now();
  if (dernierResultat !== undefined && maintenant - dernierAppel < DUREE_CACHE_MS) {
    return dernierResultat;
  }

  const resultat = await interrogerRegistre();
  if (resultat !== undefined) {
    dernierResultat = resultat;
    dernierAppel = maintenant;
    return resultat;
  }

  // Registre injoignable ou non configuré (développement local, par
  // exemple) : repli sur le dernier résultat connu, sinon sur le réglage
  // manuel du conteneur.
  return dernierResultat ?? process.env.VITRINE_PORTFOLIO_ACTIVE === "true";
}
