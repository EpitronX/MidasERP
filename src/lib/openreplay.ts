"use client";

// Intégration OpenReplay (auto-hébergé, voir infra/openreplay/).
//
// Démarche Data-Driven Design : détecter automatiquement les frictions
// ergonomiques (rage clicks, dead clicks, parcours) et corréler quelques
// événements métiers à fort enjeu (ventes, paiements, RGPD) à ces replays.
//
// Garanties RGPD (audit P1 v0hf, voir docs/coord-20261230-015455-v0hf-report.md) :
//
//   1. Jamais de donnée personnelle en clair (P1-1) :
//      - le DOM est masqué par défaut (`privateMode`) : seules les zones
//        explicitement marquées `data-openreplay-unmask` sont visibles dans
//        un replay (le marquage des pages est un chantier distinct) ;
//      - le masquage est escaladé au niveau élément par `domSanitizer`
//        (`niveauMasquageElement`, cf. garantie 5) pour tout ce que
//        `privateMode` seul ne masque pas (attributs porteurs de PII…) ;
//      - l'identité applicative est pseudonymisée (`pseudonymiserIdentifiant`)
//        avant `setUserID` : l'identifiant brut ne quitte jamais le navigateur ;
//      - les métadonnées d'événement sont assainies à la source
//        (`assainirDonneesEvenement`) : clés suggérant une PII omises,
//        emails/téléphones masqués dans le texte libre, valeurs tronquées.
//
//   2. Aucune initialisation sans consentement (P1-2) : le tracker ne démarre
//      que si le consentement est enregistré (`accorderConsentementSuivi`).
//      Sans consentement : repli silencieux (rien ne démarre, aucune erreur).
//      Le retrait (`retirerConsentementSuivi`) appelle `discard()` du tracker
//      (arrêt définitif + effacement des identifiants stockés ; un
//      re-consentement nécessite un rechargement de page). Le respect de
//      DoNotTrack est demandé au tracker (`respectDoNotTrack`).
//
//   3. Aucune continuité d'identité entre utilisateurs (P1-3) :
//      `reinitialiserIdentite()` purge la session (`stop()` puis
//      `start({ forceNew: true })`, l'API publique du tracker n'expose pas de
//      `resetUserId`). Elle est aussi déclenchée automatiquement au changement
//      d'utilisateur dans le même onglet, et à l'arrivée sur une page sensible
//      (exclusion T-048g : purge de l'identité SANS redémarrage). Branchement
//      direct recommandé (sous GO) : `src/components/bouton-deconnexion.tsx`,
//      juste après le POST `/api/auth/logout`.
//
//   4. Exclusion des pages sensibles (T-048g, complément /confidentialite) :
//      `/login`, `/confidentialite`, `/mentions-legales`, `/repondre/*`,
//      `/vitrine/*` et `/widget` ne sont JAMAIS suivies (`estPageSensible`) :
//      aucune donnée n'y doit être capturée, même avec consentement. Ce n'est
//      pas la liste des pages non authentifiées d'AGENTS.md — `/store/proposer`,
//      publique, y reste suivie avec consentement. Le tracker ne s'y démarre
//      pas, s'y arrête (`stop`, purge d'identité comprise) et reprend
//      automatiquement au retour dans l'application. L'exclusion suit les
//      navigations internes (pushState/replaceState/popstate) et non seulement
//      le montage des pages. Conséquence assumée : un événement qui ne se
//      produit que sur `/login` (connexion_echouee) n'est plus capturé.
//
//   5. Escalade de masquage au niveau élément (T-048g) : `domSanitizer`
//      (`niveauMasquageElement`) renvoie Obscured/Hidden pour les champs
//      sensibles (mot de passe, email, téléphone, saisie libre) et pour tout
//      indice d'email/téléphone détecté dans les 8 attributs analysés ou le
//      texte des feuilles — y compris dans une zone `data-openreplay-unmask`
//      (le niveau supérieur l'emporte, doc SDK). Renvoyer Plain n'enlève
//      jamais un masque existant.
//
// Tracking Plan (événements métiers suivis) :
//   - connexion_echouee (page /login exclue du suivi depuis T-048g : non
//     capturé — conservé dans le plan pour un éventuel re-câblage)
//   - evenement_cree
//   - billet_vendu
//   - paiement_enregistre
//   - contact_exporte (export RGPD, article 20)
//   - contact_anonymise (droit à l'effacement, article 17)
//   - module_propose (soumission au store)
//
// Le tracker ne démarre que si NEXT_PUBLIC_OPENREPLAY_PROJECT_KEY est défini
// (absent par défaut : fonctionnalité optionnelle, désactivée tant qu'un
// administrateur n'a pas provisionné le projet OpenReplay). Un échec de
// démarrage, d'envoi ou de stockage du consentement ne doit jamais perturber
// l'utilisateur : toutes les fonctions de ce module sont best effort.

import type Tracker from "@openreplay/tracker/cjs";
import type { SanitizeLevel } from "@openreplay/tracker/cjs";

export type EvenementMetier =
  | "connexion_echouee"
  | "evenement_cree"
  | "billet_vendu"
  | "paiement_enregistre"
  | "contact_exporte"
  | "contact_anonymise"
  | "module_propose";

type InstanceTracker = InstanceType<typeof Tracker>;

type SessionSuivi = {
  userId: string;
  role: string;
};

// Dernière demande de suivi exprimée par les appelants : elle permet de
// (re)partir proprement dès que le consentement est accordé, sans relancer
// manuellement les pages.
type SouhaitDeSuivi =
  { type: "anonyme" } | { type: "identifie"; session: SessionSuivi };

// Clé de stockage du consentement au suivi UX (localStorage navigateur).
// Une bannière de consentement doit appeler accorderConsentementSuivi() /
// retirerConsentementSuivi() plutôt que d'écrire cette clé directement.
export const CLE_CONSENTEMENT_SUIVI = "midas:suivi-ux-consentement";

let tracker: InstanceTracker | null = null;
let demarrageEnCours = false;
// true tant que le tracker capture effectivement (faux après stop() sur une
// page sensible ou après discard()) : conditionne la reprise et l'envoi des
// événements métier.
let suiviActif = false;
// Une seule installation de la surveillance des navigations par module.
let surveillanceNavigationInstallee = false;
// Pseudonyme de l'utilisateur actuellement identifié dans le replay
// (null = aucune identité appliquée).
let identiteCourante: string | null = null;
let souhaitDeSuivi: SouhaitDeSuivi | null = null;

function projectKey(): string | undefined {
  return process.env.NEXT_PUBLIC_OPENREPLAY_PROJECT_KEY;
}

// Dérivé du sous-domaine côté navigateur (ex. "association-x" pour
// association-x.midaserp.com), jamais stocké côté serveur pour ce seul
// usage : permet de distinguer les clients dans un OpenReplay partagé
// entre tous les conteneurs, sans ajouter de donnée personnelle.
function tenantDepuisHote(): string {
  if (typeof window === "undefined") return "inconnu";
  return window.location.hostname.split(".")[0] || "inconnu";
}

// ---------------------------------------------------------------------------
// Exclusion des pages sensibles (T-048g, complément /confidentialite)
// ---------------------------------------------------------------------------

// Racines des pages jamais suivies : pages où AUCUNE donnée ne doit être
// capturée, même avec consentement — auth (/login), pages légales
// (/confidentialite, /mentions-legales), réponses anonymes (/repondre),
// vitrine détaillée (/vitrine) et widget (/widget). Ce n'est pas la liste des
// pages non authentifiées d'AGENTS.md : /store/proposer, publique, reste
// suivie avec consentement et ne figure pas ici.
const RACINES_PAGES_SENSIBLES = [
  "/login",
  "/confidentialite",
  "/mentions-legales",
  "/repondre",
  "/vitrine",
  "/widget",
] as const;

// true si le chemin désigne une page sensible (jamais suivie) : égalité sur
// la racine ou préfixe "racine/". Sans fenêtre (SSR) ou sans chemin fourni :
// fail-closed — tant que la page n'est pas connue, on ne suit rien.
export function estPageSensible(chemin?: string): boolean {
  let cible = chemin;
  if (cible === undefined) {
    if (typeof window === "undefined") return true;
    try {
      cible = window.location.pathname;
    } catch {
      return true;
    }
  }
  const normalise = cible.split("?")[0].split("#")[0];
  return RACINES_PAGES_SENSIBLES.some(
    (racine) => normalise === racine || normalise.startsWith(`${racine}/`),
  );
}

// ---------------------------------------------------------------------------
// Consentement (P1-2)
// ---------------------------------------------------------------------------

// Repli propre : sans fenêtre, sans stockage ou en cas d'erreur de lecture,
// le consentement est réputé absent ⇒ jamais de démarrage, jamais d'erreur.
export function consentementSuiviAccorde(): boolean {
  try {
    if (typeof window === "undefined") return false;
    return window.localStorage?.getItem(CLE_CONSENTEMENT_SUIVI) === "accorde";
  } catch {
    // Stockage indisponible (navigation privée, restrictions navigateur) :
    // on considère le consentement comme non donné.
    return false;
  }
}

// Point d'entrée de la bannière de consentement : enregistre l'accord puis
// (re)lance le suivi si un appelant l'avait déjà demandé.
export function accorderConsentementSuivi(): void {
  try {
    if (typeof window !== "undefined") {
      window.localStorage?.setItem(CLE_CONSENTEMENT_SUIVI, "accorde");
    }
  } catch {
    // Stockage indisponible : sans accord persisté, pas de suivi (repli propre).
  }
  demarrerSuiviSelonSouhait();
}

// Retrait du consentement (RGPD, droit d'opposition) : efface l'accord et
// arrête le tracker pour de bon (discard). Les fonctions suivantes redeviennent
// alors des no-ops silencieux ; un re-consentement nécessite un rechargement
// (le tracker refuse une seconde instance après discard()).
export function retirerConsentementSuivi(): void {
  try {
    if (typeof window !== "undefined") {
      window.localStorage?.removeItem(CLE_CONSENTEMENT_SUIVI);
    }
  } catch {
    // Stockage indisponible : rien à effacer, sans erreur.
  }
  const instance = tracker;
  tracker = null;
  suiviActif = false;
  identiteCourante = null;
  try {
    if (instance) instance.discard();
  } catch {
    // Best effort : le retrait du consentement ne doit jamais lever d'erreur.
  }
}

// ---------------------------------------------------------------------------
// Pseudonymisation / assainissement des PII (P1-1)
// ---------------------------------------------------------------------------

// Pseudonyme stable et déterministe (FNV-1a 32 bits) : le même identifiant
// applicatif produit toujours le même pseudonyme (corrélation possible entre
// sessions pour le même utilisateur) mais l'identifiant brut n'est jamais
// transmis. Les identifiants internes sont des UUID, non devinables par
// énumération.
export function pseudonymiserIdentifiant(valeur: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < valeur.length; i += 1) {
    h ^= valeur.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return `u-${(h >>> 0).toString(16).padStart(8, "0")}`;
}

// Clés de métadonnées d'événement qui ne doivent jamais partir : toute clé
// suggérant une donnée personnelle ou financière est omise (y compris les
// identifiants bruts, remplacés par le pseudonyme de session le cas échéant).
const CLES_PII =
  /(email|courriel|e_mail|prenom|nom|telephone|tel|adresse|montant|prix|user_?id|identifiant)/i;

const RE_COURRIEL = /[\w.+-]+@[\w-]+\.[\w.-]+/g;
const RE_TELEPHONE = /\+?\d[\d\s().-]{7,}\d/g;
const LONGUEUR_MAX_TEXTE = 80;

// Masque les emails et numéros de téléphone d'un texte libre, puis tronque
// pour limiter la réidentification par texte long (minimisation).
function masquerTexte(texte: string): string {
  const sansCourriel = texte.replace(RE_COURRIEL, "[email masquee]");
  const sansTelephone = sansCourriel.replace(RE_TELEPHONE, "[numero masque]");
  if (sansTelephone.length > LONGUEUR_MAX_TEXTE) {
    return `${sansTelephone.slice(0, LONGUEUR_MAX_TEXTE - 3)}...`;
  }
  return sansTelephone;
}

// Assainit les métadonnées d'un événement métier AVANT envoi : clés PII
// omises, chaînes nettoyées (emails/téléphones masqués, troncature). Les
// booléens et nombres passent tels quels (les clés monétaires sont omises).
export function assainirDonneesEvenement(
  donnees: Record<string, string | number | boolean>,
): Record<string, string | number | boolean> {
  const propre: Record<string, string | number | boolean> = {};
  for (const [cle, valeur] of Object.entries(donnees)) {
    if (CLES_PII.test(cle)) continue; // omission : jamais de clé PII
    if (typeof valeur === "string") {
      const masquee = masquerTexte(valeur);
      if (masquee.length === 0) continue;
      propre[cle] = masquee;
    } else {
      propre[cle] = valeur;
    }
  }
  return propre;
}

// ---------------------------------------------------------------------------
// domSanitizer : escalade de masquage (T-048g, complément de privateMode)
// ---------------------------------------------------------------------------

// Niveaux de l'enum SanitizeLevel du SDK : Plain 0, Obscured 1, Hidden 2.
// Constantes locales (le module est mocké sans ces valeurs dans les tests) ;
// l'import de type ci-dessus garantit l'alignement avec la signature SDK.
const NIVEAU_PLAIN = 0 as SanitizeLevel;
const NIVEAU_OBSCURE = 1 as SanitizeLevel;
const NIVEAU_CACHE = 2 as SanitizeLevel;

// Types de champs dont la saisie n'a jamais lieu d'être enregistrée, même
// dans une zone explicitement démasquée (data-openreplay-unmask).
const TYPES_ENTREE_SENSIBLES = new Set(["password", "email", "tel"]);

// Les 8 attributs pouvant receler un indice de PII : analysés pour emails et
// numéros de téléphone (ex. href="mailto:…", alt d'une photo de profil).
const ATTRIBUTS_PII = [
  "value",
  "placeholder",
  "title",
  "alt",
  "aria-label",
  "href",
  "src",
  "name",
] as const;

// Regex SANS flag /g : .test() reste déterministe (aucun état lastIndex).
const RE_COURRIEL_DOM = /[\w.+-]+@[\w-]+\.[\w.-]+/;
const RE_TELEPHONE_DOM = /\+?\d[\d\s().-]{7,}\d/;
// Bornage de l'analyse de texte (minimisation + coût de calcul) : au-delà,
// privateMode masque déjà l'élément entier de toute façon.
const LONGUEUR_MAX_ANALYSE_DOM = 200;

// Filet de sécurité RGPD appelé par le SDK pour chaque élément du DOM (option
// domSanitizer) : escalade UNIQUEMENT. Le SDK ne retient que les niveaux
// >= Obscured (cf. Sanitizer.computeLevel) : renvoyer Plain n'enlève jamais le
// masque posé par privateMode ou par data-openreplay-*, Obscured masque le
// contenu, Hidden supprime l'élément du replay — même s'il porte un
// data-openreplay-unmask (niveau supérieur qui l'emporte, doc SDK).
//
// Détecte : champs email/téléphone/mot de passe et zones de saisie libre,
// indices email/téléphone dans les 8 attributs et dans le texte des feuilles.
// Les noms de personnes ne sont pas déductibles par regex : privateMode
// (tout masqué par défaut) reste la garantie principale contre la PII.
export function niveauMasquageElement(el: Element): SanitizeLevel {
  try {
    const balise = (el.tagName ?? "").toUpperCase();
    if (balise === "INPUT") {
      const type = (el as HTMLInputElement).type?.toLowerCase();
      if (type && TYPES_ENTREE_SENSIBLES.has(type)) return NIVEAU_CACHE;
    }
    // Saisie libre (commentaires, coordonnées tapées) : potentiellement PII.
    if (balise === "TEXTAREA") return NIVEAU_CACHE;
    for (const attribut of ATTRIBUTS_PII) {
      const valeur = el.getAttribute(attribut);
      if (
        valeur &&
        (RE_COURRIEL_DOM.test(valeur) || RE_TELEPHONE_DOM.test(valeur))
      ) {
        return NIVEAU_CACHE;
      }
    }
    // Texte brut : seulement sur les feuilles (aucun enfant élément) pour
    // rester borné en coût ; Obscure suffit (le SDK gomme le texte, chiffres
    // et emails au même niveau) et le reste est couvert par obscureText* +
    // privateMode.
    if (el.children.length === 0) {
      const texte = el.textContent;
      if (
        texte &&
        texte.length <= LONGUEUR_MAX_ANALYSE_DOM &&
        (RE_COURRIEL_DOM.test(texte) || RE_TELEPHONE_DOM.test(texte))
      ) {
        return NIVEAU_OBSCURE;
      }
    }
    return NIVEAU_PLAIN;
  } catch {
    // Fail-closed : un nœud exotique qui casse l'analyse est masqué, jamais révélé.
    return NIVEAU_CACHE;
  }
}

// ---------------------------------------------------------------------------
// Démarrage du tracker
// ---------------------------------------------------------------------------

// Démarre le tracker une seule fois, uniquement si la clé de projet est
// fournie ET le consentement accordé. Session anonyme tant que
// demarrerSuiviUx n'a pas appliqué une identité.
function assurerTracker(): Promise<InstanceTracker | null> {
  if (typeof window === "undefined") return Promise.resolve(null);
  if (!projectKey()) return Promise.resolve(null); // Non provisionné.
  if (!consentementSuiviAccorde()) return Promise.resolve(null); // RGPD.
  if (tracker) {
    if (suiviActif) return Promise.resolve(tracker);
    // Tracker existant mais arrêté (exclusion de page sensible levée) :
    // reprise sur une session NEUVE (forceNew) pour ne jamais reconstruire une
    // identité résiduelle de la session d'avant le passage par la page
    // sensible (P1-3) ; l'appelant réapplique ensuite l'identité du souhait.
    if (demarrageEnCours) return Promise.resolve(null);
    demarrageEnCours = true;
    try {
      return tracker
        .start({ forceNew: true })
        .then((resultat) => {
          suiviActif = Boolean(resultat?.success);
          return suiviActif ? tracker : null;
        })
        .catch(() => null)
        .finally(() => {
          demarrageEnCours = false;
        });
    } catch {
      demarrageEnCours = false;
      return Promise.resolve(null);
    }
  }
  if (demarrageEnCours) return Promise.resolve(null);
  demarrageEnCours = true;

  return import("@openreplay/tracker/cjs")
    .then(({ default: TrackerCtor }) => {
      const instance = new TrackerCtor({
        projectKey: projectKey()!,
        ingestPoint: process.env.NEXT_PUBLIC_OPENREPLAY_INGEST_POINT,
        // Masquage RGPD strict (D2 : finances + données personnelles) :
        // tout champ de saisie est obscurci par défaut, email et nombres
        // (montants, téléphones) explicitement obscurcis en plus.
        obscureInputEmails: true,
        obscureInputNumbers: true,
        defaultInputMode: 1, // 1 = obscured (valeur par défaut, explicitée)
        // Texte DOM (P1-1) : emails et nombres rendus en texte brut sont
        // obscurcis même hors champs de saisie.
        obscureTextEmails: true,
        obscureTextNumbers: true,
        // Mode privé (P1-1) : tout élément est masqué par défaut ; seules les
        // zones explicitement marquées data-openreplay-unmask apparaissent
        // dans un replay. Les noms/emails affichés en clair par les pages
        // ne peuvent donc jamais être capturés.
        privateMode: true,
        // T-048g : filet de sécurité en plus de privateMode — escalade le
        // masquage (Obscured/Hidden) sur les éléments sensibles, y compris
        // dans une zone démasquée. Plain n'enlève jamais un masque existant.
        domSanitizer: niveauMasquageElement,
        // Les masques ne révèlent pas la longueur exacte des valeurs cachées.
        randomizeMaskLength: true,
        // Respect du signal DoNotTrack/Global Privacy Control du navigateur.
        respectDoNotTrack: true,
      });

      tracker = instance;
      return instance.start().then((resultat) => {
        suiviActif = Boolean(resultat?.success);
        return instance;
      });
    })
    .catch(() => {
      // Best effort : l'analyse UX ne doit jamais bloquer l'utilisateur.
      tracker = null;
      suiviActif = false;
      return null;
    })
    .finally(() => {
      demarrageEnCours = false;
    });
}

// Termine la session en cours (identité et métadonnées rattachées comprises)
// et en repart une neuve, sans identité. L'API publique du tracker n'expose
// pas de resetUserId : stop() + start({ forceNew: true }) est le moyen
// supporté de purger l'identité (session.reset() côté tracker). Best effort :
// renvoie false si la purge n'a pas pu se faire, ne lève jamais.
function purgerSession(): Promise<boolean> {
  const instance = tracker;
  if (!instance) return Promise.resolve(false);
  try {
    instance.stop();
    suiviActif = false;
    if (estPageSensible()) {
      // T-048g : jamais de (re)démarrage sur une page sensible — la purge
      // d'identité est faite (stop), le suivi reprendra au retour dans
      // l'application via assurerTracker() (session neuve).
      return Promise.resolve(false);
    }
    return instance
      .start({ forceNew: true })
      .then((result) => {
        suiviActif = Boolean(result.success);
        return result.success;
      })
      .catch(() => false);
  } catch {
    // Best effort : la purge ne doit jamais remonter d'erreur.
    return Promise.resolve(false);
  }
}

// Applique l'identité (pseudonymisée) et la segmentation au tracker si le
// souhait courant est identifie ; no-op pour un souhait anonyme.
function appliquerIdentite(
  instance: InstanceTracker,
  souhait: SouhaitDeSuivi,
): void {
  if (!souhait || souhait.type !== "identifie") return;
  const pseudonyme = pseudonymiserIdentifiant(souhait.session.userId);
  instance.setUserID(pseudonyme);
  instance.setMetadata("role", souhait.session.role);
  instance.setMetadata("tenant", tenantDepuisHote());
  identiteCourante = pseudonyme;
}

// Arrête le suivi en cours SANS jamais le redémarrer : à appeler dès que le
// navigateur se trouve sur une page sensible (exclusion T-048g). Purge aussi
// l'identité résiduelle (P1-3) : elle sera réappliquée (souhait identifie)
// ou non (souhait anonyme) au retour dans l'application.
function arreterSurPageSensible(): void {
  identiteCourante = null;
  const instance = tracker;
  if (!instance || !suiviActif) return;
  try {
    instance.stop(); // flush + fin de session (l'API ne capture plus rien)
  } catch {
    // Best effort : jamais d'erreur depuis le suivi UX.
  }
  suiviActif = false;
}

// Suit les navigations internes (pushState/replaceState/popstate) pour
// appliquer l'exclusion des pages sensibles en continu : le montage des pages
// n'appelle pas systématiquement demarrerSuivi*, or un tracker déjà actif
// continuerait d'enregistrer /confidentialite et consorts. Best effort : si
// l'API history n'est pas patchable, l'exclusion reste appliquée à chaque
// appel de demarrerSuivi* (montage de page).
function surveillerNavigation(): void {
  if (surveillanceNavigationInstallee) return;
  surveillanceNavigationInstallee = true;
  try {
    if (typeof window === "undefined") return;
    const historique = window.history;
    if (!historique || typeof historique.pushState !== "function") return;
    for (const methode of ["pushState", "replaceState"] as const) {
      const originale = historique[methode];
      if (typeof originale !== "function") continue;
      historique[methode] = function (
        this: History,
        ...args: Parameters<History["pushState"]>
      ) {
        const resultat = originale.apply(this, args);
        reevaluerSuiviApresNavigation();
        return resultat;
      };
    }
    if (typeof window.addEventListener === "function") {
      window.addEventListener("popstate", reevaluerSuiviApresNavigation);
    }
  } catch {
    // Best effort : jamais d'erreur depuis le suivi UX.
  }
}

function reevaluerSuiviApresNavigation(): void {
  try {
    demarrerSuiviSelonSouhait();
  } catch {
    // Best effort : jamais d'erreur depuis le suivi UX.
  }
}

// Démarre (ou relance) le suivi selon le dernier souhait exprimé, seulement
// si le consentement est présent et hors pages sensibles. Sans consentement :
// retour silencieux, le souhait reste enregistré pour être rejoué à l'accord.
function demarrerSuiviSelonSouhait(): void {
  if (typeof window === "undefined") return;
  surveillerNavigation();
  const souhait = souhaitDeSuivi;
  if (!souhait) return;
  if (!consentementSuiviAccorde()) return; // RGPD : rien sans consentement.

  if (estPageSensible()) {
    // Exclusion T-048g (complément /confidentialite) : aucune session de
    // suivi sur les pages sensibles. Une session déjà ouverte (navigation
    // interne depuis l'application, déconnexion arrivant sur /login) est
    // arrêtée et son identité purgée ; le souhait est conservé pour reprendre
    // automatiquement au retour sur une page non sensible.
    arreterSurPageSensible();
    return;
  }

  if (souhait.type === "identifie") {
    const pseudonyme = pseudonymiserIdentifiant(souhait.session.userId);
    if (identiteCourante !== null && identiteCourante !== pseudonyme) {
      // Changement d'utilisateur dans le même onglet (P1-3) : jamais deux
      // identités dans un même replay. On purge puis on réapplique la
      // nouvelle identité sur la session neuve.
      void purgerSession()
        .then(() => {
          const instance = tracker;
          const enCours = souhaitDeSuivi;
          if (instance && enCours) appliquerIdentite(instance, enCours);
        })
        .catch(() => {
          // Best effort : jamais d'erreur depuis le suivi UX.
        });
      return;
    }
  }

  void assurerTracker()
    .then((instance) => {
      if (!instance) return;
      try {
        appliquerIdentite(instance, souhait);
      } catch {
        // Best effort : l'application de l'identité ne doit jamais lever.
      }
    })
    .catch(() => {
      // Best effort : jamais d'erreur depuis le suivi UX.
    });
}

// ---------------------------------------------------------------------------
// API publique
// ---------------------------------------------------------------------------

// Enregistre un souhait de suivi anonyme (aucune identité tant qu'aucune
// session n'existe). Ne démarre rien sans consentement ; sur une page sensible
// (ex. /login, exclue du suivi depuis T-048g) l'appel se limite à purger
// l'identité résiduelle — il ne démarre ni ne redémarre le tracker.
export function demarrerSuiviAnonyme(): void {
  souhaitDeSuivi = { type: "anonyme" };
  demarrerSuiviSelonSouhait();
}

// Identifie la session d'un utilisateur connecté (userId pseudonymisé, rôle
// et tenant en métadonnées). Ne démarre rien sans consentement ; si le
// consentement est accordé plus tard, l'identité est appliquée alors.
export function demarrerSuiviUx(session: SessionSuivi): void {
  souhaitDeSuivi = { type: "identifie", session };
  demarrerSuiviSelonSouhait();
}

// Purge l'identité de la session en cours (P1-3) : à appeler à la
// déconnexion. Point de branchement recommandé (sous GO) :
// src/components/bouton-deconnexion.tsx, juste après le POST
// /api/auth/logout et avant router.push("/login"). Elle est aussi déclenchée
// automatiquement à l'arrivée sur une page sensible (exclusion T-048g : purge
// SANS redémarrage) et au changement d'utilisateur (demarrerSuiviUx avec un
// autre userId).
export function reinitialiserIdentite(): void {
  identiteCourante = null;
  void purgerSession();
}

// Événement métier (Tracking Plan). Les métadonnées sont assainies à la
// source ; sans consentement, sans tracker actif (ex. page sensible T-048g)
// ou sans suivi, l'appel est un no-op silencieux.
export function suivreEvenementMetier(
  nom: EvenementMetier,
  donnees?: Record<string, string | number | boolean>,
): void {
  try {
    if (!consentementSuiviAccorde()) return; // RGPD : rien sans consentement.
    const instance = tracker;
    if (!instance) return;
    if (!suiviActif) return; // Page sensible (T-048g) ou tracker arrêté.
    instance.event(nom, assainirDonneesEvenement(donnees ?? {}));
  } catch {
    // Best effort : ne jamais remonter d'erreur depuis le suivi UX.
  }
}
