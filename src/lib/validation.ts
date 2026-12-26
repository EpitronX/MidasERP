import { z } from "zod";
import { CAPACITES_DISPONIBLES } from "./modules-capacites";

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

export const paiementSchema = z.object({
  evenementId: z.string().uuid().nullable().optional(),
  artisteId: z.string().uuid().nullable().optional(),
  role: z.string().trim().max(200).nullable().optional(),
  montantSaisi: z.number().nullable().optional(),
  montantCalcule: z.number().nullable().optional(),
  factureRecue: z.boolean().optional(),
  referenceFacture: z.string().trim().max(200).nullable().optional(),
  dateVersement: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date invalide (AAAA-MM-JJ)")
    .nullable()
    .optional(),
});

export const mouvementSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date invalide (AAAA-MM-JJ)"),
  poste: z.string().trim().min(1, "Le poste est requis").max(200),
  sens: z.string().trim().min(1, "Le sens est requis").max(50),
  montant: z.number(),
  justificatif: z.string().trim().max(500).nullable().optional(),
  rapproche: z.boolean().optional(),
});

export const echeanceSchema = z.object({
  libelle: z.string().trim().min(1, "Le libellé est requis").max(200),
  dateEcheance: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date invalide (AAAA-MM-JJ)"),
  montant: z.number().nullable().optional(),
  alerte: z.boolean().optional(),
});

export const financementSchema = z.object({
  organisme: z.string().trim().min(1, "L'organisme est requis").max(200),
  montantDemande: z.number().nullable().optional(),
  montantObtenu: z.number().nullable().optional(),
  statut: z.string().trim().max(50).optional(),
  alerte: z.boolean().optional(),
});

export const adherentSchema = z.object({
  contactId: z.string().uuid().nullable().optional(),
  dateAdhesion: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date invalide (AAAA-MM-JJ)"),
  alerte: z.boolean().optional(),
});

export const cotisationSchema = z.object({
  adherentId: z.string().uuid("Adhérent requis"),
  annee: z.number().int().min(2000).max(2100),
  montant: z.number().nonnegative("Le montant ne peut pas être négatif"),
  datePaiement: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date invalide (AAAA-MM-JJ)")
    .nullable()
    .optional(),
});

export const budgetSchema = z.object({
  annee: z.number().int().min(2000).max(2100),
  poste: z.string().trim().min(1, "Le poste est requis").max(200),
  sens: z.string().trim().min(1, "Le sens est requis").max(50),
  montantPrevu: z.number(),
  alerte: z.boolean().optional(),
});

export const materielSchema = z.object({
  nom: z.string().trim().min(1, "Le nom est requis").max(200),
  etat: z.string().trim().max(200).nullable().optional(),
  localisation: z.string().trim().max(200).nullable().optional(),
  alerte: z.boolean().optional(),
});

export const echangeSchema = z.object({
  contactId: z.string().uuid().nullable().optional(),
  canal: z.string().trim().max(200).nullable().optional(),
  resume: z.string().trim().max(2000).nullable().optional(),
});

export const consentementSchema = z.object({
  contactId: z.string().uuid("Contact requis"),
  type: z.string().trim().min(1, "Le type est requis").max(100),
  accorde: z.boolean(),
});

export const identifiantsSchema = z.object({
  email: z.string().trim().email("Email invalide"),
  motDePasse: z.string().min(1, "Mot de passe requis"),
});

export const pagePubliqueSchema = z.object({
  titre: z.string().trim().min(1, "Le titre est requis").max(200),
  date: z.string().trim().nullable().optional().or(z.literal("")),
  contenu: z.string().trim().min(1, "Le contenu est requis"),
  // Validation fine (upload interne ou URL http(s) externe) faite par
  // urlPhotoValide dans la route, pas ici.
  photoUrls: z.array(z.string().trim().min(1)).optional(),
  publie: z.boolean().optional(),
});

export const vitrineInformationsSchema = z.object({
  texte: z.string().trim().optional(),
  adresse: z.string().trim().max(500).nullable().optional(),
  email: z.string().trim().email().nullable().optional().or(z.literal("")),
  telephone: z.string().trim().max(50).nullable().optional(),
  horaires: z.string().trim().max(1000).nullable().optional(),
});

export const utilisateurSchema = z.object({
  nom: z.string().trim().min(1, "Le nom est requis").max(200),
  email: z.string().trim().email("Email invalide"),
  role: z.enum(["administrateur", "gestionnaire", "mc", "artiste"]),
  actif: z.boolean().optional(),
  // Requis à la création, optionnel à l'édition (laisser vide = inchangé).
  motDePasse: z
    .string()
    .min(12, "12 caractères minimum")
    .optional()
    .or(z.literal("")),
  artisteId: z.string().uuid().nullable().optional(),
});

// --- Store de modules ---------------------------------------------------

const slugRegex = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export const soumissionModuleSchema = z.object({
  nomAuteur: z.string().trim().min(1, "Le nom est requis").max(200),
  emailAuteur: z.string().trim().email("Email invalide"),
  nom: z.string().trim().min(1, "Le nom du module est requis").max(200),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(slugRegex, "Slug invalide (minuscules, chiffres, tirets)")
    .max(100),
  description: z.string().trim().min(1, "La description est requise").max(5000),
  categorie: z.string().trim().max(100).nullable().optional(),
  prixMensuelCentimes: z.number().int().nonnegative().nullable().optional(),
  numeroVersion: z.string().trim().min(1, "Le numéro de version est requis").max(50),
  notesVersion: z.string().trim().max(2000).nullable().optional(),
  cheminPackage: z.string().trim().max(500).nullable().optional(),
  // Capacités demandées : uniquement dans la liste fermée et prédéfinie
  // (D3, src/lib/modules-capacites.ts), jamais une valeur libre.
  capacitesDemandees: z.array(z.enum(CAPACITES_DISPONIBLES)).max(20).optional().default([]),
  // L'auteur doit explicitement accepter la version courante de la
  // charte de publication pour pouvoir soumettre un module.
  versionGuidelineAcceptee: z.string().trim().min(1, "Acceptation de la charte requise"),
});

export const revueModuleSchema = z.object({
  statut: z.enum(["approuve", "rejete"]),
  commentaireRevue: z.string().trim().max(2000).nullable().optional(),
  // Sous-ensemble des capacités demandées que l'administrateur valide
  // réellement : un module n'obtient jamais plus que ce qui est approuvé
  // ici, quelle que soit sa demande.
  capacitesApprouvees: z.array(z.enum(CAPACITES_DISPONIBLES)).max(20).optional().default([]),
});

export const signalementModuleSchema = z.object({
  emailSignalant: z.string().trim().email().nullable().optional().or(z.literal("")),
  motif: z.string().trim().min(1, "Le motif est requis").max(200),
  description: z.string().trim().max(2000).nullable().optional(),
});

export const traitementSignalementSchema = z.object({
  statut: z.enum(["en_cours", "resolu", "rejete"]),
});

export const commandeModuleSchema = z.object({
  // Le client s'identifie par son sous-domaine MIDAS ERP (ex. "moncollectif"
  // pour moncollectif.midaserp.com), déjà connu de lui, plutôt que par un
  // identifiant interne : voir deploiements.sousDomaine.
  sousDomaine: z.string().trim().min(1, "Sous-domaine requis").max(100),
  moduleIds: z.array(z.string().uuid()).min(1, "Le panier est vide"),
});

export const activationModuleGratuitSchema = z.object({
  sousDomaine: z.string().trim().min(1, "Sous-domaine requis").max(100),
});

// Appel serveur à serveur depuis le conteneur d'un client (même principe
// que /api/licence/verifier, D13) : identifié par son clientId
// (CLIENT_ID du conteneur), pas par une session.
export const executionModuleClientSchema = z.object({
  clientId: z.string().uuid("clientId requis"),
  fonctionExportee: z.string().trim().min(1, "Fonction requise").max(200),
  entree: z.unknown().optional(),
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
