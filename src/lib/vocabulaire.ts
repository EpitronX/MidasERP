import { db } from "@/db";
import { parametresOrganisation } from "@/db/schema-metier";

export type ProfilOrganisation = "auto_entrepreneur" | "association" | "pme";

export type Vocabulaire = {
  adherent: string;
  adherents: string;
  adhesion: string;
  cotisation: string;
  cotisations: string;
};

// Vocabulaire affiché à l'écran selon le profil d'organisation (D, choisi
// à l'onboarding). "événement" reste inchangé dans tous les profils (règle
// du projet : jamais "soirée"). Le vocabulaire financier/comptable
// (factures, mouvements...) est déjà neutre et ne dépend pas du profil.
const VOCABULAIRES: Record<ProfilOrganisation, Vocabulaire> = {
  association: {
    adherent: "Adhérent",
    adherents: "Adhérents",
    adhesion: "Adhésion",
    cotisation: "Cotisation",
    cotisations: "Cotisations",
  },
  auto_entrepreneur: {
    adherent: "Client",
    adherents: "Clients",
    adhesion: "Client",
    cotisation: "Règlement",
    cotisations: "Règlements",
  },
  pme: {
    adherent: "Client",
    adherents: "Clients",
    adhesion: "Client",
    cotisation: "Règlement",
    cotisations: "Règlements",
  },
};

// Le profil change rarement (décidé à l'onboarding, modifiable ensuite
// depuis /parametres-organisation) : un court cache en mémoire évite une
// requête à chaque rendu de la barre de navigation, sans empêcher un
// changement de profil de se refléter après coup (1 minute au plus).
let cache: { profil: ProfilOrganisation; expireLe: number } | null = null;

export async function obtenirProfilOrganisation(): Promise<ProfilOrganisation> {
  if (cache && Date.now() < cache.expireLe) return cache.profil;

  const [ligne] = await db.select().from(parametresOrganisation).limit(1);
  const profil = ligne?.profil ?? "association";
  cache = { profil, expireLe: Date.now() + 60_000 };
  return profil;
}

export async function obtenirVocabulaire(): Promise<Vocabulaire> {
  return VOCABULAIRES[await obtenirProfilOrganisation()];
}
