import { z } from "zod";
import { CAPACITES_DISPONIBLES } from "./modules-capacites";

// Format AAAA-MM-JJ (ISO court), utilisé par tous les champs date de
// l'application : un seul motif, pour éviter qu'une correction ou un
// assouplissement futur n'oublie l'une des occurrences.
export const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date invalide (AAAA-MM-JJ)");

export const evenementSchema = z.object({
  nom: z.string().trim().min(1, "Le nom est requis").max(200),
  date: dateSchema,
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

export const whatsappGroupeSchema = z.object({
  nom: z.string().trim().min(1, "Le nom est requis").max(200),
  groupeId: z.string().trim().max(200).nullable().optional(),
  actif: z.boolean().optional(),
  notifiePaiementSansFacture: z.boolean().optional(),
  notifieTicketSupportOuvert: z.boolean().optional(),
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
  dateVersement: dateSchema.nullable().optional(),
});

export const mouvementSchema = z.object({
  date: dateSchema,
  poste: z.string().trim().min(1, "Le poste est requis").max(200),
  sens: z.string().trim().min(1, "Le sens est requis").max(50),
  montant: z.number(),
  justificatif: z.string().trim().max(500).nullable().optional(),
  rapproche: z.boolean().optional(),
  // Champs pour l'export FEC (cf. src/lib/export-fec.ts) : facultatifs à
  // la saisie, mais un mouvement sans compte renseigné est exclu de
  // l'export tant qu'il n'est pas complété.
  compteNum: z.string().trim().max(20).nullable().optional(),
  compteLib: z.string().trim().max(200).nullable().optional(),
  compteTresorerieNum: z.string().trim().max(20).optional(),
  compteTresorerieLib: z.string().trim().max(200).optional(),
  journalCode: z.string().trim().max(10).optional(),
  journalLib: z.string().trim().max(200).optional(),
  pieceDate: dateSchema.nullable().optional(),
  ecritureLib: z.string().trim().max(200).nullable().optional(),
});

export const echeanceSchema = z.object({
  libelle: z.string().trim().min(1, "Le libellé est requis").max(200),
  dateEcheance: dateSchema,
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
  dateAdhesion: dateSchema,
  alerte: z.boolean().optional(),
});

export const cotisationSchema = z.object({
  adherentId: z.string().uuid("Adhérent requis"),
  annee: z.number().int().min(2000).max(2100),
  montant: z.number().nonnegative("Le montant ne peut pas être négatif"),
  datePaiement: dateSchema.nullable().optional(),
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
  role: z.enum(["administrateur", "gestionnaire", "mc", "artiste", "pilotage"]),
  actif: z.boolean().optional(),
  // Requis à la création, optionnel à l'édition (laisser vide = inchangé).
  motDePasse: z
    .string()
    .min(12, "12 caractères minimum")
    .optional()
    .or(z.literal("")),
  artisteId: z.string().uuid().nullable().optional(),
});

export const questionnaireSchema = z.object({
  titre: z.string().trim().min(1, "Le titre est requis").max(300),
  description: z.string().trim().max(2000).nullable().optional(),
  statut: z.enum(["brouillon", "publie", "archive"]).optional(),
  accesPublic: z.boolean().optional(),
  modele: z.string().trim().max(100).nullable().optional(),
});

export const questionQuestionnaireSchema = z.object({
  type: z.enum([
    "texte_court",
    "texte_long",
    "choix_unique",
    "choix_multiple",
    "echelle",
    "date",
    "email",
  ]),
  libelle: z.string().trim().min(1, "Le libellé est requis").max(500),
  obligatoire: z.boolean().optional(),
  ordre: z.number().int().optional(),
  options: z.string().trim().max(2000).nullable().optional(),
});

// Réponse à un questionnaire : { [questionId]: valeur | valeur[] }
export const reponseQuestionnaireSchema = z.object({
  repondantNom: z.string().trim().max(200).nullable().optional(),
  repondantEmail: z.string().trim().email().nullable().optional().or(z.literal("")),
  reponses: z.record(z.string().uuid(), z.union([z.string(), z.array(z.string())])),
});

export const erreurClientSchema = z.object({
  message: z.string().trim().min(1).max(2000),
  pile: z.string().trim().max(10000).nullable().optional(),
  route: z.string().trim().max(500).nullable().optional(),
});

// GED : métadonnées d'un document, fournies en parallèle du fichier lui-même
// (cf. route d'upload, qui lit un formData multipart et non un JSON).
export const documentMetaSchema = z.object({
  nom: z.string().trim().min(1, "Le nom est requis").max(200),
  typeDocument: z.enum([
    "facture",
    "attestation",
    "contrat",
    "convention",
    "releve_bancaire",
    "correspondance",
    "justificatif",
    "autre",
  ]),
  evenementId: z.string().uuid().nullable().optional().or(z.literal("")),
  artisteId: z.string().uuid().nullable().optional().or(z.literal("")),
  dateDocument: z.string().trim().nullable().optional().or(z.literal("")),
  description: z.string().trim().max(1000).nullable().optional(),
});

export const documentMajSchema = z.object({
  nom: z.string().trim().min(1).max(200).optional(),
  typeDocument: z
    .enum([
      "facture",
      "attestation",
      "contrat",
      "convention",
      "releve_bancaire",
      "correspondance",
      "justificatif",
      "autre",
    ])
    .optional(),
  evenementId: z.string().uuid().nullable().optional(),
  artisteId: z.string().uuid().nullable().optional(),
  dateDocument: z.string().trim().nullable().optional(),
  description: z.string().trim().max(1000).nullable().optional(),
  statutSignature: z
    .enum(["non_concerne", "brouillon", "envoye_signature", "signe"])
    .optional(),
  signaturePrestataireId: z.string().trim().max(200).nullable().optional(),
  signatureFichierUrl: z.string().trim().max(1000).nullable().optional(),
});

// signataire par champ attendu dans le gabarit PDF (cf. ancreChamp, la
// chaîne exacte du document sous laquelle Universign place le champ).
export const demandeSignatureSchema = z.object({
  signataires: z
    .array(
      z.object({
        email: z.string().trim().email("E-mail invalide"),
        nomComplet: z.string().trim().max(200).optional(),
        ancreChamp: z.string().trim().min(1, "L'ancre du champ est requise").max(200),
      }),
    )
    .min(1, "Au moins un signataire est requis")
    .max(50),
});

// Créé côté conteneur client (POST /api/sav/tickets, registre central) ou
// directement côté registre pour un test manuel : clientId toujours requis,
// le registre ne déduit jamais l'appelant autrement.
export const ticketSchema = z.object({
  clientId: z.string().uuid("Client requis"),
  sujet: z.string().trim().min(1, "Le sujet est requis").max(200),
  description: z.string().trim().max(5000).optional(),
  priorite: z.enum(["basse", "normale", "haute", "bloquante"]).optional(),
});

export const ticketMajSchema = z.object({
  statut: z.enum(["ouvert", "en_cours", "resolu", "ferme"]).optional(),
  priorite: z.enum(["basse", "normale", "haute", "bloquante"]).optional(),
});

// API publique (clés, jetons) : voir src/lib/api-publique-scopes.ts pour
// la liste fermée des scopes (vérifiée en plus de ce schéma dans la
// route, un zod enum figerait la liste à l'écriture du schéma).
export const cleApiCreationSchema = z.object({
  clientId: z.string().uuid("Client requis"),
  nom: z.string().trim().min(1, "Le nom est requis").max(200),
  scopes: z.array(z.string()).min(1, "Au moins un scope est requis"),
});

export const cleApiJetonSchema = z.object({
  clientId: z.string().uuid("Client requis"),
  secret: z.string().min(1, "Secret requis"),
});

export const demandeAmeliorationSchema = z.object({
  titre: z.string().trim().min(1, "Le titre est requis").max(200),
  description: z.string().trim().max(5000).nullable().optional(),
});

export const messageTicketSchema = z.object({
  // Renseigné par le conteneur client (son propre clientId) pour prouver
  // qu'il a le droit de lire/écrire sur ce ticket précis ; absent quand le
  // message vient de l'interface centrale (éditeur), authentifiée par
  // session.
  clientId: z.string().uuid().optional(),
  auteurNom: z.string().trim().max(200).optional(),
  contenu: z.string().trim().min(1, "Le message est requis").max(5000),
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

// --- Espace communautaire -----------------------------------------------

export const inscriptionCommunauteSchema = z.object({
  email: z.string().trim().email("Email invalide"),
  motDePasse: z.string().min(12, "12 caractères minimum"),
  nomAffiche: z.string().trim().min(1, "Le nom affiché est requis").max(100),
});

export const contributionCommunauteSchema = z.object({
  type: z.enum(["module", "questionnaire"]),
  titre: z.string().trim().min(1, "Le titre est requis").max(200),
  description: z.string().trim().min(1, "La description est requise").max(5000),
  urlRessource: z
    .string()
    .trim()
    .url("URL invalide")
    .max(500)
    .nullable()
    .optional()
    .or(z.literal("")),
  version: z.string().trim().max(50).nullable().optional(),
});

export const decisionModerationCommunauteSchema = z.object({
  statut: z.enum(["publie", "rejete", "suspendu"]),
  motifDecision: z.string().trim().max(2000).nullable().optional(),
});

export const signalementCommunauteSchema = z.object({
  motif: z.string().trim().min(1, "Le motif est requis").max(200),
  description: z.string().trim().max(2000).nullable().optional(),
  signaleParEmail: z
    .string()
    .trim()
    .email("Email invalide")
    .nullable()
    .optional()
    .or(z.literal("")),
});

export const decisionSignalementCommunauteSchema = z.object({
  statut: z.enum(["traite", "rejete"]),
});

export const contactConfianceSchema = z.object({
  contactUtilisateurId: z.string().uuid("Le tiers de confiance est requis"),
  delaiCarenceHeures: z.number().int().min(1).max(24 * 30).optional(),
  actif: z.boolean().optional(),
});

export const borneKiosqueSchema = z.object({
  nom: z.string().trim().min(1, "Le nom est requis").max(200),
  pin: z
    .string()
    .trim()
    .regex(/^\d{4,8}$/, "Le code PIN doit comporter 4 à 8 chiffres")
    .optional(),
  autoriseAdhesion: z.boolean().optional(),
  autoriseEmargement: z.boolean().optional(),
  autoriseBilletterie: z.boolean().optional(),
  actif: z.boolean().optional(),
});

export const deverrouillageBorneSchema = z.object({
  pin: z.string().trim().min(1, "Le code PIN est requis").max(8),
});

export const reglementConsommateurSchema = z.object({
  type: z.enum(["billet_en_ligne", "cotisation_en_ligne", "autre_vente_a_distance"]),
  contactId: z.string().uuid().nullable().optional(),
  referenceId: z.string().uuid().nullable().optional(),
  montant: z.number().nonnegative("Le montant ne peut pas être négatif"),
  accepteExecutionImmediate: z.boolean().optional(),
});

export const exerciceRetractationSchema = z.object({
  motifRetractation: z.string().trim().max(2000).nullable().optional(),
});

export const parametresMediationSchema = z.object({
  nomMediateur: z.string().trim().max(200).optional(),
  adresseMediateur: z.string().trim().max(500).nullable().optional(),
  siteUrlMediateur: z
    .string()
    .trim()
    .url("URL invalide")
    .nullable()
    .optional()
    .or(z.literal("")),
});

export const compteBancaireSchema = z.object({
  nom: z.string().trim().min(1, "Le nom est requis").max(200),
  ibanMasque: z.string().trim().max(50).nullable().optional(),
  estCompteReserve: z.boolean().optional(),
  actif: z.boolean().optional(),
});

export const soldeCompteBancaireSchema = z.object({
  compteId: z.string().uuid("Le compte est requis"),
  date: dateSchema,
  solde: z.number(),
});

export const preferencesAffichageSchema = z.object({
  policeDyslexie: z.boolean().optional(),
  paletteDaltonisme: z.boolean().optional(),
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
