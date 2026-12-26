// Option payante (D7) : le style créatif de la vitrine (thème scène/néon,
// cartes billet) est réservé aux paliers Pro/Custom. Sans cette option,
// la vitrine reste sur le thème sobre clair/sombre commun à toute la
// plateforme (D6). Même mécanisme que portfolioActif (cf.
// src/lib/vitrine-portfolio.ts) : suit le registre central, repli sur
// STYLE_CREATIF_ACTIF (réglage manuel local, utile en développement).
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
    return (corps.options ?? []).includes("style_creatif_vitrine");
  } catch {
    return undefined;
  }
}

export async function styleCreatifActif(): Promise<boolean> {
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

  return dernierResultat ?? process.env.STYLE_CREATIF_ACTIF === "true";
}
