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
//      d'utilisateur dans le même onglet, et quand `/login` relance le suivi
//      anonyme après une déconnexion. Branchement direct recommandé (sous GO) :
//      `src/components/bouton-deconnexion.tsx`, juste après le POST
//      `/api/auth/logout`.
//
// Tracking Plan (événements métiers suivis) :
//   - connexion_echouee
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

// true si le navigateur se trouve sur la page de connexion : c'est le point
// d'arrivée de la déconnexion (bouton-deconnexion pousse vers /login) et la
// seule page publique où une identité résiduelle doit être purgée.
function estPageConnexion(): boolean {
  try {
    if (typeof window === "undefined") return false;
    return window.location.pathname.startsWith("/login");
  } catch {
    return false;
  }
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
// Démarrage du tracker
// ---------------------------------------------------------------------------

// Démarre le tracker une seule fois, uniquement si la clé de projet est
// fournie ET le consentement accordé. Session anonyme tant que
// demarrerSuiviUx n'a pas appliqué une identité.
function assurerTracker(): Promise<InstanceTracker | null> {
  if (typeof window === "undefined") return Promise.resolve(null);
  if (!projectKey()) return Promise.resolve(null); // Non provisionné.
  if (!consentementSuiviAccorde()) return Promise.resolve(null); // RGPD.
  if (tracker) return Promise.resolve(tracker);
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
        // Les masques ne révèlent pas la longueur exacte des valeurs cachées.
        randomizeMaskLength: true,
        // Respect du signal DoNotTrack/Global Privacy Control du navigateur.
        respectDoNotTrack: true,
      });

      tracker = instance;
      return instance.start().then(() => instance);
    })
    .catch(() => {
      // Best effort : l'analyse UX ne doit jamais bloquer l'utilisateur.
      tracker = null;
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
    return instance
      .start({ forceNew: true })
      .then((result) => result.success)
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

// Démarre (ou relance) le suivi selon le dernier souhait exprimé, seulement
// si le consentement est présent. Sans consentement : retour silencieux, le
// souhait reste enregistré pour être rejoué à l'accord.
function demarrerSuiviSelonSouhait(): void {
  if (typeof window === "undefined") return;
  const souhait = souhaitDeSuivi;
  if (!souhait) return;
  if (!consentementSuiviAccorde()) return; // RGPD : rien sans consentement.

  if (
    souhait.type === "anonyme" &&
    identiteCourante !== null &&
    estPageConnexion()
  ) {
    // Post-déconnexion : /login relance le suivi anonyme alors que le module
    // porte encore l'identité de l'utilisateur sortant. On purge pour que les
    // actions suivantes (replays, connexion_echouee) n'y soient plus
    // rattachées (P1-3). Hors /login (ex. /store/proposer pour un utilisateur
    // connecté), aucune purge : l'identité en cours est conservée.
    void purgerSession();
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

// À appeler sur une page accessible sans session (ex. /login) pour que les
// événements qui s'y produisent (connexion_echouee) soient capturés, sans
// identité tant qu'aucune session n'existe. Ne démarre rien sans consentement.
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
// /api/auth/logout et avant router.push("/login"). En attendant, elle est
// déclenchée automatiquement par le parcours /login (demarrerSuiviAnonyme)
// et au changement d'utilisateur (demarrerSuiviUx avec un autre userId).
export function reinitialiserIdentite(): void {
  identiteCourante = null;
  void purgerSession();
}

// Événement métier (Tracking Plan). Les métadonnées sont assainies à la
// source ; sans consentement ou sans tracker, l'appel est un no-op silencieux.
export function suivreEvenementMetier(
  nom: EvenementMetier,
  donnees?: Record<string, string | number | boolean>,
): void {
  try {
    if (!consentementSuiviAccorde()) return; // RGPD : rien sans consentement.
    const instance = tracker;
    if (!instance) return;
    instance.event(nom, assainirDonneesEvenement(donnees ?? {}));
  } catch {
    // Best effort : ne jamais remonter d'erreur depuis le suivi UX.
  }
}
