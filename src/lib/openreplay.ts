"use client";

// Intégration OpenReplay (auto-hébergé, voir infra/openreplay/).
//
// Démarche Data-Driven Design : détecter automatiquement les frictions
// ergonomiques (rage clicks, dead clicks, parcours) et corréler quelques
// événements métiers à fort enjeu (ventes, paiements, RGPD) à ces replays,
// sans jamais transmettre de donnée personnelle ou financière dans les
// métadonnées d'événement (le montant, le nom ou l'email d'un contact ne
// sont jamais envoyés : seuls des identifiants techniques et des
// indicateurs booléens/catégoriels le sont).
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
// Le tracker ne démarre que si NEXT_PUBLIC_OPENREPLAY_PROJECT_KEY est
// défini (absent par défaut : fonctionnalité optionnelle, désactivée tant
// qu'un administrateur n'a pas provisionné le projet OpenReplay). Un échec
// de démarrage ou d'envoi ne doit jamais perturber l'utilisateur : toutes
// les fonctions de ce module sont best effort.

import type Tracker from "@openreplay/tracker/cjs";

export type EvenementMetier =
  | "connexion_echouee"
  | "evenement_cree"
  | "billet_vendu"
  | "paiement_enregistre"
  | "contact_exporte"
  | "contact_anonymise"
  | "module_propose";

let tracker: InstanceType<typeof Tracker> | null = null;
let demarrageEnCours = false;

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

// Démarre le tracker une seule fois (session anonyme tant que
// demarrerSuiviUx n'a pas appliqué une identité). Utilisé aussi bien sur
// les pages publiques/connexion (événement connexion_echouee, avant toute
// session) que depuis SuiviUxClient une fois connecté.
function assurerTracker(): Promise<InstanceType<typeof Tracker> | null> {
  if (typeof window === "undefined") return Promise.resolve(null);
  if (!projectKey()) return Promise.resolve(null); // Non provisionné.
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

// À appeler sur une page accessible sans session (ex. /login) pour que les
// événements qui s'y produisent (connexion_echouee) soient capturés, sans
// identité tant qu'aucune session n'existe.
export function demarrerSuiviAnonyme(): void {
  void assurerTracker();
}

export function demarrerSuiviUx(session: {
  userId: string;
  role: string;
}): void {
  void assurerTracker().then((instance) => {
    if (!instance) return;
    // Segmentation par profil (D5 : userId interne + rôle en métadonnée),
    // via les méthodes dédiées, comme demandé.
    instance.setUserID(session.userId);
    instance.setMetadata("role", session.role);
    instance.setMetadata("tenant", tenantDepuisHote());
  });
}

export function suivreEvenementMetier(
  nom: EvenementMetier,
  donnees?: Record<string, string | number | boolean>,
): void {
  try {
    tracker?.event(nom, donnees ?? {});
  } catch {
    // Best effort : ne jamais remonter d'erreur depuis le suivi UX.
  }
}
