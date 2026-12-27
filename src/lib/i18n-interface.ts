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
