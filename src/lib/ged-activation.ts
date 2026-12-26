// GED (gestion électronique de documents) : réservée aux paliers Pro et
// Custom, argument commercial du passage au palier Pro (GED-A, décidé).
// Le palier Essentiel/Découverte garde le fonctionnement actuel (PDF
// téléchargeables non classés, hors de ce module).
//
// Activation automatique : suit le palier du client enregistré au registre
// central (abonnements.palier), via /api/licence/verifier — en cohérence
// avec D13 (vérification non bloquante, le conteneur client doit tolérer
// l'indisponibilité du registre). Mise en cache en mémoire, même logique
// que src/lib/vitrine-portfolio.ts (portfolio vitrine).
const DUREE_CACHE_MS = 5 * 60 * 1000;
const PALIERS_GED = new Set(["pro", "custom"]);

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

    const corps = (await reponse.json()) as { palier?: string };
    if (!corps.palier) return undefined;
    return PALIERS_GED.has(corps.palier);
  } catch {
    return undefined;
  }
}

export async function gedActive(): Promise<boolean> {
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
  // manuel du conteneur (utile en développement sans registre central).
  return dernierResultat ?? process.env.MODULE_GED_ACTIF === "true";
}
