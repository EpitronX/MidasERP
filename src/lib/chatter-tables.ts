import { adherents, artistes, contacts, evenements, paiements } from "@/db/schema-metier";
import type { ChatterEntiteType } from "./chatter";

// Table réelle derrière chaque type d'entité du chatter, pour vérifier
// qu'une fiche existe avant d'y accrocher un message (entite_id n'est pas
// une vraie clé étrangère en base, voir src/db/schema-metier.ts : une même
// colonne pointe vers 5 tables différentes selon entite_type).
export const CHATTER_TABLES = {
  contact: contacts,
  adherent: adherents,
  artiste: artistes,
  evenement: evenements,
  paiement: paiements,
} satisfies Record<ChatterEntiteType, unknown>;
