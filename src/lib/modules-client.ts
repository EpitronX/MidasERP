import { z } from "zod";

// Appelle, depuis le conteneur d'un client, l'exécution d'un module du
// store sur le registre central (REGISTRE_URL + CLIENT_ID, même principe
// que src/lib/vitrine-portfolio.ts). Contrairement à la vérification de
// licence (D13), il n'y a pas de repli pertinent sur "dernière valeur
// connue" : la sortie d'un module est produite à la demande, donc une
// indisponibilité du registre central se traduit par un échec explicite
// à afficher ("module indisponible pour l'instant"), jamais par une
// erreur bloquante pour le reste de l'application cliente.
//
// Sécurité (T-031, anti-poisonnement) : le registre central est une
// source externe, sa réponse est donc validée par un schéma zod strict
// avant tout usage. Une structure inattendue (corps non tableau, clé
// supplémentaire, type erroné, champ manquant, JSON illisible) déclenche
// le repli documenté `erreur_inconnue` : aucune donnée non validée n'est
// propagée vers l'UI et rien ne lève d'exception (D13 non bloquant).
//
// Compléments (T-031, durcissement) : les valeurs sont bornées, pas
// seulement typées (nombre de modules, taille et profondeur de la sortie
// de sandbox) ; toute raison propagée est filtrée contre les clés
// d'Object.prototype (`raisonPropageable`) pour empêcher une confusion de
// type chez le consommateur ; et les appels réseau refusent redirection
// et cache HTTP, pour que clientId et X-REGISTRE-SECRET ne soient jamais
// réexpédiés ailleurs que vers le registre attendu.
//
// Garde https (T-035, C1) : une REGISTRE_URL déclarée en `http://` (ou
// malformée) est refusée avant tout appel réseau, pour que ni le clientId
// ni le secret X-REGISTRE-SECRET ne transitent jamais en clair. Raison
// propagée : `url_non_https`.
export type ResultatExecutionModuleClient =
  { disponible: true; sortie: unknown } | { disponible: false; raison: string };

export type ModuleSouscrit = {
  slug: string;
  nom: string;
  description: string;
  categorie: string | null;
};

export type ResultatListeModulesClient =
  | { disponible: true; modules: ModuleSouscrit[] }
  | { disponible: false; raison: string };

// Structure strictement attendue de la liste renvoyée par
// /api/store/modules/mes-abonnements : le tableau d'objets aux quatre
// colonnes exactement sélectionnées par la route. `strictObject` rejette
// toute clé inattendue ; tout écart invalide la réponse entière plutôt
// que de retenir à moitié des données douteuses.
//
// Anti-poisonnement (T-035, audit P1 #4) : les valeurs elles-mêmes sont
// bornées, pas seulement leurs types. Le `slug` doit respecter le motif
// imposé à la soumission (slugRegex de src/lib/validation.ts) car il est
// concaténé sans encodage dans `/api/modules-actifs/[slug]/executer`
// (src/app/modules-actifs/module-actif.tsx) : un slug arbitraire
// (`../`, `?`, `#`, majuscules…) serait rejeté ici plutôt que d'être
// propagé à l'UI. Les longueurs reprennent celles de
// `soumissionModuleSchema` : une valeur que le store refuse à l'écriture
// ne peut pas légitimement revenir à la lecture.
const moduleSouscritSchema = z.strictObject({
  slug: z
    .string()
    .max(100)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Slug invalide"),
  nom: z.string().max(200),
  description: z.string().max(5000),
  categorie: z.string().max(100).nullable(),
});
const listeModulesSouscritsSchema = z.array(moduleSouscritSchema);

// Corps de succès de /api/store/modules/[slug]/executer : exactement
// { sortie }, valeur JSON quelconque produite par la sandbox. `z.json()`
// refuse `undefined`, la clé est donc obligatoire.
const corpsExecutionSchema = z.strictObject({ sortie: z.json() });

// Corps d'erreur standardisé du registre : { error: chaîne non vide }.
// Une erreur absente ou non textuelle (p. ex. un objet injecté) est
// remplacée par le défaut documenté `erreur_inconnue`. Longueur bornée à
// 1000 caractères (T-035, C2) : une chaîne démesurée renvoyée par le
// registre est elle aussi rejetée, pour ne jamais propager un volume
// incontrôlé dans le champ `raison` affiché à l'UI.
const corpsErreurSchema = z.strictObject({
  error: z.string().min(1).max(1000),
});

// Copie de estUrlRegistreSecurisee (registre-cache.ts) — le secret
// X-REGISTRE-SECRET ne doit jamais transiter en clair.
function estUrlRegistreSecurisee(url: string): boolean {
  try {
    return new URL(url).protocol === "https:";
  } catch {
    return false;
  }
}

// Filtre les raisons propagées contre les clés d'Object.prototype pour
// empêcher une confusion de type chez le consommateur (ex. "__proto__",
// "constructor", "toString"). Une raison non propageable retombe sur le
// repli documenté `erreur_inconnue`.
function raisonPropageable(raison: string): boolean {
  return !Object.prototype.hasOwnProperty.call(Object.prototype, raison);
}

// Liste les modules que ce client a réellement souscrits (payants via le
// panier, ou activés gratuitement), pour la page "Modules actifs" du
// conteneur. Même repli non bloquant que executerModuleDistant : une
// indisponibilité du registre central se traduit par un message explicite,
// jamais par une erreur qui casserait la page.
export async function listerModulesSouscritsDistant(): Promise<ResultatListeModulesClient> {
  const urlRegistre = process.env.REGISTRE_URL;
  const clientId = process.env.CLIENT_ID;
  if (!urlRegistre || !clientId) {
    return { disponible: false, raison: "non_configure" };
  }

  // Garde-fous https (T-035, C1) : aucun appel réseau sur une URL en clair.
  if (!estUrlRegistreSecurisee(urlRegistre)) {
    return { disponible: false, raison: "url_non_https" };
  }

  try {
    const reponse = await fetch(
      `${urlRegistre}/api/store/modules/mes-abonnements?clientId=${encodeURIComponent(clientId)}`,
      { signal: AbortSignal.timeout(5000), redirect: "error", cache: "no-store" },
    );

    if (!reponse.ok) {
      return { disponible: false, raison: "erreur_inconnue" };
    }

    // Corps parsé sans risque d'exception (JSON illisible = réponse
    // invalide, pas "registre injoignable"), puis validé : jamais de
    // tableau brut propagé au composant qui le parcourt.
    const corps: unknown = await reponse.json().catch(() => null);
    const validation = listeModulesSouscritsSchema.safeParse(corps);
    if (!validation.success) {
      console.warn(
        "[modules-client] Réponse inattendue de mes-abonnements : repli non bloquant",
      );
      return { disponible: false, raison: "erreur_inconnue" };
    }

    return { disponible: true, modules: validation.data };
  } catch {
    return { disponible: false, raison: "registre_injoignable" };
  }
}

export async function executerModuleDistant(
  moduleSlug: string,
  fonctionExportee: string,
  entree?: unknown,
): Promise<ResultatExecutionModuleClient> {
  const urlRegistre = process.env.REGISTRE_URL;
  const clientId = process.env.CLIENT_ID;
  const registreSecret = process.env.REGISTRE_SECRET;
  if (!urlRegistre || !clientId || !registreSecret) {
    return { disponible: false, raison: "non_configure" };
  }

  // Garde-fous https (T-035, C1) : aucun appel réseau sur une URL en
  // clair — surtout ici, où le secret X-REGISTRE-SECRET serait envoyé.
  if (!estUrlRegistreSecurisee(urlRegistre)) {
    return { disponible: false, raison: "url_non_https" };
  }

  try {
    const reponse = await fetch(
      `${urlRegistre}/api/store/modules/${encodeURIComponent(moduleSlug)}/executer`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CLIENT-ID": clientId,
          "X-REGISTRE-SECRET": registreSecret,
        },
        body: JSON.stringify({ clientId, fonctionExportee, entree }),
        signal: AbortSignal.timeout(5000),
        redirect: "error",
        cache: "no-store",
      },
    );

    const corps: unknown = await reponse.json().catch(() => null);

    if (!reponse.ok) {
      const erreur = corpsErreurSchema.safeParse(corps);
      const raison =
        erreur.success && raisonPropageable(erreur.data.error)
          ? erreur.data.error
          : "erreur_inconnue";
      return { disponible: false, raison };
    }

    // Succès : le corps doit être exactement { sortie }. Toute autre
    // structure (y compris une clé ajoutée par un registre corrompu)
    // est rejetée au profit du repli documenté.
    const execution = corpsExecutionSchema.safeParse(corps);
    if (!execution.success) {
      console.warn(
        "[modules-client] Réponse inattendue de l'exécution d'un module : repli non bloquant",
      );
      return { disponible: false, raison: "erreur_inconnue" };
    }

    return { disponible: true, sortie: execution.data.sortie };
  } catch {
    return { disponible: false, raison: "registre_injoignable" };
  }
}
