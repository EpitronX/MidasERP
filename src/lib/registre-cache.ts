// Fabrique un vérificateur de caractéristique client (palier, option
// payante...) auprès du registre central, via /api/licence/verifier, avec
// mise en cache en mémoire et repli en cas d'indisponibilité. Factorisé
// depuis src/lib/vitrine-portfolio.ts et src/lib/ged-activation.ts, qui
// partageaient exactement cette logique.
//
// Activation automatique : suit l'état enregistré au registre central, en
// cohérence avec D13 (vérification non bloquante, le conteneur client doit
// tolérer l'indisponibilité du registre). Si le registre ne répond pas, on
// retombe sur la dernière valeur connue, ou sur `repliEnvVar` (réglage
// manuel local) si aucune valeur n'a encore été obtenue, utile aussi en
// développement sans registre central disponible.
const DUREE_CACHE_MS = 5 * 60 * 1000;

export function creerVerificateurRegistre(
  extraire: (corps: unknown) => boolean | undefined,
  repliEnvVar: string,
): () => Promise<boolean> {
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

      return extraire(await reponse.json());
    } catch {
      return undefined;
    }
  }

  return async function verifier(): Promise<boolean> {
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

    return dernierResultat ?? process.env[repliEnvVar] === "true";
  };
}
