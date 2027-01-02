import {
  type AnyPgColumn,
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

export const roleEnum = pgEnum("role", [
  "administrateur",
  "gestionnaire",
  "mc",
  "artiste",
  // Lecture seule : tableau de bord (KPI événements, trésorerie, membres)
  // et statistiques de questionnaires. Jamais d'écriture sur les tables
  // métier (voir MATRICE dans autorisation.ts).
  "pilotage",
  // "editeur" : réservé à l'équipe MIDAS (l'éditeur du logiciel), jamais
  // assignable depuis l'écran Utilisateurs (voir utilisateurSchema) : un
  // compte de ce rôle se crée uniquement hors application, via
  // `npm run db:creer-editeur` (creer-editeur.ts), pour qu'un administrateur
  // client ne puisse pas se l'auto-attribuer.
  "editeur",
]);

export const questionnaireStatutEnum = pgEnum("questionnaire_statut", [
  "brouillon",
  "publie",
  "archive",
]);

export const typeQuestionEnum = pgEnum("type_question", [
  "texte_court",
  "texte_long",
  "choix_unique",
  "choix_multiple",
  "echelle",
  "date",
  "email",
]);

// --- Grand Livre Immuable (partie double) ---
export const typeCompteEnum = pgEnum("type_compte", [
  "ACTIF",
  "PASSIF",
  "PRODUIT",
  "CHARGE",
]);

export const sensNormalEnum = pgEnum("sens_normal", [
  "DEBIT",
  "CREDIT",
]);

export const sensEcritureEnum = pgEnum("sens_ecriture", [
  "DEBIT",
  "CREDIT",
]);

export const utilisateurs = pgTable("utilisateurs", {
  id: uuid("id").primaryKey().defaultRandom(),
  nom: text("nom").notNull(),
  email: text("email").notNull().unique(),
  motDePasseHash: text("mot_de_passe_hash").notNull(),
  role: roleEnum("role").notNull(),
  actif: boolean("actif").notNull().default(true),
  // Renseigné uniquement pour role = "artiste" : relie le compte de
  // connexion à sa fiche Artistes, pour l'accès en libre-service à ses
  // propres dates et paiements (rien d'autre).
  artisteId: uuid("artiste_id").references((): AnyPgColumn => artistes.id),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const lieux = pgTable("lieux", {
  id: uuid("id").primaryKey().defaultRandom(),
  nom: text("nom").notNull(),
  adresse: text("adresse"),
  ville: text("ville"),
  capacite: integer("capacite"),
  contact: text("contact"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  version: integer("version").notNull().default(1),
});

export const artistes = pgTable("artistes", {
  id: uuid("id").primaryKey().defaultRandom(),
  nom: text("nom").notNull(),
  email: text("email"),
  telephone: text("telephone"),
  statutSocial: text("statut_social"),
  justificatifStatut: text("justificatif_statut"),
  // Sécurité granulaire (RLS) : gestionnaire assigné à ce portefeuille. NULL
  // = pas encore repris, visible par tout gestionnaire ; renseigné = visible
  // seulement par ce gestionnaire (et les rôles à vue globale, voir
  // src/lib/rls.ts). N'affecte pas administrateur/pilotage/editeur, qui
  // gardent une vue d'ensemble.
  responsableId: uuid("responsable_id").references(
    (): AnyPgColumn => utilisateurs.id,
  ),
  // Langue préférée pour les PDF qui lui sont adressés (contrats,
  // attestations) et les e-mails. NULL = français (comportement actuel,
  // inchangé). Valeurs possibles : celles de VITRINE_LANGUES_CIBLES/
  // INTERFACE_LANGUES_CIBLES (ex. "EN", "DE").
  langue: text("langue"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  version: integer("version").notNull().default(1),
});

export const contacts = pgTable("contacts", {
  id: uuid("id").primaryKey().defaultRandom(),
  nom: text("nom").notNull(),
  email: text("email"),
  telephone: text("telephone"),
  // Champs "tiers" (facturation), pré-remplissables depuis
  // recherche-entreprises.api.gouv.fr (voir src/lib/recherche-entreprises.ts) :
  // jamais requis, un contact simple (particulier, adhérent) n'a ni SIRET ni
  // TVA. tvaIntracommunautaire est calculée depuis le SIREN (clé informatique),
  // jamais retournée telle quelle par l'API gouvernementale.
  siret: text("siret"),
  adresse: text("adresse"),
  tvaIntracommunautaire: text("tva_intracommunautaire"),
  // RGPD-2 : décoché par défaut, la CNIL interdit la case pré-cochée pour
  // recueillir un consentement (prospection par e-mail).
  accepteEmails: boolean("accepte_emails").notNull().default(false),
  dateConsentement: timestamp("date_consentement"),
  // Sécurité granulaire (RLS), voir artistes.responsableId ci-dessus.
  responsableId: uuid("responsable_id").references(
    (): AnyPgColumn => utilisateurs.id,
  ),
  // Langue préférée (factures, attestations, e-mails) ; NULL = français.
  langue: text("langue"),
  // Reprise de données (Setup Wizard) : identifie le lot d'import initial
  // dont cette ligne est issue, pour traçabilité. NULL = saisie normale.
  origineImportId: uuid("origine_import_id"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  version: integer("version").notNull().default(1),
});

export const evenements = pgTable("evenements", {
  id: uuid("id").primaryKey().defaultRandom(),
  nom: text("nom").notNull(),
  date: date("date").notNull(),
  lieuId: uuid("lieu_id").references(() => lieux.id),
  statut: text("statut").notNull().default("prevu"),
  archive: boolean("archive").notNull().default(false),
  // Sécurité granulaire (RLS), voir artistes.responsableId ci-dessus.
  responsableId: uuid("responsable_id").references(
    (): AnyPgColumn => utilisateurs.id,
  ),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  // Communication lancée : case manuelle existante (reprise de l'ancien
  // classeur Sheets). communicationForcee, posée par un gestionnaire (date
  // annulée, rodage privé...), fige la valeur ci-dessus : l'indicateur de
  // diffusion n'y touche alors plus et affiche "N/A" à la place d'un état.
  // Sans forçage, communicationLancee passe automatiquement à true quand
  // l'indicateur de diffusion devient "complete" (voir src/lib/diffusion.ts).
  communicationLancee: boolean("communication_lancee").notNull().default(false),
  communicationForcee: boolean("communication_forcee").notNull().default(false),
  // Jauge de réservation de l'événement (anti-surréservation billetterie,
  // T-041/T-025) : NULL = aucun plafond. Lue en SQL brut dans
  // src/lib/billetterie-anti-surreservation.ts (SELECT capacite … FOR UPDATE).
  capacite: integer("capacite"),
  version: integer("version").notNull().default(1),
});

// Plateformes de diffusion paramétrables (D1) : un administrateur peut en
// ajouter, en retirer ou changer son caractère obligatoire sans toucher au
// code. "obligatoire" ici ne fixe que la valeur par défaut donnée à une
// nouvelle ligne de diffusion (diffusionPlateformeObligatoire ci-dessous) :
// changer ce réglage plus tard ne modifie jamais les lignes déjà créées, pour
// ne pas réécrire l'historique des événements passés.
export const diffusionPlateformes = pgTable("diffusion_plateformes", {
  id: uuid("id").primaryKey().defaultRandom(),
  nom: text("nom").notNull().unique(),
  obligatoire: boolean("obligatoire").notNull().default(true),
  ordre: integer("ordre").notNull().default(0),
  actif: boolean("actif").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const diffusionStatutEnum = pgEnum("diffusion_statut", [
  "a_faire",
  "fait",
]);

// Une ligne par (Événement × Plateforme active au moment de la création de
// l'événement) (D2). "obligatoire" est une copie figée de
// diffusionPlateformes.obligatoire à cette date-là : compter les plateformes
// obligatoires d'un événement passé ne doit pas bouger si on change ce
// réglage plus tard.
export const diffusion = pgTable(
  "diffusion",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    evenementId: uuid("evenement_id")
      .notNull()
      .references(() => evenements.id),
    plateformeId: uuid("plateforme_id")
      .notNull()
      .references(() => diffusionPlateformes.id),
    obligatoire: boolean("obligatoire").notNull().default(true),
    statut: diffusionStatutEnum("statut").notNull().default("a_faire"),
    url: text("url"),
    dateFaite: date("date_faite"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [unique().on(table.evenementId, table.plateformeId)],
);

export const evenementsArtistes = pgTable("evenements_artistes", {
  id: uuid("id").primaryKey().defaultRandom(),
  evenementId: uuid("evenement_id")
    .notNull()
    .references(() => evenements.id),
  artisteId: uuid("artiste_id")
    .notNull()
    .references(() => artistes.id),
});

// Grille tarifaire billetterie (v1.2, GAP-1 #1) : tarifs nommés par événement.
// Le prix est stocké en centimes entiers (numeric) pour éviter les flottants ;
// la résolution côté serveur impose le prix du tarif (correctif prix libre).
export const tarifsBillets = pgTable(
  "tarifs_billets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    evenementId: uuid("evenement_id")
      .notNull()
      .references(() => evenements.id, { onDelete: "cascade" }),
    libelle: text("libelle").notNull(),
    // Prix unitaire en centimes (entier >= 1), jamais de flottant.
    prix: numeric("prix").notNull(),
    // Quota de places pour ce tarif ; NULL = illimité.
    quota: integer("quota"),
    actif: boolean("actif").notNull().default(true),
    ordre: integer("ordre").notNull().default(0),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [index("tarifs_billets_evenement_actif_idx").on(table.evenementId, table.actif)],
);

export const billets = pgTable("billets", {
  id: uuid("id").primaryKey().defaultRandom(),
  evenementId: uuid("evenement_id")
    .notNull()
    .references(() => evenements.id),
  contactId: uuid("contact_id").references(() => contacts.id),
  // Tarif appliqué (nullable : billets legacy / sans grille tarifaire).
  tarifId: uuid("tarif_id").references(() => tarifsBillets.id, { onDelete: "set null" }),
  prix: numeric("prix").notNull(),
  dateAchat: timestamp("date_achat").notNull().defaultNow(),
  source: text("source"),
  // Controle d'entree par scan QR (acces mobile, voir /billets/scan) :
  // renseignes au premier scan reussi, jamais ecrases ensuite (un billet ne
  // se scanne qu'une fois).
  scanneLe: timestamp("scanne_le"),
  scannePar: uuid("scanne_par").references(() => utilisateurs.id),
  version: integer("version").notNull().default(1),
  statut: text("statut").notNull().default("confirme"),
  rangListeAttente: integer("rang_liste_attente"),
  // Références Stripe (nullable) : nécessaires pour le remboursement (T2-c).
  // Renseignées quand le billet est issu d'un checkout Stripe public.
  stripeSessionId: text("stripe_session_id"),
  stripePaymentIntentId: text("stripe_payment_intent_id"),
});

// Multi-devises (D3) : une devise ISO (EUR par défaut) et une table de
// taux de change historisée. Un taux n'est jamais modifié après coup :
// toute correction crée une nouvelle ligne (dateEffet plus récente) pour
// ne jamais faire bouger rétroactivement un montant déjà enregistré.
export const devises = pgTable("devises", {
  code: text("code").primaryKey(), // ISO 4217, ex. "EUR", "USD", "CHF".
  libelle: text("libelle").notNull(),
  symbole: text("symbole").notNull(),
  active: boolean("active").notNull().default(true),
});

export const tauxChange = pgTable("taux_change", {
  id: uuid("id").primaryKey().defaultRandom(),
  deviseCode: text("devise_code")
    .notNull()
    .references(() => devises.code),
  // Taux pour convertir 1 unité de deviseCode vers la devise de
  // référence de l'entité (EUR par défaut, cf. parametresEntite).
  taux: numeric("taux").notNull(),
  dateEffet: date("date_effet").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const paiements = pgTable("paiements", {
  id: uuid("id").primaryKey().defaultRandom(),
  evenementId: uuid("evenement_id").references(() => evenements.id),
  artisteId: uuid("artiste_id").references(() => artistes.id),
  role: text("role"),
  montantSaisi: numeric("montant_saisi"),
  montantCalcule: numeric("montant_calcule"),
  factureRecue: boolean("facture_recue").notNull().default(false),
  referenceFacture: text("reference_facture"),
  dateVersement: date("date_versement"),
  devise: text("devise").notNull().default("EUR"),
  tauxChangeId: uuid("taux_change_id").references(() => tauxChange.id),
  tauxApplique: numeric("taux_applique"),
  version: integer("version").notNull().default(1),
});

// Champs ajoutés pour l'export FEC (Fichier des Écritures Comptables,
// arrêté du 29 décembre 2013 modifié) : un mouvement de trésorerie reste
// une écriture à parti simple côté saisie (un seul montant, un sens), mais
// le FEC exige une écriture équilibrée (débit = crédit) sur un plan de
// comptes réel. L'export (src/lib/export-fec.ts) construit donc deux
// lignes par mouvement : une sur le compte métier (compte_num/compte_lib,
// renseigné au cas par cas, ex. 606100 Achats) et une en contrepartie sur
// le compte de trésorerie (compte_tresorerie_num/lib, ex. 512000 Banque).
// Tout mouvement sans compte_num renseigné est signalé comme lacune par
// l'aperçu d'export plutôt que d'être exporté avec un compte inventé.
export const mouvements = pgTable("mouvements", {
  id: uuid("id").primaryKey().defaultRandom(),
  date: date("date").notNull(),
  poste: text("poste").notNull(),
  sens: text("sens").notNull(),
  montant: numeric("montant").notNull(),
  justificatif: text("justificatif"),
  rapproche: boolean("rapproche").notNull().default(false),
  compteNum: text("compte_num"),
  compteLib: text("compte_lib"),
  compteTresorerieNum: text("compte_tresorerie_num")
    .notNull()
    .default("512000"),
  compteTresorerieLib: text("compte_tresorerie_lib")
    .notNull()
    .default("Banque"),
  journalCode: text("journal_code").notNull().default("BQ"),
  journalLib: text("journal_lib").notNull().default("Banque"),
  pieceDate: date("piece_date"),
  ecritureLib: text("ecriture_lib"),
  // Multi-devises (D3) : devise de saisie et taux appliqué à la date de
  // la transaction, figé une fois pour toutes (ne doit jamais être
  // recalculé rétroactivement si taux_change change ensuite). NULL/"EUR"
  // = comportement actuel inchangé (montant déjà en EUR).
  devise: text("devise").notNull().default("EUR"),
  tauxChangeId: uuid("taux_change_id").references(() => tauxChange.id),
  tauxApplique: numeric("taux_applique"),
  // Reprise de données (Setup Wizard) : NULL = saisie normale.
  origineImportId: uuid("origine_import_id"),
  version: integer("version").notNull().default(1),
});

export const echeances = pgTable("echeances", {
  id: uuid("id").primaryKey().defaultRandom(),
  libelle: text("libelle").notNull(),
  dateEcheance: date("date_echeance").notNull(),
  montant: numeric("montant"),
  alerte: boolean("alerte").notNull().default(false),
  sens: text("sens").notNull().default("sortie"),
  recurrence: text("recurrence"),
  actif: boolean("actif").notNull().default(true),
  rangAlerte: integer("rang_alerte"),
  version: integer("version").notNull().default(1),
});

export const financements = pgTable("financements", {
  id: uuid("id").primaryKey().defaultRandom(),
  organisme: text("organisme").notNull(),
  montantDemande: numeric("montant_demande"),
  montantObtenu: numeric("montant_obtenu"),
  statut: text("statut").notNull().default("demande"),
  alerte: boolean("alerte").notNull().default(false),
  rangAlerte: integer("rang_alerte"),
  version: integer("version").notNull().default(1),
});

export const adherents = pgTable("adherents", {
  id: uuid("id").primaryKey().defaultRandom(),
  contactId: uuid("contact_id").references(() => contacts.id),
  dateAdhesion: date("date_adhesion").notNull(),
  alerte: boolean("alerte").notNull().default(false),
  rangAlerte: integer("rang_alerte"),
  version: integer("version").notNull().default(1),
});

export const cotisations = pgTable("cotisations", {
  id: uuid("id").primaryKey().defaultRandom(),
  adherentId: uuid("adherent_id")
    .notNull()
    .references(() => adherents.id),
  annee: integer("annee").notNull(),
  montant: numeric("montant").notNull(),
  datePaiement: date("date_paiement"),
  version: integer("version").notNull().default(1),
});

// Dons reçus par l'association, hors cotisations (table absente jusqu'ici
// du domaine métier). donateurId nullable : un don peut être anonyme.
export const dons = pgTable("dons", {
  id: uuid("id").primaryKey().defaultRandom(),
  donateurId: uuid("donateur_id").references(() => contacts.id),
  montant: numeric("montant").notNull(),
  dateDon: date("date_don"),
  commentaire: text("commentaire"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Rapprochement bancaire : import manuel de relevés CSV/OFX (pas
// d'agrégation DSP2 à ce stade, décision prise en thread, voir
// src/lib/releve-bancaire-import.ts). Chaque ligne importée est ensuite
// rapprochée à la main (une proposition automatique par montant exact est
// affichée, jamais appliquée sans confirmation, voir
// src/lib/rapprochement-bancaire.ts).
export const statutRapprochementEnum = pgEnum("statut_rapprochement", [
  "a_rapprocher",
  "rapproche",
  "ignoree",
]);

export const relevesBancairesImports = pgTable("releves_bancaires_imports", {
  id: uuid("id").primaryKey().defaultRandom(),
  nomFichier: text("nom_fichier").notNull(),
  format: text("format").notNull(),
  nombreLignes: integer("nombre_lignes").notNull().default(0),
  importeParId: uuid("importe_par_id").references(() => utilisateurs.id),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const relevesBancairesLignes = pgTable("releves_bancaires_lignes", {
  id: uuid("id").primaryKey().defaultRandom(),
  importId: uuid("import_id")
    .notNull()
    .references(() => relevesBancairesImports.id),
  dateOperation: date("date_operation").notNull(),
  libelle: text("libelle").notNull(),
  montant: numeric("montant").notNull(),
  statutRapprochement: statutRapprochementEnum("statut_rapprochement")
    .notNull()
    .default("a_rapprocher"),
  cotisationId: uuid("cotisation_id").references(() => cotisations.id),
  donId: uuid("don_id").references(() => dons.id),
  // Le module factures émises (PR #22, non fusionné à l'écriture de ce
  // code) n'existe pas encore : référence libre en attendant, comme
  // paiements.referenceFacture. À convertir en vraie clé étrangère une
  // fois ce module fusionné (migration additive séparée).
  referenceFacture: text("reference_facture"),
  rapprocheParId: uuid("rapproche_par_id").references(() => utilisateurs.id),
  rapprocheLe: timestamp("rapproche_le"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const budget = pgTable("budget", {
  id: uuid("id").primaryKey().defaultRandom(),
  annee: integer("annee").notNull(),
  poste: text("poste").notNull(),
  sens: text("sens").notNull(),
  montantPrevu: numeric("montant_prevu").notNull(),
  alerte: boolean("alerte").notNull().default(false),
  rangAlerte: integer("rang_alerte"),
  version: integer("version").notNull().default(1),
});

export const materiel = pgTable("materiel", {
  id: uuid("id").primaryKey().defaultRandom(),
  nom: text("nom").notNull(),
  etat: text("etat"),
  localisation: text("localisation"),
  alerte: boolean("alerte").notNull().default(false),
  rangAlerte: integer("rang_alerte"),
  // Reprise de données (Setup Wizard) : NULL = saisie normale.
  origineImportId: uuid("origine_import_id"),
  version: integer("version").notNull().default(1),
});

export const echanges = pgTable("echanges", {
  id: uuid("id").primaryKey().defaultRandom(),
  contactId: uuid("contact_id").references(() => contacts.id),
  date: timestamp("date").notNull().defaultNow(),
  canal: text("canal"),
  resume: text("resume"),
  version: integer("version").notNull().default(1),
});

export const consentements = pgTable("consentements", {
  id: uuid("id").primaryKey().defaultRandom(),
  contactId: uuid("contact_id")
    .notNull()
    .references(() => contacts.id),
  type: text("type").notNull(),
  accorde: boolean("accorde").notNull(),
  date: timestamp("date").notNull().defaultNow(),
  version: integer("version").notNull().default(1),
});

// Pages publiques (vitrine) : annonces simples visibles sans connexion sur
// le sous-domaine du client, pour donner aux visiteurs extérieurs une
// raison de revenir. Contenu en texte enrichi minimal (pas de HTML brut,
// cf. src/lib/texte-riche.ts), jamais de HTML stocké tel quel.
export const pagesPubliques = pgTable("pages_publiques", {
  id: uuid("id").primaryKey().defaultRandom(),
  titre: text("titre").notNull(),
  date: date("date"),
  contenu: text("contenu").notNull(),
  // Une URL de photo par ligne ; nombre autorisé piloté par le palier
  // (PAGES_PUBLIQUES_MAX_PHOTOS), 1 incluse même au palier gratuit.
  photoUrls: text("photo_urls"),
  publie: boolean("publie").notNull().default(true),
  // Expiration (palier gratuit uniquement, cf. PAGES_PUBLIQUES_EXPIRATION_JOURS) :
  // une page expirée reste en base mais n'est plus visible sur la vitrine
  // tant qu'elle n'a pas été renouvelée. NULL = jamais d'expiration
  // (Essentiel/Pro/Custom, déjà payants).
  expireLe: date("expire_le"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Portfolio/vitrine (option payante, cf. VITRINE_PORTFOLIO_ACTIVE) : une
// seule ligne par client, informations générales affichées sur
// /vitrine/informations (adresse, contact, horaires...).
export const vitrineInformations = pgTable("vitrine_informations", {
  id: uuid("id").primaryKey().defaultRandom(),
  texte: text("texte").notNull().default(""),
  adresse: text("adresse"),
  email: text("email"),
  telephone: text("telephone"),
  horaires: text("horaires"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Traductions calculées automatiquement (fournisseur de traduction,
// cf. src/lib/traduction.ts), recalculées chaque nuit par
// src/scripts/traduire-vitrine.ts — jamais au moment de la requête d'un
// visiteur. Langues cibles : VITRINE_LANGUES_CIBLES (ex. "en,de").
// L'adresse, l'e-mail et le téléphone ne sont jamais traduits (données,
// pas du texte).
export const pagesPubliquesTraductions = pgTable(
  "pages_publiques_traductions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    pagePubliqueId: uuid("page_publique_id")
      .notNull()
      .references(() => pagesPubliques.id, { onDelete: "cascade" }),
    langue: text("langue").notNull(),
    titre: text("titre").notNull(),
    contenu: text("contenu").notNull(),
    traduitLe: timestamp("traduit_le").notNull().defaultNow(),
  },
  (table) => [unique().on(table.pagePubliqueId, table.langue)],
);

export const vitrineInformationsTraductions = pgTable(
  "vitrine_informations_traductions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    vitrineInformationsId: uuid("vitrine_informations_id")
      .notNull()
      .references(() => vitrineInformations.id, { onDelete: "cascade" }),
    langue: text("langue").notNull(),
    texte: text("texte").notNull(),
    horaires: text("horaires"),
    traduitLe: timestamp("traduit_le").notNull().defaultNow(),
  },
  (table) => [unique().on(table.vitrineInformationsId, table.langue)],
);

// Éditeur de questionnaires (type Google Forms), cf. Demande de MAJ.
// accesPublic : réponse possible sans connexion (visiteur externe, ex.
// satisfaction après événement) quand le questionnaire est aussi "publie".
// modele : identifiant du modèle prédéfini utilisé à la création
// (ex. "satisfaction_evenement"), sans effet sur le comportement ensuite —
// juste pour affichage/filtrage.
export const questionnaires = pgTable("questionnaires", {
  id: uuid("id").primaryKey().defaultRandom(),
  titre: text("titre").notNull(),
  description: text("description"),
  statut: questionnaireStatutEnum("statut").notNull().default("brouillon"),
  accesPublic: boolean("acces_public").notNull().default(false),
  modele: text("modele"),
  createdBy: uuid("created_by").references(() => utilisateurs.id),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const questionsQuestionnaire = pgTable("questions_questionnaire", {
  id: uuid("id").primaryKey().defaultRandom(),
  questionnaireId: uuid("questionnaire_id")
    .notNull()
    .references(() => questionnaires.id, { onDelete: "cascade" }),
  ordre: integer("ordre").notNull().default(0),
  type: typeQuestionEnum("type").notNull(),
  libelle: text("libelle").notNull(),
  obligatoire: boolean("obligatoire").notNull().default(false),
  // Une option par ligne, pour choix_unique/choix_multiple/echelle
  // (échelle : bornes, ex. "1\n5").
  options: text("options"),
});

// Une ligne par soumission (le répondant peut être anonyme : pas de FK
// obligatoire vers un contact ou un compte).
export const reponsesQuestionnaire = pgTable("reponses_questionnaire", {
  id: uuid("id").primaryKey().defaultRandom(),
  questionnaireId: uuid("questionnaire_id")
    .notNull()
    .references(() => questionnaires.id, { onDelete: "cascade" }),
  repondantNom: text("repondant_nom"),
  repondantEmail: text("repondant_email"),
  soumisLe: timestamp("soumis_le").notNull().defaultNow(),
});

export const reponsesValeurs = pgTable("reponses_valeurs", {
  id: uuid("id").primaryKey().defaultRandom(),
  reponseId: uuid("reponse_id")
    .notNull()
    .references(() => reponsesQuestionnaire.id, { onDelete: "cascade" }),
  questionId: uuid("question_id")
    .notNull()
    .references(() => questionsQuestionnaire.id, { onDelete: "cascade" }),
  // Choix multiple : plusieurs valeurs jointes par "\n".
  valeur: text("valeur").notNull(),
});

export const typeDocumentEnum = pgEnum("type_document", [
  "facture",
  "attestation",
  "contrat",
  "convention",
  "devis",
  "releve_bancaire",
  "correspondance",
  "justificatif",
  "autre",
]);

// Statut de signature électronique : "non_concerne" pour tout document qui
// ne passe pas par un flux de signature (ex. facture reçue, justificatif
// scanné). Les trois autres valeurs sont consommées par le chantier
// signature électronique, qui met à jour cette même ligne plutôt que de
// créer sa propre table.
export const statutSignatureEnum = pgEnum("statut_signature", [
  "non_concerne",
  "brouillon",
  "envoye_signature",
  "signe",
]);

export const documents = pgTable("documents", {
  id: uuid("id").primaryKey().defaultRandom(),
  nom: text("nom").notNull(),
  // Nom du fichier tel qu'envoyé par le client, pour affichage uniquement :
  // jamais utilisé pour construire un chemin sur le disque (cf. route
  // d'upload, nom de fichier toujours généré côté serveur).
  nomOriginal: text("nom_original").notNull(),
  typeDocument: typeDocumentEnum("type_document").notNull(),
  evenementId: uuid("evenement_id").references(() => evenements.id),
  artisteId: uuid("artiste_id").references(() => artistes.id),
  dateDocument: date("date_document"),
  description: text("description"),
  // Chemin sur le volume de stockage dédié (hors public/, jamais servi
  // statiquement) : seule la route GET /api/documents/[id]/fichier y
  // accède, après vérification du rôle et, pour un artiste, du lien avec
  // sa propre fiche.
  cheminFichier: text("chemin_fichier").notNull(),
  typeMime: text("type_mime").notNull(),
  tailleOctets: integer("taille_octets").notNull(),
  statutSignature: statutSignatureEnum("statut_signature")
    .notNull()
    .default("non_concerne"),
  signaturePrestataireId: text("signature_prestataire_id"),
  signatureFichierUrl: text("signature_fichier_url"),
  creeParId: uuid("cree_par_id").references(() => utilisateurs.id),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  misAJourLe: timestamp("mis_a_jour_le").notNull().defaultNow(),
  // Retrait logique : une facture ou un contrat ne se supprime jamais
  // physiquement, cohérent avec la philosophie de traçabilité du reste de
  // l'application (Sheets historique).
  retireLe: timestamp("retire_le"),
  retireParId: uuid("retire_par_id").references(() => utilisateurs.id),
});

// Suivi d'erreurs applicatif, local à ce conteneur client (un conteneur par
// client : inutile de rattacher un clientId, le client concerné est celui
// de ce déploiement). Capture aussi bien les erreurs serveur (hook global
// src/instrumentation.ts) que client (src/components/suivi-erreurs-client.tsx),
// avec le contexte utile au diagnostic (route, utilisateur, pile d'appel).
// Lecture réservée au rôle "editeur" (équipe MIDAS) : voir MATRICE dans
// src/lib/autorisation.ts. L'écriture reste ouverte à tous les rôles
// authentifiés, pour que toute erreur, y compris côté client, soit bien
// capturée.
export const typeErreurEnum = pgEnum("type_erreur", ["serveur", "client"]);

export const erreursApplication = pgTable("erreurs_application", {
  id: uuid("id").primaryKey().defaultRandom(),
  type: typeErreurEnum("type").notNull(),
  message: text("message").notNull(),
  pile: text("pile"),
  route: text("route"),
  methode: text("methode"),
  // NULL si l'erreur survient hors session (page publique, requête non
  // authentifiée) : jamais pris depuis le corps de la requête (voir la
  // route /api/erreurs), toujours déduit de la session serveur.
  utilisateurId: uuid("utilisateur_id").references(() => utilisateurs.id),
  horodatage: timestamp("horodatage").notNull().defaultNow(),
});

// Demandes de mise à jour ou d'amélioration : même logique d'ouverture que
// erreursApplication ci-dessus (écriture ouverte à tout rôle authentifié
// ET à toute clé API publique valide, qu'elle qu'en soit le scope — voir
// POST /api/public/demandes-amelioration — lecture et traitement réservés
// au rôle "editeur"). origine identifie l'appelant pour le tri : "interne"
// (utilisateurId renseigné) ou "api:<id clé>" (utilisateurId NULL, la clé
// API n'est pas liée à un compte utilisateurs de ce conteneur).
export const statutDemandeAmeliorationEnum = pgEnum(
  "statut_demande_amelioration",
  ["nouvelle", "en_cours", "traitee", "refusee"],
);

export const demandesAmelioration = pgTable("demandes_amelioration", {
  id: uuid("id").primaryKey().defaultRandom(),
  titre: text("titre").notNull(),
  description: text("description"),
  origine: text("origine").notNull(),
  statut: statutDemandeAmeliorationEnum("statut").notNull().default("nouvelle"),
  utilisateurId: uuid("utilisateur_id").references(() => utilisateurs.id),
  // Page depuis laquelle le retour a été envoyé (bouton de feedback
  // discret dans l'interface, voir src/components/bouton-feedback.tsx) :
  // NULL pour une demande créée par un autre canal (clé API publique,
  // saisie directe). Donne à l'équipe le contexte de l'écran concerné
  // sans avoir à le redemander à l'utilisateur.
  page: text("page"),
  horodatage: timestamp("horodatage").notNull().defaultNow(),
});

// Notifications WhatsApp pour l'équipe (D-WA1 à D-WA5, décidé le
// 26/12/2026) : l'ERP écrit dans un ou plusieurs groupes WhatsApp dédiés
// (un par équipe si besoin), jamais de message individuel par défaut.
// groupeId reste nul tant que le groupe n'a pas été créé côté Meta
// (compte Business à vérifier, D-WA5 : "à déterminer plus tard") ; un
// groupe sans groupeId est affiché comme "en attente de création" et
// n'envoie rien. Pas de suppression physique, cohérent avec le reste de
// l'application : un groupe désactivé reste visible, actif = false.
export const whatsappGroupes = pgTable("whatsapp_groupes", {
  id: uuid("id").primaryKey().defaultRandom(),
  nom: text("nom").notNull(),
  groupeId: text("groupe_id"),
  actif: boolean("actif").notNull().default(true),
  // Déclencheurs souscrits par ce groupe (D-WA3, bundle "Essentiel") :
  // un paiement enregistré sans facture reçue, ou un nouveau ticket
  // support ouvert par l'équipe. Additif : un futur déclencheur s'ajoute
  // en colonne plutôt qu'en remplaçant ce schéma.
  notifiePaiementSansFacture: boolean("notifie_paiement_sans_facture")
    .notNull()
    .default(true),
  notifieTicketSupportOuvert: boolean("notifie_ticket_support_ouvert")
    .notNull()
    .default(true),
  // D5 (thread "Connecter mail/Insta/WhatsApp pour prospection",
  // 27/12/2026) : prévient qu'une relance de prospection automatique a été
  // bloquée (plateforme qui interdit de re-écrire tant que le contact n'a
  // pas répondu), pour une décision manuelle en zone de pilotage.
  notifieRelanceProspectionBloquee: boolean(
    "notifie_relance_prospection_bloquee",
  )
    .notNull()
    .default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// --- Prospection multicanal (mail, Instagram, WhatsApp) -------------------
// Cadrage : thread "Connecter mail/Insta/WhatsApp pour prospection",
// 27/12/2026 (D1 à D5). Permet d'envoyer une campagne de prospection
// (recherche de salle, d'artiste...) depuis les comptes personnels de
// l'utilisateur plutôt que depuis Brevo (réservé aux e-mails
// transactionnels) ou le numéro WhatsApp Business de notification
// d'équipe (whatsappGroupes ci-dessus, qui reste inchangé).
//
// Contraintes vérifiées sur developers.google.com et
// developers.facebook.com le 27/12/2026, décisives pour ce modèle :
// - E-mail (Gmail/Outlook/IMAP, D1) : la relance automatique est possible
//   tant que le jeton/compte reste valide, pas de fenêtre de temps imposée
//   par la plateforme.
// - Instagram (D2) : l'API officielle interdit d'écrire le premier
//   message à quelqu'un qui n'a jamais écrit, et impose une fenêtre de
//   24h (ou 7 jours) après une réponse pour continuer à écrire. Premier
//   message toujours manuel (hors de cet ERP) ; seul le suivi des
//   réponses est automatisé ici.
// - WhatsApp (D3) : premier contact via un modèle de message pré-approuvé
//   par Meta uniquement, fenêtre de 24h après une réponse pour les
//   messages hors modèle. Connecteur configuré par compte (pas par le
//   numéro de notification d'équipe existant).
// Dans les deux derniers cas, une relance hors fenêtre n'est jamais
// envoyée automatiquement : messagesProspection.statut passe à
// "relance_bloquee" et une notification part vers le groupe WhatsApp
// d'équipe (voir D5, notifierGroupesWhatsapp).
export const prospectionCanalEnum = pgEnum("prospection_canal", [
  "email",
  "instagram",
  "whatsapp",
]);

export const prospectionStatutMessageEnum = pgEnum(
  "prospection_statut_message",
  [
    "envoye",
    "repondu",
    "relance_programmee",
    "relance_bloquee",
    "relance_envoyee_manuellement",
    "annule",
  ],
);

// Une ligne par canal (comme vitrineInformations) : le compte personnel
// connecté pour ce canal. Le jeton/secret n'est jamais stocké en clair
// (voir src/lib/connecteurs-prospection.ts, chiffrement symétrique par
// CONNECTEURS_PROSPECTION_CLE), seulement compteLabel reste lisible en
// base pour l'affichage de l'écran de connexion.
export const connecteursProspection = pgTable(
  "connecteurs_prospection",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    canal: prospectionCanalEnum("canal").notNull(),
    // Pour l'e-mail uniquement : "gmail" | "outlook" | "imap" (D1). NULL
    // pour instagram/whatsapp, un seul fournisseur possible par canal.
    fournisseur: text("fournisseur"),
    // Affichage seul (ex. adresse e-mail, numéro WhatsApp, identifiant
    // Instagram) : jamais utilisé pour authentifier un appel API.
    compteLabel: text("compte_label"),
    // Secret chiffré (jeton OAuth, identifiants WABA...), opaque ici.
    secretChiffre: text("secret_chiffre"),
    connecte: boolean("connecte").notNull().default(false),
    expireLe: timestamp("expire_le"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [unique().on(table.canal)],
);

export const campagnesProspection = pgTable("campagnes_prospection", {
  id: uuid("id").primaryKey().defaultRandom(),
  nom: text("nom").notNull(),
  canal: prospectionCanalEnum("canal").notNull(),
  modeleMessage: text("modele_message").notNull(),
  // Défaut 14 jours (D4), modifiable par campagne.
  delaiRelanceJours: integer("delai_relance_jours").notNull().default(14),
  statut: text("statut").notNull().default("active"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const messagesProspection = pgTable("messages_prospection", {
  id: uuid("id").primaryKey().defaultRandom(),
  campagneId: uuid("campagne_id")
    .notNull()
    .references(() => campagnesProspection.id),
  // Réutilise la fiche contact existante quand elle existe (salle,
  // artiste déjà en base), sinon destinataire saisi librement pour cette
  // campagne (lieux.contact et artistes n'ont pas toujours de contactId).
  contactId: uuid("contact_id").references(() => contacts.id),
  destinataireNom: text("destinataire_nom").notNull(),
  // E-mail, numéro WhatsApp ou identifiant Instagram selon le canal de la
  // campagne.
  destinataireIdentifiant: text("destinataire_identifiant").notNull(),
  statut: prospectionStatutMessageEnum("statut").notNull().default("envoye"),
  dateEnvoi: timestamp("date_envoi").notNull().defaultNow(),
  dateRelancePrevue: timestamp("date_relance_prevue"),
  dateReponse: timestamp("date_reponse"),
  notePilotage: text("note_pilotage"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Accès mobile (PWA) : abonnements aux notifications push, un par
// navigateur/appareil installé (un même utilisateur peut avoir plusieurs
// appareils). `endpoint` identifie l'appareil côté navigateur ; réinscrire
// un même endpoint met simplement à jour les clés (voir POST
// /api/push/abonnement).
export const abonnementsPush = pgTable("abonnements_push", {
  id: uuid("id").primaryKey().defaultRandom(),
  utilisateurId: uuid("utilisateur_id")
    .notNull()
    .references(() => utilisateurs.id),
  endpoint: text("endpoint").notNull().unique(),
  cleP256dh: text("cle_p256dh").notNull(),
  cleAuth: text("cle_auth").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Préférences de notifications push, par utilisateur (choix D5 : activées
// par défaut, modifiables individuellement). Une ligne par utilisateur,
// créée à la demande (voir GET /api/push/preferences).
export const preferencesNotifications = pgTable("preferences_notifications", {
  utilisateurId: uuid("utilisateur_id")
    .primaryKey()
    .references(() => utilisateurs.id),
  financier: boolean("financier").notNull().default(true),
  billetterie: boolean("billetterie").notNull().default(true),
});

// --- Copilote IA local (Ollama + MCP) ------------------------------------
//
// Un conteneur par client, donc par organisation (voir commentaire sur
// erreursApplication) : "par organisation" se traduit ici par une seule
// ligne de réglage pour tout le conteneur, modifiable depuis l'écran
// Paramètres sans redéploiement (au lieu d'une variable d'environnement
// figée). Toujours au plus une ligne ; créée à la demande avec actif=true
// par défaut (voir src/lib/ia/parametres.ts).
export const parametresIa = pgTable("parametres_ia", {
  id: uuid("id").primaryKey().defaultRandom(),
  actif: boolean("actif").notNull().default(true),
  misAJourLe: timestamp("mis_a_jour_le").notNull().defaultNow(),
  misAJourParId: uuid("mis_a_jour_par_id").references(() => utilisateurs.id),
});

export const statutJournalIaEnum = pgEnum("statut_journal_ia", [
  "succes",
  "erreur",
  // Question bloquée par le garde-fou anti-injection (contexte externe
  // chargé + tentative de déclenchement d'une action d'écriture) ou par
  // le commutateur d'activation désactivé.
  "refuse",
]);

// Traçabilité IA (conformité AI Act / RGPD) : chaque question posée au
// copilote, les outils MCP réellement appelés (jamais les calculs
// eux-mêmes, faits par le code des outils, jamais par le modèle) et un
// résumé de la réponse, pour audit. Une ligne par question, jamais
// modifiée ni supprimée ensuite.
export const journalIa = pgTable("journal_ia", {
  id: uuid("id").primaryKey().defaultRandom(),
  utilisateurId: uuid("utilisateur_id").references(() => utilisateurs.id),
  question: text("question").notNull(),
  outilsAppeles: jsonb("outils_appeles").notNull().default([]),
  reponseResume: text("reponse_resume"),
  statut: statutJournalIaEnum("statut").notNull().default("succes"),
  dureeMs: integer("duree_ms"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Chatter (collaboration façon Odoo, choix D-CHAT1 : posé sur les 5 fiches
// métier principales dès cette version). entiteType + entiteId forment une
// clé polymorphe vers la fiche commentée (voir src/lib/chatter.ts pour
// l'association entiteType -> table et le droit de lecture requis) plutôt
// qu'une colonne de clé étrangère par fiche, pour que l'ajout d'une future
// fiche n'exige pas de nouvelle table de messages.
export const chatterEntiteEnum = pgEnum("chatter_entite", [
  "contact",
  "adherent",
  "artiste",
  "evenement",
  "paiement",
]);

export const chatterMessages = pgTable("chatter_messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  entiteType: chatterEntiteEnum("entite_type").notNull(),
  entiteId: uuid("entite_id").notNull(),
  auteurId: uuid("auteur_id")
    .notNull()
    .references(() => utilisateurs.id),
  corps: text("corps").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Pièces jointes d'un message du chatter, stockage dédié distinct de la GED
// (src/lib/chatter-stockage.ts) : pas soumis aux plafonds ni à l'activation
// du module GED, c'est une fonctionnalité de base du chatter.
export const chatterPiecesJointes = pgTable("chatter_pieces_jointes", {
  id: uuid("id").primaryKey().defaultRandom(),
  messageId: uuid("message_id")
    .notNull()
    .references(() => chatterMessages.id),
  nomOriginal: text("nom_original").notNull(),
  cheminFichier: text("chemin_fichier").notNull(),
  typeMime: text("type_mime").notNull(),
  tailleOctets: integer("taille_octets").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Mentions @utilisateur extraites d'un message (voir extraireMentions dans
// src/lib/chatter.ts). luLe alimente à la fois le centre de notifications
// in-app et, s'il est configuré, l'envoi push (choix D-CHAT2).
export const chatterMentions = pgTable("chatter_mentions", {
  id: uuid("id").primaryKey().defaultRandom(),
  messageId: uuid("message_id")
    .notNull()
    .references(() => chatterMessages.id),
  utilisateurId: uuid("utilisateur_id")
    .notNull()
    .references(() => utilisateurs.id),
  luLe: timestamp("lu_le"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Setup Wizard (Onboarding, D1 : assistant web guidé complet) : une seule
// ligne (singleton), l'entité juridique de l'association. Sert aussi de
// "entité facturante" affichée sur les PDF générés (factures, attestations,
// contrats) — D2 : pas de vraie séparation multi-société, juste ce texte.
// onboardingTermineLe reste NULL tant que l'assistant n'a pas été mené à
// son terme (étape entité + TVA au minimum ; l'import de soldes est
// optionnel et peut être relancé plus tard, cf. importsSoldeOuverture).
export const parametresEntite = pgTable("parametres_entite", {
  id: uuid("id").primaryKey().defaultRandom(),
  nom: text("nom").notNull(),
  formeJuridique: text("forme_juridique"),
  siret: text("siret"),
  adresseLigne1: text("adresse_ligne_1"),
  adresseLigne2: text("adresse_ligne_2"),
  codePostal: text("code_postal"),
  ville: text("ville"),
  pays: text("pays").notNull().default("France"),
  tvaIntracommunautaire: text("tva_intracommunautaire"),
  telephone: text("telephone"),
  email: text("email"),
  siteWeb: text("site_web"),
  // Devise de référence de l'entité : tout montant est consolidé dans
  // cette devise (cf. tauxChange pour la conversion des transactions en
  // devise étrangère).
  deviseReference: text("devise_reference").notNull().default("EUR"),
  onboardingTermineLe: timestamp("onboarding_termine_le"),
  misAJourLe: timestamp("mis_a_jour_le").notNull().defaultNow(),
});

export const tauxTva = pgTable("taux_tva", {
  id: uuid("id").primaryKey().defaultRandom(),
  libelle: text("libelle").notNull(),
  taux: numeric("taux").notNull(),
  parDefaut: boolean("par_defaut").notNull().default(false),
  actif: boolean("actif").notNull().default(true),
});

// Enum déclaré à top-level (et non en ligne dans la table ci-dessous) :
// drizzle-kit ne génère le `CREATE TYPE` associé que pour les enums
// déclarés ainsi. Déclaré en ligne, la migration produite référençait le type
// « profil_organisation » sans jamais le créer → échec sur toute base neuve.
export const profilOrganisationEnum = pgEnum("profil_organisation", [
  "association",
  "pme",
  "tiers_lieu",
  "auto_entrepreneur",
  "comedy_clubs",
]);

export const parametresFinanciers = pgTable("parametres_financiers", {
  id: uuid("id").primaryKey().defaultRandom(),
  profilOrganisation: profilOrganisationEnum("profil_organisation")
    .notNull()
    .default("association"),
  tauxReserveUrssaf: numeric("taux_reserve_urssaf"),
  tauxReserveTva: numeric("taux_reserve_tva"),
  updatedAt: timestamp("mis_a_jour_le").notNull().defaultNow(),
});

export const typeImportSoldeEnum = pgEnum("type_import_solde", [
  "contacts",
  "materiel",
  "tresorerie",
]);

// Reprise de données (Setup Wizard) : une ligne par import exécuté
// (jamais par aperçu seul, cf. dryRun côté API), pour tracer qui a importé
// quoi et quand. Les lignes importées elles-mêmes restent dans
// adherents/materiel/mouvements (colonne origineImportId), jamais
// dupliquées ici : aucune suppression, import additif et ré-exécutable.
export const importsSoldeOuverture = pgTable("imports_solde_ouverture", {
  id: uuid("id").primaryKey().defaultRandom(),
  type: typeImportSoldeEnum("type").notNull(),
  nombreLignes: integer("nombre_lignes").notNull(),
  nombreErreurs: integer("nombre_erreurs").notNull().default(0),
  effectueParId: uuid("effectue_par_id").references(() => utilisateurs.id),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// i18n de l'interface de gestion et des PDF générés (D4 : interface + PDF,
// traduction automatique DeepL), même mécanisme que pagesPubliquesTraductions
// ci-dessus mais pour des clés de texte fixes (libellés d'écran, intitulés
// de PDF) plutôt que du contenu éditorial. `cle` est un identifiant stable
// défini dans le code (ex. "nav.evenements"), jamais affiché tel quel :
// la valeur française sert de source, les autres langues sont calculées
// par src/scripts/traduire-interface.ts (nocturne, comme la vitrine).
// Un sous-ensemble de clés est câblé dans cette première PR ; étendre la
// couverture à tout l'écran de gestion est un chantier suivant.
export const traductionsInterface = pgTable(
  "traductions_interface",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    cle: text("cle").notNull(),
    langue: text("langue").notNull(),
    valeur: text("valeur").notNull(),
    traduitLe: timestamp("traduit_le").notNull().defaultNow(),
  },
  (table) => [unique().on(table.cle, table.langue)],
);

// Compteurs de rate-limit partagés (T-024) : remplace le limiteur en mémoire
// par une table Postgres pour supporter plusieurs instances derrière un
// répartiteur de charge. Clé = identifiant du compteur (ex. "auth:login:ip:email",
// "webhooks:universign:ip", "brevo:reserver-envoi:ip", "documents:upload:userId",
// "store:signalement:ip"). La fenêtre glissante de 15 min est gérée par
// expiration (expireLe) : l'upsert atomique incrémente et renvoie le compteur
// actuel ; le nettoyage des lignes expirées est paresseux (au prochain accès).
export const compteursRateLimit = pgTable(
  "rate_limit_counters",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    cle: text("cle").notNull(),
    compteur: integer("compteur").notNull().default(1),
    expireLe: timestamp("expire_le").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    misAJourLe: timestamp("mis_a_jour_le").notNull().defaultNow(),
  },
  (table) => [
    unique().on(table.cle),
    // Index pour le nettoyage paresseux des lignes expirées.
    // (Pas d'index sur compteur : lecture ponctuelle par clé uniquement.)
  ],
);

// ============================================================================
// GRAND LIVRE IMMUABLE (partie double) — append-only, aucune suppression
// ============================================================================

// Plan comptable : numérotation libre (ex. "411", "512", "606"), hiérarchie
// via parent_id, type comptable et sens normal (débit/crédit) pour
// validation cohérente des écritures.
export const comptesComptables = pgTable("comptes_comptables", {
  id: uuid("id").primaryKey().defaultRandom(),
  numero: text("numero").notNull().unique(),
  nom: text("nom").notNull(),
  type: typeCompteEnum("type").notNull(),
  sensNormal: sensNormalEnum("sens_normal").notNull(),
  parentId: uuid("parent_id").references((): AnyPgColumn => comptesComptables.id),
  actif: boolean("actif").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Journal immuable append-only : aucune mise à jour ni suppression autorisée
// (service + test). Chaque écriture est validée (validee) par un
// comptable avant d'être prise en compte dans les balances.
export const ecrituresComptables = pgTable("ecritures_comptables", {
  id: uuid("id").primaryKey().defaultRandom(),
  reference: text("reference").notNull(),
  libelle: text("libelle").notNull(),
  dateEcriture: date("date_ecriture").notNull(),
  journal: text("journal").notNull(),
  origineType: text("origine_type").notNull(),
  origineId: uuid("origine_id").notNull(),
  validee: boolean("validee").notNull().default(false),
  valideePar: uuid("validee_par").references(() => utilisateurs.id),
  valideeLe: timestamp("validee_le"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Lignes débit/crédit (partie double) : chaque écriture doit avoir au
// moins 1 débit et 1 crédit, sommes égales (vérifié au niveau service).
// ordre : ordonnancement des lignes dans l'écriture (ex. 1, 2, 3...).
export const lignesEcriture = pgTable(
  "lignes_ecriture",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ecritureId: uuid("ecriture_id")
      .notNull()
      .references(() => ecrituresComptables.id, { onDelete: "restrict" }),
    compteId: uuid("compte_id")
      .notNull()
      .references(() => comptesComptables.id),
    sens: sensEcritureEnum("sens").notNull(),
    montant: numeric("montant", { precision: 15, scale: 2 }).notNull(),
    ordre: integer("ordre").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    // Unicité de l'ordre au sein d'une écriture
    unique().on(table.ecritureId, table.ordre),
  ],
);

// Idempotence des appels API : une ligne par clé d'idempotence déjà
// traitée, pour rejouer une requête sans effet double. La clé est unique ;
// `corps_requete_hash` lie la réponse mémorisée au corps exact envoyé.
export const clefsIdempotence = pgTable("clefs_idempotence", {
  id: uuid("id").primaryKey().defaultRandom(),
  clef: text("clef").notNull().unique(),
  methode: text("methode").notNull(),
  chemin: text("chemin").notNull(),
  corpsRequeteHash: text("corps_requete_hash").notNull(),
  reponseStatus: integer("reponse_status"),
  reponseBody: jsonb("reponse_body"),
  utiliseeLe: timestamp("utilisee_le").notNull().defaultNow(),
  expireLe: timestamp("expire_le").notNull(),
}, () => []);

// Écritures de prorata : traçabilité des écritures générées par ventilation
// d'une écriture mère sur des sous-périodes (journalier/mensuel/annuel).
export const ecrituresProrata = pgTable(
  "ecritures_prorata",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ecritureMereId: uuid("ecriture_mere_id")
      .notNull()
      .references(() => ecrituresComptables.id, { onDelete: "restrict" }),
    referenceMere: text("reference_mere").notNull(),
    sousPeriodeIndex: integer("sous_periode_index").notNull(),
    periodeDebut: date("periode_debut").notNull(),
    periodeFin: date("periode_fin").notNull(),
    montant: numeric("montant", { precision: 15, scale: 2 }).notNull(),
    mode: text("mode").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    index("ecritures_prorata_ecriture_mere_id_idx").on(table.ecritureMereId),
    unique().on(table.ecritureMereId, table.sousPeriodeIndex),
  ],
);

// Tracking webhooks Stripe pour idempotence : une ligne par event.id Stripe
// déjà traité, évite le double traitement (ex. invoice.paid, checkout.session.completed).
// Payload optionnel pour audit/rejouabilité.
export const webhooksStripeTraites = pgTable("webhooks_stripe_traites", {
  eventId: text("event_id").primaryKey(),
  type: text("type").notNull(),
  traiteLe: timestamp("traite_le").notNull().defaultNow(),
  payload: jsonb("payload"),
});

// Codes promo billetterie (v1.2, GAP-1 #2) : remise pourcentage ou montant fixe.
// Portee : un evenement (evenementId) ou globale (null = tous evenements).
// Le compteur utilisations est incremente atomiquement a la confirmation webhook.
export const codesPromo = pgTable(
  "codes_promo",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // Code saisi par le client, stocke normalise en MAJUSCULES.
    code: text("code").notNull().unique(),
    // 'pourcentage' (1..100) ou 'montant' (centimes entiers >= 1).
    type: text("type").notNull(),
    // Valeur de la remise : pourcentage (1..100) ou montant en centimes.
    valeur: numeric("valeur").notNull(),
    // NULL = applicable a tous les evenements.
    evenementId: uuid("evenement_id").references(() => evenements.id, {
      onDelete: "set null",
    }),
    dateExpiration: timestamp("date_expiration"),
    // NULL = utilisations illimitees.
    maxUtilisations: integer("max_utilisations"),
    utilisations: integer("utilisations").notNull().default(0),
    actif: boolean("actif").notNull().default(true),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    index("codes_promo_evenement_actif_idx").on(table.evenementId, table.actif),
  ],
);

// Remboursements de billets (v1.2, GAP-1 #3) : trace idempotente du refund Stripe.
// Un billet ne peut être remboursé qu'une fois (stripeRefundId unique) et la
// référence Stripe est dérivée du billet (idempotencyKey côté route).
export const remboursementsBillets = pgTable(
  "remboursements_billets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // SET NULL : on conserve la trace comptable même si le billet est supprimé
    // (suppression admin exceptionnelle). La preuve de remboursement reste.
    billetId: uuid("billet_id").references(() => billets.id, {
      onDelete: "set null",
    }),
    // Id du refund Stripe (unique) : idempotence forte côté données.
    stripeRefundId: text("stripe_refund_id").notNull().unique(),
    // Montant remboursé en centimes (entier >= 1).
    montantCentimes: integer("montant_centimes").notNull(),
    motif: text("motif"),
    remburseLe: timestamp("remburse_le").notNull().defaultNow(),
    parUtilisateurId: uuid("par_utilisateur_id").references(() => utilisateurs.id),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [index("remboursements_billets_billet_id_idx").on(table.billetId)],
);
