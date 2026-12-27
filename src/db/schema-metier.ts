import {
  pgTable,
  uuid,
  text,
  timestamp,
  integer,
  numeric,
  boolean,
  date,
  pgEnum,
  unique,
  type AnyPgColumn,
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
  artisteId: uuid("artiste_id").references(() => artistes.id),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// État de lecture du widget "Nouveautés" (barre de navigation), une ligne
// par utilisateur : derniereVersionVue comparée à la version la plus
// récente de src/lib/nouveautes.ts pour afficher ou non le point
// d'alerte. Pas de FK vers une table "versions" : le contenu éditorial du
// widget est bundlé avec le code (voir src/lib/nouveautes.ts), pas issu
// du registre central.
export const nouveautesVues = pgTable("nouveautes_vues", {
  id: uuid("id").primaryKey().defaultRandom(),
  utilisateurId: uuid("utilisateur_id")
    .notNull()
    .unique()
    .references(() => utilisateurs.id),
  derniereVersionVue: text("derniere_version_vue").notNull(),
  vuLe: timestamp("vu_le").notNull().defaultNow(),
});

export const lieux = pgTable("lieux", {
  id: uuid("id").primaryKey().defaultRandom(),
  nom: text("nom").notNull(),
  adresse: text("adresse"),
  ville: text("ville"),
  capacite: integer("capacite"),
  contact: text("contact"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  // Suppression logique (corbeille, restauration sous 30 jours) :
  // voir src/lib/corbeille.ts. NULL = ligne active.
  supprimeLe: timestamp("supprime_le"),
  supprimeParId: uuid("supprime_par_id").references(() => utilisateurs.id),
});

export const artistes = pgTable("artistes", {
  id: uuid("id").primaryKey().defaultRandom(),
  nom: text("nom").notNull(),
  email: text("email"),
  telephone: text("telephone"),
  statutSocial: text("statut_social"),
  justificatifStatut: text("justificatif_statut"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  // Suppression logique (corbeille, restauration sous 30 jours) :
  // voir src/lib/corbeille.ts. NULL = ligne active. Référence de retour
  // explicitement typée (AnyPgColumn) : utilisateurs référence déjà
  // artistes (artisteId), la référence inverse ici formerait sinon un
  // cycle de type que TypeScript ne peut pas inférer seul.
  supprimeLe: timestamp("supprime_le"),
  supprimeParId: uuid("supprime_par_id").references(
    (): AnyPgColumn => utilisateurs.id,
  ),
});

export const contacts = pgTable("contacts", {
  id: uuid("id").primaryKey().defaultRandom(),
  nom: text("nom").notNull(),
  email: text("email"),
  telephone: text("telephone"),
  // RGPD-2 : décoché par défaut, la CNIL interdit la case pré-cochée pour
  // recueillir un consentement (prospection par e-mail).
  accepteEmails: boolean("accepte_emails").notNull().default(false),
  dateConsentement: timestamp("date_consentement"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  // Suppression logique (corbeille, restauration sous 30 jours) :
  // voir src/lib/corbeille.ts. NULL = ligne active.
  supprimeLe: timestamp("supprime_le"),
  supprimeParId: uuid("supprime_par_id").references(() => utilisateurs.id),
});

export const evenements = pgTable("evenements", {
  id: uuid("id").primaryKey().defaultRandom(),
  nom: text("nom").notNull(),
  date: date("date").notNull(),
  lieuId: uuid("lieu_id").references(() => lieux.id),
  statut: text("statut").notNull().default("prevu"),
  archive: boolean("archive").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  // Suppression logique (corbeille, restauration sous 30 jours) :
  // voir src/lib/corbeille.ts. NULL = ligne active.
  supprimeLe: timestamp("supprime_le"),
  supprimeParId: uuid("supprime_par_id").references(() => utilisateurs.id),
});

export const evenementsArtistes = pgTable("evenements_artistes", {
  id: uuid("id").primaryKey().defaultRandom(),
  evenementId: uuid("evenement_id")
    .notNull()
    .references(() => evenements.id),
  artisteId: uuid("artiste_id")
    .notNull()
    .references(() => artistes.id),
});

export const billets = pgTable("billets", {
  id: uuid("id").primaryKey().defaultRandom(),
  evenementId: uuid("evenement_id")
    .notNull()
    .references(() => evenements.id),
  contactId: uuid("contact_id").references(() => contacts.id),
  prix: numeric("prix").notNull(),
  dateAchat: timestamp("date_achat").notNull().defaultNow(),
  source: text("source"),
  // Contrôle d'entrée par scan QR (accès mobile, voir /billets/scan) :
  // renseignés au premier scan réussi, jamais écrasés ensuite (un billet ne
  // se scanne qu'une fois).
  scanneLe: timestamp("scanne_le"),
  scannePar: uuid("scanne_par").references(() => utilisateurs.id),
  // Suppression logique (corbeille, restauration sous 30 jours) :
  // voir src/lib/corbeille.ts. NULL = ligne active.
  supprimeLe: timestamp("supprime_le"),
  supprimeParId: uuid("supprime_par_id").references(() => utilisateurs.id),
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
  // Suppression logique (corbeille, restauration sous 30 jours) :
  // voir src/lib/corbeille.ts. NULL = ligne active.
  supprimeLe: timestamp("supprime_le"),
  supprimeParId: uuid("supprime_par_id").references(() => utilisateurs.id),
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
  // Suppression logique (corbeille, restauration sous 30 jours) :
  // voir src/lib/corbeille.ts. NULL = ligne active.
  supprimeLe: timestamp("supprime_le"),
  supprimeParId: uuid("supprime_par_id").references(() => utilisateurs.id),
});

export const echeances = pgTable("echeances", {
  id: uuid("id").primaryKey().defaultRandom(),
  libelle: text("libelle").notNull(),
  dateEcheance: date("date_echeance").notNull(),
  montant: numeric("montant"),
  alerte: boolean("alerte").notNull().default(false),
  rangAlerte: integer("rang_alerte"),
  // Suppression logique (corbeille, restauration sous 30 jours) :
  // voir src/lib/corbeille.ts. NULL = ligne active.
  supprimeLe: timestamp("supprime_le"),
  supprimeParId: uuid("supprime_par_id").references(() => utilisateurs.id),
});

export const financements = pgTable("financements", {
  id: uuid("id").primaryKey().defaultRandom(),
  organisme: text("organisme").notNull(),
  montantDemande: numeric("montant_demande"),
  montantObtenu: numeric("montant_obtenu"),
  statut: text("statut").notNull().default("demande"),
  alerte: boolean("alerte").notNull().default(false),
  rangAlerte: integer("rang_alerte"),
  // Suppression logique (corbeille, restauration sous 30 jours) :
  // voir src/lib/corbeille.ts. NULL = ligne active.
  supprimeLe: timestamp("supprime_le"),
  supprimeParId: uuid("supprime_par_id").references(() => utilisateurs.id),
});

export const adherents = pgTable("adherents", {
  id: uuid("id").primaryKey().defaultRandom(),
  contactId: uuid("contact_id").references(() => contacts.id),
  dateAdhesion: date("date_adhesion").notNull(),
  alerte: boolean("alerte").notNull().default(false),
  rangAlerte: integer("rang_alerte"),
  // Suppression logique (corbeille, restauration sous 30 jours) :
  // voir src/lib/corbeille.ts. NULL = ligne active.
  supprimeLe: timestamp("supprime_le"),
  supprimeParId: uuid("supprime_par_id").references(() => utilisateurs.id),
});

export const cotisations = pgTable("cotisations", {
  id: uuid("id").primaryKey().defaultRandom(),
  adherentId: uuid("adherent_id")
    .notNull()
    .references(() => adherents.id),
  annee: integer("annee").notNull(),
  montant: numeric("montant").notNull(),
  datePaiement: date("date_paiement"),
  // Suppression logique (corbeille, restauration sous 30 jours) :
  // voir src/lib/corbeille.ts. NULL = ligne active.
  supprimeLe: timestamp("supprime_le"),
  supprimeParId: uuid("supprime_par_id").references(() => utilisateurs.id),
});

export const budget = pgTable("budget", {
  id: uuid("id").primaryKey().defaultRandom(),
  annee: integer("annee").notNull(),
  poste: text("poste").notNull(),
  sens: text("sens").notNull(),
  montantPrevu: numeric("montant_prevu").notNull(),
  alerte: boolean("alerte").notNull().default(false),
  rangAlerte: integer("rang_alerte"),
  // Suppression logique (corbeille, restauration sous 30 jours) :
  // voir src/lib/corbeille.ts. NULL = ligne active.
  supprimeLe: timestamp("supprime_le"),
  supprimeParId: uuid("supprime_par_id").references(() => utilisateurs.id),
});

export const materiel = pgTable("materiel", {
  id: uuid("id").primaryKey().defaultRandom(),
  nom: text("nom").notNull(),
  etat: text("etat"),
  localisation: text("localisation"),
  alerte: boolean("alerte").notNull().default(false),
  rangAlerte: integer("rang_alerte"),
  // Suppression logique (corbeille, restauration sous 30 jours) :
  // voir src/lib/corbeille.ts. NULL = ligne active.
  supprimeLe: timestamp("supprime_le"),
  supprimeParId: uuid("supprime_par_id").references(() => utilisateurs.id),
});

export const echanges = pgTable("echanges", {
  id: uuid("id").primaryKey().defaultRandom(),
  contactId: uuid("contact_id").references(() => contacts.id),
  date: timestamp("date").notNull().defaultNow(),
  canal: text("canal"),
  resume: text("resume"),
});

export const consentements = pgTable("consentements", {
  id: uuid("id").primaryKey().defaultRandom(),
  contactId: uuid("contact_id")
    .notNull()
    .references(() => contacts.id),
  type: text("type").notNull(),
  accorde: boolean("accorde").notNull(),
  date: timestamp("date").notNull().defaultNow(),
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
  // Échec immédiat de l'envoi à Universign (service indisponible) : la
  // demande a été replanifiée en file d'attente (mode dégradé, voir
  // src/lib/resilience/) et sera renvoyée automatiquement par le worker.
  "en_attente_envoi",
  "envoye_signature",
  "signe",
]);

// Export global asynchrone (réversibilité complète) : une ligne par
// demande d'export de l'administrateur, traitée en tâche de fond par le
// worker (file d'attente pg-boss partagée, voir src/lib/file-attente.ts,
// tâche "metier.export_global"). jeton sert de seul contrôle d'accès au
// téléchargement (lien "sécurisé" au sens où il n'est pas devinable, pas
// au sens d'une session : l'archive peut contenir des pièces
// justificatives à transmettre à un tiers, ex. un expert-comptable).
export const statutExportEnum = pgEnum("statut_export", [
  "en_attente",
  "en_cours",
  "termine",
  "echec",
]);

export const exportsGlobaux = pgTable("exports_globaux", {
  id: uuid("id").primaryKey().defaultRandom(),
  demandeParId: uuid("demande_par_id")
    .notNull()
    .references(() => utilisateurs.id),
  statut: statutExportEnum("statut").notNull().default("en_attente"),
  // Chemin relatif sous le dossier de stockage des exports (jamais servi
  // statiquement, voir src/lib/export-global-stockage.ts), renseigné une
  // fois l'archive produite.
  cheminArchive: text("chemin_archive"),
  tailleOctets: integer("taille_octets"),
  jeton: text("jeton").notNull().unique(),
  // Lien désactivé au-delà de cette date (voir src/lib/export-global.ts),
  // sans supprimer l'archive elle-même : un administrateur peut toujours
  // relancer un export si besoin.
  expireLe: timestamp("expire_le"),
  erreur: text("erreur"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  termineLe: timestamp("termine_le"),
});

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
