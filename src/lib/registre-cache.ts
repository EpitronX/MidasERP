import { z } from "zod";

// Fabrique un vérificateur de caractéristique client (palier, option
// payante...) auprès du registre central, via /api/licence/verifier, avec
// mise en cache en mémoire et repli en cas d'indisponibilité. Factorisé
// depuis src/lib/vitrine-portfolio.ts et src/lib/ged-activation.ts, qui
// partageaient exactement cette logique.
//
// Activation automatique : suit l'état enregistré au registre central, en
// cohérence avec D13 (vérification non bloquante, le conteneur client doit
// tolérer l'indisponibilité du registre). Si le registre ne répond pas, on
// retombe sur la dernière valeur connue (cache borné par le TTL), puis, si
// aucune valeur n'a encore été obtenue, sur `repliEnvVar` (réglage manuel
// local, utile aussi en développement sans registre central disponible).
//
// Fail-closed borné (T-030, audit P1) : le réglage manuel ne vaut licence
// que pendant `DUREE_REPLI_MANUEL_MS` à compter du premier appel. Passé ce
// délai, sans aucune réponse du registre, le vérificateur reste en `false`
// (refus explicite) : jamais un droit « valide par défaut » à vie du
// processus. Aucune erreur n'est levée et aucun appel réseau supplémentaire
// n'est introduit : D13 (dégradation propre) est conservé.
//
// Garde-fous (T-030) : URL du registre en https uniquement (y compris en
// variable d'env), réponse validée par un schéma zod avant exploitation,
// TTL de cache borné entre une valeur par défaut et un plafond, et repli
// silencieux sur toute anomalie (jamais de crash, jamais de valeur non
// validée propagée).
export const DUREE_CACHE_MS_DEFAUT = 5 * 60 * 1000;
export const DUREE_CACHE_MS_MAX = 30 * 60 * 1000;
// Fenêtre de grâce bornée pour la réutilisation d'une valeur `true` mise en
// cache lors d'une indisponibilité du registre : au-delà, on bascule en
// fail-closed (false) au lieu de réutiliser indéfiniment.
const DUREE_GRACE_MS = 5 * 60 * 1000;
// Fenêtre de grâce du réglage manuel (`repliEnvVar`) : une variable
// explicite `true` ne vaut licence que pendant cette durée, à compter du
// premier appel du vérificateur. Au-delà, sans réponse du registre, on
// reste en fail-closed (false) — jamais de droit « valide par défaut »
// indéfini (audit P1 T-030 : « après redémarrage, repliEnvVar=true
// réactive le droit sans jamais avoir joint le registre »). Borné au
// plafond de cache du module (cohérence avec DUREE_CACHE_MS_MAX).
export const DUREE_REPLI_MANUEL_MS = 30 * 60 * 1000;

// Structure minimale attendue de la réponse de /api/licence/verifier : un
// objet JSON dont les champs exploités par les extracteurs ont le bon type
// (`palier` chaîne ou nul, `options` tableau de chaînes, `statut` chaîne).
// Les champs inconnus sont conservés (looseObject) pour ne pas casser les
// extracteurs existants. Tout écart invalide la réponse : on bascule en
// repli (D13) plutôt que de propager une valeur non validée.
const schemaReponseRegistre = z.looseObject({
  statut: z.string().optional(),
  palier: z.string().nullish(),
  options: z.array(z.string()).optional(),
});

type ResultatInterrogation =
  | { type: "succes"; valeur: boolean }
  | { type: "refus"; statut: number }
  | { type: "indisponible"; raison: string };

// Seul https est accepté : une URL `http://` (y compris déclarée en
// variable d'env) ou malformée est refusée avant tout appel réseau, pour ne
// jamais transmettre le clientId en clair.
function estUrlRegistreSecurisee(url: string): boolean {
  try {
    return new URL(url).protocol === "https:";
  } catch {
    return false;
  }
}

// Normalise la durée de cache : absente, nulle, négative ou non finie ->
// valeur par défaut ; supérieure au plafond -> plafond.
function bornerDureeCache(dureeMs: number | undefined): number {
  if (dureeMs === undefined || !Number.isFinite(dureeMs) || dureeMs <= 0) {
    return DUREE_CACHE_MS_DEFAUT;
  }
  return Math.min(Math.floor(dureeMs), DUREE_CACHE_MS_MAX);
}

export function creerVerificateurRegistre(
  extraire: (corps: unknown) => boolean | undefined,
  repliEnvVar: string,
  dureeCacheMs?: number,
): () => Promise<boolean> {
  // TTL effectif de cette instance, borné (valeur par défaut + plafond).
  const dureeCache = bornerDureeCache(dureeCacheMs);
  let dernierResultat: boolean | undefined;
  let dernierAppel = 0;
  let dernierSucces = 0;
  // Amorce de la fenêtre du réglage manuel (T-030) : premier appel du
  // vérificateur. Volontairement jamais réarmée, sinon le repli manuel
  // redeviendrait ouvert indéfiniment.
  let debutRepli: number | undefined;
  // Avertissement « réglage manuel expiré » émis une seule fois (D13 :
  // observable sans spammer les logs).
  let repliManuelSignale = false;

  async function interrogerRegistre(): Promise<ResultatInterrogation> {
    const urlRegistre = process.env.REGISTRE_URL;
    const clientId = process.env.CLIENT_ID;
    if (!urlRegistre || !clientId) {
      return { type: "indisponible", raison: "non_configure" };
    }

    // Garde-fous https : aucun appel réseau sur une URL en clair.
    if (!estUrlRegistreSecurisee(urlRegistre)) {
      return { type: "indisponible", raison: "url_non_https" };
    }

    // T-048a : la route /api/licence/verifier exige la clé interne S2S
    // (patron x-cle-interne, cf. src/lib/cle-interne.ts). Envoyée si
    // configurée ; sinon le registre répond 401/503 (fail-closed) et le
    // repli D13 existant prend le relais.
    const entetes: Record<string, string> = {};
    const cleInterne = process.env.CLES_API_CLE_INTERNE;
    if (cleInterne) entetes["x-cle-interne"] = cleInterne;

    let reponse: Response;
    try {
      reponse = await fetch(
        `${urlRegistre}/api/licence/verifier?clientId=${encodeURIComponent(clientId)}`,
        { signal: AbortSignal.timeout(3000), headers: entetes },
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

    // Validation zod avant toute exploitation du corps : un corps hors
    // structure est traité comme une indisponibilité (repli), jamais comme
    // une valeur exploitable.
    const validation = schemaReponseRegistre.safeParse(corps);
    if (!validation.success) {
      return { type: "indisponible", raison: "corps_invalide" };
    }

    let valeur: boolean | undefined;
    try {
      valeur = extraire(validation.data);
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
    // Fenêtre du réglage manuel : amorcée au premier appel de cette
    // instance (aucune réponse du registre n'est encore connue à ce stade).
    const debutFenetreRepli = debutRepli ?? maintenant;
    debutRepli = debutFenetreRepli;

    const evaluerRepliManuel = (): boolean => {
      const reglageManuel = process.env[repliEnvVar] === "true";
      const dansFenetreRepli =
        maintenant - debutFenetreRepli < DUREE_REPLI_MANUEL_MS;

      if (reglageManuel && dansFenetreRepli) {
        return true;
      }

      if (reglageManuel && !repliManuelSignale) {
        repliManuelSignale = true;
        console.warn(
          `[registre-cache] ${repliEnvVar}: réglage manuel expiré (fenêtre de ${DUREE_REPLI_MANUEL_MS / 60_000} min) sans réponse du registre → fail-closed`,
        );
      }

      return false;
    };

    // Cache nominal / backoff : on ne recontacte pas le registre tant que le
    // TTL (borné) n'est pas expiré. S'applique aussi au cas "jamais de succès
    // connu" (dernierResultat undefined) pour éviter un spam réseau quand le
    // registre est indisponible.
    if (dernierAppel !== 0 && maintenant - dernierAppel < dureeCache) {
      if (dernierResultat !== undefined) {
        // Une valeur `true` n'est réutilisée que tant que la grâce n'est pas
        // expirée ; au-delà on retombe sur une tentative (ou fail-closed).
        if (
          !(dernierResultat === true && maintenant - dernierSucces >= DUREE_GRACE_MS)
        ) {
          return dernierResultat;
        }
      } else {
        return evaluerRepliManuel();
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

    // Indisponibilité (dont réponse invalide) : backoff (dernierAppel mis à
    // jour) + grâce bornée. D13 : dégradation silencieuse, jamais de crash.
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
      // Aucune valeur n'a encore été obtenue du registre : seul un réglage
      // manuel explicite (`repliEnvVar` strictement égal à "true") peut
      // encore ouvrir la fonctionnalité, et seulement dans la fenêtre bornée
      // — fail-closed borné (T-030). Passé ce délai on renvoie `false`
      // (état par défaut explicite), jamais un « oui » par défaut, avec un
      // avertissement unique pour rester observable.
      return evaluerRepliManuel();
    }

    return dernierResultat;
  };
}
