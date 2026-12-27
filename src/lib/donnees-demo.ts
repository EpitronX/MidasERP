// Jeu de donnees de demonstration (Phase 1, P1.9) : logique pure et
// testable, sans acces base. Le script src/db/seed-demo.ts s'en sert pour
// peupler un environnement de developpement avec un compte par role
// applicatif et quelques enregistrements representatifs.

export const PROFILS_DEMO = [
  {
    role: "administrateur",
    email: "admin.demo@midaserp.local",
    nom: "Alice Admin (demo)",
  },
  {
    role: "gestionnaire",
    email: "gestion.demo@midaserp.local",
    nom: "Gael Gestion (demo)",
  },
  {
    role: "mc",
    email: "mc.demo@midaserp.local",
    nom: "Mona MC (demo)",
  },
  {
    role: "artiste",
    email: "artiste.demo@midaserp.local",
    nom: "Artiste Demo",
  },
  {
    role: "pilotage",
    email: "pilotage.demo@midaserp.local",
    nom: "Paul Pilotage (demo)",
  },
] as const;

export const MOT_DE_PASSE_DEMO_PAR_DEFAUT = "demo-midaserp-2026";
export const LONGUEUR_MIN_MOT_DE_PASSE = 12;

export function dateIsoDansJours(reference: Date, jours: number): string {
  const date = new Date(reference.getTime() + jours * 24 * 60 * 60 * 1000);
  return date.toISOString().slice(0, 10);
}

export function motDePasseDemoValide(motDePasse: string): boolean {
  return motDePasse.length >= LONGUEUR_MIN_MOT_DE_PASSE;
}

// Le seed de demonstration ecrit des comptes et des donnees factices : il
// refuse par defaut en production, sauf autorisation explicite.
export function seedDemoRefuse(environnement: Record<string, string | undefined>): boolean {
  if (environnement.NODE_ENV !== "production") return false;
  return environnement.DEMO_AUTORISER_PRODUCTION !== "oui";
}

export function construireJeuDemo(reference: Date) {
  const aujourdHui = dateIsoDansJours(reference, 0);
  return {
    lieu: {
      nom: "Salle de demonstration (demo)",
      adresse: "1 rue de la Demo",
      ville: "Exempleville",
      capacite: 120,
      contact: "lieu.demo@midaserp.local",
    },
    artiste: {
      nom: "Artiste de demonstration (demo)",
      email: "artiste.fiche.demo@midaserp.local",
      telephone: null,
      statutSocial: "auto-entrepreneur",
    },
    evenement: {
      nom: "Soiree de demonstration (demo)",
      date: dateIsoDansJours(reference, 30),
      statut: "prevu",
    },
    contact: {
      nom: "Camille Martin (demo)",
      email: "camille.demo@midaserp.local",
      telephone: "0600000000",
      accepteEmails: true,
    },
    billet: {
      prix: "15.00",
      source: "demo",
    },
    adherent: {
      dateAdhesion: aujourdHui,
    },
    cotisation: {
      annee: reference.getUTCFullYear(),
      montant: "20.00",
      datePaiement: aujourdHui,
    },
    paiement: {
      role: "cachet",
      montantSaisi: "300.00",
      montantCalcule: "300.00",
    },
    mouvement: {
      date: aujourdHui,
      poste: "Recette billetterie (demo)",
      sens: "entree",
      montant: "45.00",
    },
  };
}
