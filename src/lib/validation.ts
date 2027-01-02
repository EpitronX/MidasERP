import { z } from "zod";
import { CAPACITES_DISPONIBLES } from "./modules-capacites";

// Format AAAA-MM-JJ (ISO court), utilisé par tous les champs date de
// l'application : un seul motif, pour éviter qu'une correction ou un
// assouplissement futur n'oublie l'une des occurrences.
export const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date invalide (AAAA-MM-JJ)");

// Identifiant d'URL (segment [id]) : même forme que les uuid exigés dans
// les schémas de corps (z.string().uuid(), cf. billetSchema, ticketSchema…),
// avec un message français dédié. Vérification en safeParse côté route
// (cf. /api/contacts/[id]/anonymiser) avant tout accès base.
export const idSchema = z.string().uuid("Identifiant invalide");

// Champ à ajouter (via .extend(champVersion)) au schéma de validation de
// toute route PATCH protégée par verrouillage optimiste (voir
// src/lib/ecriture-auditee.ts) : le client doit renvoyer le numéro de
// version qu'il a lu, pour que le serveur détecte une édition concurrente.
export const champVersion = {
  version: z.number().int().nonnegative("Version invalide"),
};

// Webhooks sortants (Phase 1, P1.11) : liste fermee des evenements qu'un
// abonnement peut souscrire. Etendre ici au fur et a mesure que de nouveaux
// points d'emission sont cables (src/lib/webhooks.ts, declencherWebhook).
export const EVENEMENTS_WEBHOOK_DISPONIBLES = [
  "evenements.cree",
  "billets.cree",
] as const;

export const webhookAbonnementSchema = z.object({
  url: z.string().trim().url("URL invalide"),
  evenements: z
    .array(z.enum(EVENEMENTS_WEBHOOK_DISPONIBLES))
    .min(1, "Au moins un evenement doit etre selectionne"),
  actif: z.boolean().optional(),
});

export const evenementSchema = z.object({
  nom: z.string().trim().min(1, "Le nom est requis").max(200),
  date: dateSchema,
  lieuId: z.string().uuid().nullable().optional(),
  // Jauge de réservation (anti-surréservation billetterie) : NULL/absent =
  // aucune limite de capacité.
  capacite: z
    .number()
    .int("La capacité doit être un nombre entier")
    .min(0, "La capacité ne peut pas être négative")
    .nullable()
    .optional(),
  // Sécurité granulaire (RLS) : gestionnaire responsable de cet événement,
  // voir src/lib/rls.ts. NULL/absent = pas encore assigné.
  responsableId: z.string().uuid().nullable().optional(),
});

export const evenementMajSchema = evenementSchema.extend({
  statut: z.enum(["prevu", "confirme", "annule", "termine"]).optional(),
  archive: z.boolean().optional(),
  // communicationForcee à true fige communicationLancee (ex. date annulée,
  // rodage privé) : l'indicateur de diffusion affiche alors "N/A" au lieu
  // d'un état (voir src/lib/diffusion.ts).
  communicationLancee: z.boolean().optional(),
  communicationForcee: z.boolean().optional(),
});

export const diffusionPlateformeSchema = z.object({
  nom: z.string().trim().min(1, "Le nom est requis").max(100),
  obligatoire: z.boolean().optional(),
  ordre: z.number().int().optional(),
  actif: z.boolean().optional(),
});

export const diffusionPlateformeMajSchema = diffusionPlateformeSchema.partial();

export const diffusionMajSchema = z.object({
  statut: z.enum(["a_faire", "fait"]),
  url: z.string().trim().url().max(500).nullable().optional().or(z.literal("")),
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
  // Sécurité granulaire (RLS), voir evenementSchema.responsableId ci-dessus.
  responsableId: z.string().uuid().nullable().optional(),
});

export const contactSchema = z.object({
  nom: z.string().trim().min(1, "Le nom est requis").max(200),
  email: z.string().trim().email().nullable().optional().or(z.literal("")),
  telephone: z.string().trim().max(50).nullable().optional(),
  // Champs tiers (facturation), facultatifs : un contact simple (adhérent,
  // particulier) n'en a pas. Pré-remplissables via /api/recherche-entreprises
  // mais toujours modifiables à la main ensuite.
  siret: z
    .string()
    .trim()
    .regex(/^\d{14}$/, "Le SIRET doit comporter 14 chiffres")
    .nullable()
    .optional()
    .or(z.literal("")),
  adresse: z.string().trim().max(500).nullable().optional(),
  tvaIntracommunautaire: z
    .string()
    .trim()
    .regex(
      /^[A-Z]{2}[A-Z0-9]{2,13}$/,
      "Le numéro de TVA intracommunautaire est invalide",
    )
    .nullable()
    .optional()
    .or(z.literal("")),
  accepteEmails: z.boolean().optional(),
  // Sécurité granulaire (RLS), voir evenementSchema.responsableId ci-dessus.
  responsableId: z.string().uuid().nullable().optional(),
});

export const chatterMessageSchema = z.object({
  corps: z.string().trim().min(1, "Le message est requis").max(5000),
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

// Grille tarifaire billetterie (v1.2) : tarifs nommes par evenement.
export const tarifBilletSchema = z.object({
  libelle: z.string().trim().min(1, "Le libellé est requis").max(100),
  // Prix unitaire en centimes (entier >= 1).
  prix: z.number().int("Le prix doit être un entier (centimes)").min(1, "Le prix doit être au moins 1 centime"),
  quota: z.number().int().min(0).nullable().optional(),
  actif: z.boolean().optional(),
  ordre: z.number().int().min(0).optional(),
});

export const tarifBilletMajSchema = tarifBilletSchema.partial();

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

// T-041 : sens/recurrence/actif sont envoyés par le formulaire
// /echeances (echeance-form.tsx) et consommés par le prévisionnel de
// trésorerie — sans ces champs le schema les strip à la validation et les
// routes ne les persistent jamais (défauts sens="sortie",
// recurrence=NULL, actif=true), ce qui masque entrées et charges
// récurrentes. Ils restent facultatifs pour ne pas casser les clients
// API qui n'envoient que les champs historiques.
export const echeanceSchema = z.object({
  libelle: z.string().trim().min(1, "Le libellé est requis").max(200),
  dateEcheance: dateSchema,
  montant: z.number().nullable().optional(),
  alerte: z.boolean().optional(),
  sens: z.enum(["sortie", "entree"]).optional(),
  recurrence: z
    .enum(["mensuelle", "trimestrielle", "annuelle"])
    .nullable()
    .optional(),
  actif: z.boolean().optional(),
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

export const donSchema = z.object({
  donateurId: z.string().uuid().nullable().optional(),
  montant: z.number().positive("Le montant doit être positif"),
  dateDon: dateSchema.nullable().optional(),
  commentaire: z.string().trim().max(1000).nullable().optional(),
});

// Rapprochement manuel d'une ligne de relevé bancaire : un seul des trois
// liens (cotisation / don / référence facture libre) à la fois, jamais
// combinés. "ignoree" et "a_rapprocher" ne prennent aucun lien.
export const rapprochementLigneSchema = z
  .object({
    statut: z.enum(["a_rapprocher", "rapproche", "ignoree"]),
    cotisationId: z.string().uuid().nullable().optional(),
    donId: z.string().uuid().nullable().optional(),
    referenceFacture: z.string().trim().max(200).nullable().optional(),
  })
  .refine(
    (donnees) =>
      donnees.statut === "rapproche"
        ? [
            donnees.cotisationId,
            donnees.donId,
            donnees.referenceFacture,
          ].filter((valeur) => valeur).length === 1
        : true,
    {
      message:
        "Un rapprochement doit référencer exactement une cotisation, un don ou une facture",
    },
  );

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
  repondantEmail: z
    .string()
    .trim()
    .email()
    .nullable()
    .optional()
    .or(z.literal("")),
  reponses: z.record(
    z.string().uuid(),
    z.union([z.string(), z.array(z.string())]),
  ),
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
    "devis",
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
      "devis",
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
        ancreChamp: z
          .string()
          .trim()
          .min(1, "L'ancre du champ est requise")
          .max(200),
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
  page: z.string().trim().max(300).nullable().optional(),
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
  numeroVersion: z
    .string()
    .trim()
    .min(1, "Le numéro de version est requis")
    .max(50),
  notesVersion: z.string().trim().max(2000).nullable().optional(),
  cheminPackage: z.string().trim().max(500).nullable().optional(),
  // Capacités demandées : uniquement dans la liste fermée et prédéfinie
  // (D3, src/lib/modules-capacites.ts), jamais une valeur libre.
  capacitesDemandees: z
    .array(z.enum(CAPACITES_DISPONIBLES))
    .max(20)
    .optional()
    .default([]),
  // L'auteur doit explicitement accepter la version courante de la
  // charte de publication pour pouvoir soumettre un module.
  versionGuidelineAcceptee: z
    .string()
    .trim()
    .min(1, "Acceptation de la charte requise"),
});

export const revueModuleSchema = z.object({
  statut: z.enum(["approuve", "rejete"]),
  commentaireRevue: z.string().trim().max(2000).nullable().optional(),
  // Sous-ensemble des capacités demandées que l'administrateur valide
  // réellement : un module n'obtient jamais plus que ce qui est approuvé
  // ici, quelle que soit sa demande.
  capacitesApprouvees: z
    .array(z.enum(CAPACITES_DISPONIBLES))
    .max(20)
    .optional()
    .default([]),
});

// Fiche module modifiable depuis l'interface d'administration (registre
// central, /api/admin/modules) : identifiant de la ligne à corriger puis
// les mêmes champs de catalogue que la soumission. Le statut reprend la
// liste fermée statut_module (src/db/schema.ts), jamais une valeur libre.
// La route est une collection sans segment [id], l'identifiant voyage donc
// dans le corps.
export const moduleAdminMajSchema = z.object({
  id: z.string().uuid("id invalide"),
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
  statut: z.enum([
    "brouillon",
    "soumis",
    "en_revue",
    "approuve",
    "rejete",
    "suspendu",
  ]),
});

export const signalementModuleSchema = z.object({
  emailSignalant: z
    .string()
    .trim()
    .email()
    .nullable()
    .optional()
    .or(z.literal("")),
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

// Commande ciblée sur un module précis du store
// (POST /api/store/modules/[slug]/commandes) : le client s'identifie par son
// sous-domaine ; la ligne de commande est déduite du slug dans l'URL, pas
// d'une liste de panier à choisir.
export const commandeModuleSlugSchema = z.object({
  sousDomaine: z.string().trim().min(1, "Sous-domaine requis").max(100),
});

// Création manuelle d'une commande pour un module identifié par son slug
// (console admin/gestionnaire, saisie hors Stripe) : seul le client
// acheteur est fourni, le montant est repris du prix courant du module
// côté serveur (jamais accepté du client).
export const commandeModuleManuelleSchema = z.object({
  clientId: z.string().uuid("clientId invalide"),
});

export const activationModuleGratuitSchema = z.object({
  // Le conteneur client s'identifie par son clientId (CLIENT_ID du conteneur)
  // et fournit son sous-domaine pour activer le module gratuit.
  clientId: z.string().uuid("clientId requis"),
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

// --- Prospection multicanal (D1 à D5, thread "Connecter mail/Insta/
// WhatsApp pour prospection", 27/12/2026) -----------------------------

export const connecteurProspectionSchema = z.object({
  canal: z.enum(["email", "instagram", "whatsapp"]),
  fournisseur: z.enum(["gmail", "outlook", "imap"]).nullable().optional(),
  compteLabel: z.string().trim().min(1, "Le compte est requis").max(200),
  // Secret en clair, reçu une seule fois à la connexion : pour l'e-mail
  // (fournisseur imap/gmail/outlook via SMTP), un JSON
  // {hote,port,securise,utilisateur,motDePasse} ; pour whatsapp, un JSON
  // {phoneNumberId,token} ; pour instagram, un jeton d'accès simple.
  secret: z.string().trim().min(1, "Le secret est requis"),
});

export const campagneProspectionSchema = z.object({
  nom: z.string().trim().min(1, "Le nom est requis").max(200),
  canal: z.enum(["email", "instagram", "whatsapp"]),
  modeleMessage: z
    .string()
    .trim()
    .min(1, "Le modèle de message est requis")
    .max(5000),
  delaiRelanceJours: z.number().int().min(1).max(90).optional(),
});

export const messageProspectionSchema = z.object({
  campagneId: z.string().uuid(),
  contactId: z.string().uuid().nullable().optional(),
  destinataireNom: z
    .string()
    .trim()
    .min(1, "Le nom du destinataire est requis")
    .max(200),
  destinataireIdentifiant: z
    .string()
    .trim()
    .min(1, "L'identifiant du destinataire est requis")
    .max(320),
});

// Setup Wizard (Onboarding, D1).
export const parametresEntiteSchema = z.object({
  nom: z.string().trim().min(1, "Le nom est requis").max(200),
  formeJuridique: z.string().trim().max(100).nullable().optional(),
  siret: z.string().trim().max(20).nullable().optional(),
  adresseLigne1: z.string().trim().max(200).nullable().optional(),
  adresseLigne2: z.string().trim().max(200).nullable().optional(),
  codePostal: z.string().trim().max(20).nullable().optional(),
  ville: z.string().trim().max(200).nullable().optional(),
  pays: z.string().trim().max(100).optional(),
  tvaIntracommunautaire: z.string().trim().max(30).nullable().optional(),
  telephone: z.string().trim().max(50).nullable().optional(),
  email: z.string().trim().email().nullable().optional().or(z.literal("")),
  siteWeb: z
    .string()
    .trim()
    .url()
    .max(300)
    .nullable()
    .optional()
    .or(z.literal("")),
  deviseReference: z.string().trim().length(3).optional(),
});

export const tauxTvaSchema = z.object({
  libelle: z.string().trim().min(1, "Le libellé est requis").max(100),
  taux: z.number().min(0).max(100),
  parDefaut: z.boolean().optional(),
  actif: z.boolean().optional(),
});

export const parametresFinanciersSchema = z.object({
  profilOrganisation: z.enum(["auto_entrepreneur", "association", "pme"]),
  tauxReserveUrssaf: z.number().min(0).max(1).nullable().optional(),
  tauxReserveTva: z.number().min(0).max(1).nullable().optional(),
});

export const tauxChangeSchema = z.object({
  deviseCode: z.string().trim().length(3, "Code devise ISO (3 lettres)"),
  taux: z.number().positive("Le taux doit être positif"),
  dateEffet: dateSchema,
});

// Reprise de données (Setup Wizard) : une ligne par enregistrement à
// importer, au format déjà utilisé par les écrans de création existants.
// `dryRun: true` ne fait qu'un aperçu (validation seule, aucune écriture).
export const importSoldeContactSchema = z.object({
  nom: z.string().trim().min(1, "Le nom est requis").max(200),
  email: z.string().trim().email().nullable().optional().or(z.literal("")),
  telephone: z.string().trim().max(50).nullable().optional(),
  estAdherent: z.boolean().optional(),
  dateAdhesion: dateSchema.nullable().optional(),
});

export const importSoldeMaterielSchema = z.object({
  nom: z.string().trim().min(1, "Le nom est requis").max(200),
  etat: z.string().trim().max(200).nullable().optional(),
  localisation: z.string().trim().max(200).nullable().optional(),
});

export const importSoldeTresorerieSchema = z.object({
  date: dateSchema,
  montant: z.number(), // Positif (avoir) ou négatif (découvert) au jour J.
  libelle: z.string().trim().max(200).optional(),
});

export const importSoldeOuvertureRequestSchema = z.object({
  type: z.enum(["contacts", "materiel", "tresorerie"]),
  dryRun: z.boolean(),
  lignes: z.array(z.record(z.string(), z.unknown())).max(5000),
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

// --- Comptabilité : Grand Livre Immuable ----------------------------------

// Ligne écriture input
const ligneEcritureSchema = z.object({
  compteId: z.string().uuid(),
  sens: z.enum(["DEBIT", "CREDIT"]),
  montant: z.number().int().positive(), // centimes
  ordre: z.number().int().positive(),
});

// Créer écriture
export const creerEcritureSchema = z.object({
  reference: z.string().min(1).max(100),
  libelle: z.string().min(1).max(500),
  dateEcriture: dateSchema, // AAAA-MM-JJ
  journal: z.enum(["VENTES", "ACHATS", "BANQUE", "OD"]),
  origineType: z.enum(["paiement", "cotisation", "don", "mouvement", "manuel"]),
  origineId: z.string().uuid(),
  lignes: z.array(ligneEcritureSchema).min(2), // au moins 1 débit + 1 crédit
});

// Query params pour liste écritures
export const listEcrituresQuerySchema = z.object({
  dateDebut: dateSchema.optional(),
  dateFin: dateSchema.optional(),
  journal: z.enum(["VENTES", "ACHATS", "BANQUE", "OD"]).optional(),
  origineType: z.enum(["paiement", "cotisation", "don", "mouvement", "manuel"]).optional(),
  origineId: z.string().uuid().optional(),
  validee: z.coerce.boolean().optional(),
  limit: z.coerce.number().int().positive().max(100).default(50),
  offset: z.coerce.number().int().nonnegative().default(0),
});

// --- Création d'écritures prorata (POST /api/comptabilite/ecritures-prorata) ---

// Mode de prorata : granularité des sous-périodes (jour, mois ou année).
const modeProrataSchema = z.enum(["journalier", "mensuel", "annuel"]);

// Corps de la route d'écritures prorata. `mode` et `modeProrata` sont deux
// noms possibles pour la même valeur : au moins un est requis, et s'ils
// sont tous les deux présents ils doivent être identiques.
export const creerEcritureProrataSchema = z
  .object({
    montantTotal: z
      .number()
      .int()
      .positive("montantTotal doit être un entier strictement positif (centimes)"),
    dateDebut: dateSchema,
    dateFin: dateSchema,
    mode: modeProrataSchema.optional(),
    compteDebitId: z.string().uuid("Compte débit requis (uuid)"),
    compteCreditId: z.string().uuid("Compte crédit requis (uuid)"),
    reference: z.string().min(1).max(100),
    libelle: z.string().min(1).max(500),
    journal: z.enum(["VENTES", "ACHATS", "BANQUE", "OD"]),
    origineType: z.enum(["paiement", "cotisation", "don", "mouvement", "manuel"]),
    origineId: z.string().uuid(),
    modeProrata: modeProrataSchema.optional(),
  })
  .refine(
    (donnees) => donnees.mode !== undefined || donnees.modeProrata !== undefined,
    { message: "mode ou modeProrata est requis (journalier | mensuel | annuel)" },
  )
  .refine(
    (donnees) =>
      donnees.mode === undefined ||
      donnees.modeProrata === undefined ||
      donnees.mode === donnees.modeProrata,
    { message: "mode et modeProrata doivent être identiques" },
  );

// --- Lecture de corps JSON bornée (T-063) -------------------------------
// Borne appliquée AVANT parse (P1-C15/ReDoS) : même garde-fou que
// lireCorpsJson (src/lib/limiteur-api-publique.ts, dédié à l'API publique),
// mais formulé sur la `Request` web standard et sans dépendance à
// next/server, pour rester utilisable dans n'importe quelle route (registre
// ou conteneur client) et rester testable en environnement node pur.
// Le format d'erreur { erreur } est choisi par la route à partir de `statut`.
export const TAILLE_CORPS_JSON_MAX = 64 * 1024;

export type LectureCorpsJson =
  | { ok: true; corps: unknown }
  | { ok: false; statut: 400 | 413; erreur: string };

// Concaténation des morceaux lus (le tableau est déjà de la bonne taille).
function concatener(morceaux: Uint8Array[], total: number): Uint8Array {
  const resultat = new Uint8Array(total);
  let offset = 0;
  for (const morceau of morceaux) {
    resultat.set(morceau, offset);
    offset += morceau.byteLength;
  }
  return resultat;
}

// Lit le corps par tronçons en s'arrêtant dès le dépassement de la borne
// (annulation du flux). Retourne null si la borne est dépassée (soit via
// content-length annoncé, soit pendant la lecture d'un corps chunked).
async function lireTexteBorne(
  request: Request,
  maxOctets: number,
): Promise<string | null> {
  const annonce = request.headers.get("content-length");
  if (annonce !== null) {
    const annoncee = Number.parseInt(annonce, 10);
    if (!Number.isNaN(annoncee) && annoncee > maxOctets) return null;
  }
  const corps = request.body;
  if (!corps) return "";
  const lecteur = corps.getReader();
  const morceaux: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await lecteur.read();
    if (done) break;
    if (!value) continue;
    total += value.byteLength;
    if (total > maxOctets) {
      try {
        await lecteur.cancel();
      } catch {
        // Flux déjà clos : rien à annuler.
      }
      return null;
    }
    morceaux.push(value);
  }
  return new TextDecoder().decode(concatener(morceaux, total));
}

/** Lecture d'un corps JSON avec taille bornée AVANT parse, sans jamais
 *  propager d'exception :
 *  - `content-length` annoncé > borne → 413 sans lire le corps ;
 *  - corps chunked lu par tronçons, interrompu dès le dépassement → 413 ;
 *  - corps absent ou JSON invalide (y compris flux en erreur) → 400. */
export async function lireCorps(
  request: Request,
): Promise<LectureCorpsJson> {
  let texte: string | null;
  try {
    texte = await lireTexteBorne(request, TAILLE_CORPS_JSON_MAX);
  } catch {
    // Flux interrompu ou illisible : traité comme un corps inexploitable,
    // jamais propagé à la route.
    return { ok: false, statut: 400, erreur: "Corps JSON invalide" };
  }
  if (texte === null) {
    return { ok: false, statut: 413, erreur: "Corps trop volumineux" };
  }
  try {
    return { ok: true, corps: JSON.parse(texte) };
  } catch {
    // JSON.parse lève sur une chaîne vide (corps absent) comme sur tout
    // contenu non JSON : un seul et même 400.
    return { ok: false, statut: 400, erreur: "Corps JSON invalide" };
  }
}


// --- Codes promo billetterie (v1.2) -------------------------------------
const typeCodePromoSchema = z.enum(["pourcentage", "montant"]);

export const creerCodePromoSchema = z
  .object({
    code: z.string().trim().min(1).max(64),
    type: typeCodePromoSchema,
    valeur: z.number().int().positive(),
    evenementId: z.string().uuid().nullable().optional(),
    dateExpiration: z.string().datetime({ offset: true }).nullable().optional(),
    maxUtilisations: z.number().int().positive().nullable().optional(),
    actif: z.boolean().optional(),
  })
  .superRefine((d, ctx) => {
    if (d.type === "pourcentage" && (d.valeur < 1 || d.valeur > 100)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Le pourcentage doit etre entre 1 et 100",
        path: ["valeur"],
      });
    }
    if (d.type === "montant" && d.valeur < 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Le montant doit etre un entier positif (centimes)",
        path: ["valeur"],
      });
    }
  });

export const modifierCodePromoSchema = z
  .object({
    code: z.string().trim().min(1).max(64).optional(),
    type: typeCodePromoSchema.optional(),
    valeur: z.number().int().positive().optional(),
    evenementId: z.string().uuid().nullable().optional(),
    dateExpiration: z.string().datetime({ offset: true }).nullable().optional(),
    maxUtilisations: z.number().int().positive().nullable().optional(),
    actif: z.boolean().optional(),
  })
  .superRefine((d, ctx) => {
    if (d.type === "pourcentage" && d.valeur !== undefined && (d.valeur < 1 || d.valeur > 100)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Le pourcentage doit etre entre 1 et 100",
        path: ["valeur"],
      });
    }
    if (d.type === "montant" && d.valeur !== undefined && d.valeur < 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Le montant doit etre un entier positif (centimes)",
        path: ["valeur"],
      });
    }
  });
