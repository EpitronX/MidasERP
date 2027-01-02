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

export const LONGUEUR_MIN_MOT_DE_PASSE = 12;
export const LONGUEUR_MIN_MOT_DE_PASSE_GENERE = 16;
// Mot de passe demo deterministe (documentation/demo locale uniquement).
// Utilise UNIQUEMENT quand DEMO_MOT_DE_PASSE est absent ET que l'on n'est
// pas en production explicitement autorisee. En prod, fournir DEMO_MOT_DE_PASSE.
export const MOT_DE_PASSE_DEMO_DEFAUT = "DemoDebutante2027!";

export function dateIsoDansJours(reference: Date, jours: number): string {
  const date = new Date(reference.getTime() + jours * 24 * 60 * 60 * 1000);
  return date.toISOString().slice(0, 10);
}

export function motDePasseDemoValide(motDePasse: string): boolean {
  return motDePasse.length >= LONGUEUR_MIN_MOT_DE_PASSE;
}

/**
 * Verifie si le seed de demonstration est autorise dans l'environnement donne.
 * Logique :
 * - En production (NODE_ENV === "production") : autorise UNIQUEMENT si
 *   DEMO_AUTORISER_PRODUCTION === "true" (explicite).
 * - Hors production : toujours autorise (usage local/developpement).
 * Retourne { autorise: boolean, raison: string }.
 */
export function verifierAutorisationSeedDemo(
  environnement: Record<string, string | undefined>
): { autorise: boolean; raison: string } {
  const estEnProduction = environnement.NODE_ENV === "production";

  if (estEnProduction) {
    const autoriseExplicitement = environnement.DEMO_AUTORISER_PRODUCTION === "true";
    if (autoriseExplicitement) {
      return { autorise: true, raison: "Production autorisee via DEMO_AUTORISER_PRODUCTION=true" };
    }
    return {
      autorise: false,
      raison: "Seed de demonstration refuse en production. Definissez DEMO_AUTORISER_PRODUCTION=true pour autoriser explicitement.",
    };
  }

  return { autorise: true, raison: "Environnement non-production (développement/test)" };
}

/**
 * Genere un mot de passe fort aleatoire pour la demonstration.
 * Utilise crypto.randomBytes avec encodage base64url.
 * Longueur minimale : 16 caracteres.
 */
export function genererMotDePasseDemo(): string {
  // 24 octets -> 32 caracteres base64url (sans padding), bien au-dela de 16
  const octets = new Uint8Array(24);
  crypto.getRandomValues(octets);
  // Convertir en base64url (sans +, /, =)
  let binaire = "";
  for (const octet of octets) {
    binaire += String.fromCharCode(octet);
  }
  return btoa(binaire).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
}

/**
 * @deprecated Utilisez verifierAutorisationSeedDemo a la place.
 * Conserve pour compatibilite avec l'ancien test.
 */
export function seedDemoRefuse(environnement: Record<string, string | undefined>): boolean {
  return !verifierAutorisationSeedDemo(environnement).autorise;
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
