import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { traductionsInterface } from "@/db/schema-metier";

// Clés de référence (français), source de vérité pour
// src/scripts/traduire-interface.ts : toute clé absente d'ici n'est jamais
// traduite, même si elle existe par erreur dans traductions_interface.
// Première couverture volontairement réduite (navigation principale) :
// étendre à tout l'écran de gestion est un chantier suivant, pas un
// prérequis pour que le mécanisme (schéma + cron + PDF) soit utilisable.
export const CLES_INTERFACE_FR: Record<string, string> = {
  "nav.evenements": "Événements",
  "nav.contacts": "Contacts",
  "nav.paiements": "Paiements",
  "nav.mouvements": "Trésorerie",
  "nav.documents": "Documents",
  "nav.parametres": "Paramètres",
  "pdf.facture": "Facture",
  "pdf.attestation": "Attestation",
  "pdf.contrat": "Contrat",
  "pdf.montant_ht": "Montant HT",
  "pdf.montant_tva": "TVA",
  "pdf.montant_ttc": "Montant TTC",
};

// Langue NULL ou non configurée (cf. languesCiblesInterface) = français,
// valeur de CLES_INTERFACE_FR directement, jamais de recherche en base.
export async function traduireCle(cle: string, langue: string | null | undefined): Promise<string> {
  const defaut = CLES_INTERFACE_FR[cle] ?? cle;
  if (!langue) return defaut;

  const [ligne] = await db
    .select({ valeur: traductionsInterface.valeur })
    .from(traductionsInterface)
    .where(
      and(eq(traductionsInterface.cle, cle), eq(traductionsInterface.langue, langue.toUpperCase())),
    )
    .limit(1);

  return ligne?.valeur ?? defaut;
}
