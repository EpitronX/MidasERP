import { z } from "zod";

// Liste blanche des champs exposés publiquement sur un événement. Jamais
// de données personnelles (pas d'e-mail, pas de téléphone).
export const champsPublicsEvenement = [
  "id",
  "date",
  "heure",
  "titre",
  "structureNom",
  "lieuNom",
  "ville",
  "lienBilletterie",
  "statut",
  "placesHumoristes",
] as const;

export const nouvelEvenementSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date invalide"),
  heure: z
    .string()
    .regex(/^\d{2}:\d{2}$/, "Heure invalide")
    .optional()
    .nullable(),
  titre: z.string().min(2).max(200),
  nomStructure: z.string().min(2).max(200),
  nomLieu: z.string().min(2).max(200),
  ville: z.string().max(100).optional().nullable(),
  placesHumoristes: z.number().int().min(0).max(50).optional().nullable(),
  typeRemuneration: z.enum(["cachet", "chapeau", "benevole", "non_precise"]).optional(),
  niveauRecherche: z.enum(["debutants", "confirmes", "tous"]).optional().nullable(),
  lienBilletterie: z.string().url().max(500).optional().nullable(),
});

export type NouvelEvenement = z.infer<typeof nouvelEvenementSchema>;

const MOTIFS_MOT_DE_PASSE = [/mot de passe/i, /password/i, /@gmail\.com.{0,20}\d/i];

// Refuse un champ de texte libre qui ressemble à un mot de passe collé par
// erreur (consigne : jamais le mot de passe Google de la personne).
export function contientProbablementUnMotDePasse(texte: string): boolean {
  if (/^[A-Za-z0-9!@#$%^&*()_+=-]{10,}$/.test(texte.trim()) && /[A-Z]/.test(texte) && /\d/.test(texte)) {
    return true;
  }
  return MOTIFS_MOT_DE_PASSE.some((motif) => motif.test(texte));
}
