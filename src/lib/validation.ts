import { z } from "zod";

export const evenementSchema = z.object({
  nom: z.string().trim().min(1, "Le nom est requis").max(200),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date invalide (AAAA-MM-JJ)"),
  lieuId: z.string().uuid().nullable().optional(),
});

export const evenementMajSchema = evenementSchema.extend({
  statut: z
    .enum(["prevu", "confirme", "annule", "termine"])
    .optional(),
  archive: z.boolean().optional(),
});

export const lieuSchema = z.object({
  nom: z.string().trim().min(1, "Le nom est requis").max(200),
  adresse: z.string().trim().max(500).nullable().optional(),
  ville: z.string().trim().max(200).nullable().optional(),
  capacite: z.number().int().positive().nullable().optional(),
  contact: z.string().trim().max(200).nullable().optional(),
});

export const artisteSchema = z.object({
  nom: z.string().trim().min(1, "Le nom est requis").max(200),
  email: z.string().trim().email().nullable().optional().or(z.literal("")),
  telephone: z.string().trim().max(50).nullable().optional(),
  statutSocial: z.string().trim().max(200).nullable().optional(),
  justificatifStatut: z.string().trim().max(500).nullable().optional(),
});

export const contactSchema = z.object({
  nom: z.string().trim().min(1, "Le nom est requis").max(200),
  email: z.string().trim().email().nullable().optional().or(z.literal("")),
  telephone: z.string().trim().max(50).nullable().optional(),
  accepteEmails: z.boolean().optional(),
});

export const billetSchema = z.object({
  evenementId: z.string().uuid("Événement requis"),
  contactId: z.string().uuid().nullable().optional(),
  prix: z.number().nonnegative("Le prix ne peut pas être négatif"),
  source: z.string().trim().max(200).nullable().optional(),
});

export function validerCorps<T>(
  schema: z.ZodType<T>,
  donnees: unknown,
): { succes: true; donnees: T } | { succes: false; erreur: string } {
  const resultat = schema.safeParse(donnees);
  if (!resultat.success) {
    return {
      succes: false,
      erreur: resultat.error.issues.map((i) => i.message).join(", "),
    };
  }
  return { succes: true, donnees: resultat.data };
}
