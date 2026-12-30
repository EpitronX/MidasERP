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
// Fenêtre de grâce bornée pour la réutilisation d'une valeur `true` mise en
// cache lors d'une indisponibilité du registre : au-delà, on bascule en
// fail-closed (false) au lieu de réutiliser indéfiniment.
const DUREE_GRACE_MS = 5 * 60 * 1000;

type ResultatInterrogation =
  | { type: "succes"; valeur: boolean }
  | { type: "refus"; statut: number }
  | { type: "indisponible"; raison: string };

export function creerVerificateurRegistre(
  extraire: (corps: unknown) => boolean | undefined,
  repliEnvVar: string,
): () => Promise<boolean> {
  let dernierResultat: boolean | undefined;
  let dernierAppel = 0;
  let dernierSucces = 0;

  async function interrogerRegistre(): Promise<ResultatInterrogation> {
    const urlRegistre = process.env.REGISTRE_URL;
    const clientId = process.env.CLIENT_ID;
    if (!urlRegistre || !clientId) {
      return { type: "indisponible", raison: "non_configure" };
    }

    let reponse: Response;
    try {
      reponse = await fetch(
        `${urlRegistre}/api/licence/verifier?clientId=${encodeURIComponent(clientId)}`,
        { signal: AbortSignal.timeout(3000) },
      );
    } catch {
      return { type: "indisponible", raison: "reseau" };
    }

    if (!reponse.ok) {
      return { type: "refus", statut: reponse.status };
    }

    let corps: unknown;
    try {
      corps = await reponse.json();
    } catch {
      return { type: "indisponible", raison: "json_invalide" };
    }

    let valeur: boolean | undefined;
    try {
      valeur = extraire(corps);
    } catch {
      return { type: "indisponible", raison: "extraction" };
    }

    if (typeof valeur !== "boolean") {
      return { type: "indisponible", raison: "champ_absent" };
    }

    return { type: "succes", valeur };
  }

  return async function verifier(): Promise<boolean> {
    const maintenant = Date.now();

    // Cache nominal : on sert la dernière valeur sans recontacter le registre.
    if (
      dernierResultat !== undefined &&
      maintenant - dernierAppel < DUREE_CACHE_MS
    ) {
      // Une valeur `true` n'est réutilisée que tant que la grâce n'est pas
      // expirée ; au-delà on retombe sur une tentative (ou fail-closed).
      if (
        !(
          dernierResultat === true &&
          maintenant - dernierSucces >= DUREE_GRACE_MS
        )
      ) {
        return dernierResultat;
      }
    }

    const resultat = await interrogerRegistre();

    if (resultat.type === "succes") {
      dernierResultat = resultat.valeur;
      if (resultat.valeur) {
        dernierSucces = maintenant;
      }
      dernierAppel = maintenant;
      return resultat.valeur;
    }

    if (resultat.type === "refus") {
      // Refus explicite : on invalide la valeur cachée, pas de réutilisation.
      dernierResultat = false;
      dernierSucces = 0;
      dernierAppel = maintenant;
      return false;
    }

    // Indisponibilité : backoff (dernierAppel mis à jour) + grâce bornée.
    dernierAppel = maintenant;

    if (
      dernierResultat === true &&
      maintenant - dernierSucces < DUREE_GRACE_MS
    ) {
      console.warn(
        `[registre-cache] ${repliEnvVar}: repli sur valeur cachée (raison: ${resultat.raison})`,
      );
      return true;
    }

    // Au-delà de la grâce : fail-closed.
    if (dernierResultat === true) {
      dernierResultat = false;
    }

    if (dernierResultat === undefined) {
      return process.env[repliEnvVar] === "true";
    }

    return dernierResultat;
  };
}
