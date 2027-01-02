# GAP-1 — Audit de couverture fonctionnelle (candidats v1.2)

**Date** : 2027-01-02  
**Auteur** : sous-agent explore (iceman-free, audit seul)  
**Mission** : « qu’est-ce qui manque à MidasERP pour la version suivante ? » (angle FONCTIONNEL, granularité fine).  
**Périmètre écrit** : ce fichier + `docs/rsi-recherches/31-gap1-coverage.md` uniquement. Aucune modification code/DB/`docs/rsi-history`.  
**R19** : 8 sources web citées dans `docs/rsi-recherches/31-gap1-coverage.md` (inEvent, Awi Digital, Daxko, Eventgroove, FeatsClub, Spyglass CI, CompetitorScan, David is Creative).

## 0. Protocole / preuves
- `git fetch --all` exécuté ; HEAD observé `cc3399e5` (≥ 5d8e3977 attendu). Branche `main`.
- Inventaire croisé (3 sources) : (a) schémas `src/db/schema.ts` (registre), `src/db/schema-metier.ts` (métier), `src/db/schema-audit.ts` (audit append-only) ; (b) 172 routes `src/app/api/**/route.ts` (inventaire `Get-ChildItem`) ; (c) MATRICE `src/lib/autorisation.ts:12-334` (deny-by-default) + `verifierDroit`/`verifierDroitApiPublique` (`:345-410`).
- UI : 117 pages `src/app/**/page.tsx`. Référence croisée avec `docs/rsi-findings/rsi12c-couverture-modules-2027-01-02.md` (2027-01-02) **mais vérification état actuel** : plusieurs P0 rsi12c sont désormais couverts en UI (`src/app/configuration-initiale/page.tsx`, `src/app/diffusion-plateformes/page.tsx`, `src/app/comptabilite/page.tsx`, `src/app/dons/[id]/page.tsx`, `src/app/parametres-ia/page.tsx`, `src/app/notifications/page.tsx`, `src/app/export-fec/page.tsx`).
- Fichiers clés lus (preuves) : `src/app/vitrine/evenements/[id]/bouton-achat.tsx:1-92`, `src/app/api/public/billetterie/[evenementId]/checkout/route.ts:1-140`, `src/app/api/public/dons/checkout/route.ts:1-92`, `src/lib/billetterie-anti-surreservation.ts:1-120`, `src/app/api/copilote/question/route.ts:1-91`, `src/lib/ia/outils.ts:1-80`, `src/lib/ia/*` (outils/requetes/journal/mcp-client/ollama-client), `src/lib/whatsapp.ts:1-80,106-140`, `src/lib/push.ts` (notifier), `src/app/api/store/commandes/[id]/rembourser/route.ts:1-226`, `src/app/export-fec/page.tsx:1-40`.

## 1. Cartographie existant (domaine × API × UI × MATRICE)

Légende : **API+UI** = capacité utilisable bout-en-bout ; **API seule** = route/MATRICE sans écran dédié ; **Partiel** = flux incomplet. « UI » = page/app dédiée (les composants embarqués sont notés).

| Domaine | Tables (schéma) | API (routes clés) | UI (pages) | MATRICE (rôles) | Couverture |
|---|---|---|---|---|---|
| Événements | `evenements` (schema-metier:147-172) : nom/date/lieu/statut/archive/responsable/capacite/communication* | `/api/evenements` CRUD, `/api/evenements/[id]/diffusion` | `/evenements` liste/nouveau/[id] ; vitrine `/vitrine/evenements` | `evenements` admin/gest écriture, mc/pilotage lecture (auth:22-27) | **API+UI** |
| Diffusion (lignes) | `diffusion` (199-216), `diffusionPlateformes` (180-187) | `/api/diffusion/[id]`, `/api/diffusion-plateformes` CRUD | `/diffusion-plateformes` (admin) + diffusion intégrée fiche événement | `diffusionPlateformes` (31-34), `diffusion` (39-44) | **API+UI** |
| Lieux | `lieux` (82-91) capacité/contact | `/api/lieux` CRUD ; public `/api/public/lieux`, `/api/public/v1/lieux` (GET only) | `/lieux` CRUD | `lieux` admin/gest, mc lecture (45-49) | **API+UI** |
| Artistes | `artistes` (93-115) + langue/responsable | `/api/artistes` CRUD ; `/api/moi/*` pour artiste | `/artistes` CRUD ; `/mes-evenements`, `/mes-paiements`, `/mes-documents` | `artistes` admin/gest (50-53) ; artiste scopé par ligne | **API+UI** |
| Contacts | `contacts` (117-145) SIRET/TVA/consentement/langue/RGPD | `/api/contacts` CRUD + import/export/anonymiser/recherche-entreprises ; public v1 | `/contacts` CRUD | `contacts` admin/gest (54-57) | **API+UI** |
| Billets (interne) | `billets` (228-245) evenementId/contactId/prix/source/scanneLe/statut/rangListeAttente | `/api/billets` CRUD + `[id]/annuler` + `[id]/entree` (scan) | `/billets` liste/nouveau/[id] + `/billets/scan` | `billets` admin/gest, mc/pilotage lecture (58-63) | **API+UI** |
| Billetterie publique (checkout) | (réutilise `billets`+`evenements`) | `/api/public/billetterie/[evenementId]/checkout` (POST Stripe session) ; `/api/public/billets` | `/vitrine/evenements/[id]` + `bouton-achat.tsx` | auth publique (session Stripe) | **Partiel** (flux achat minimal) |
| Dons | `dons` (374-381) donateurId/montant/dateDon/commentaire | `/api/dons` CRUD + `[id]`; `/api/public/dons/checkout` | `/dons` liste/nouveau/[id] | `dons` admin/gest, pilotage lecture (308-313) | **API+UI** (basique) |
| Paiements artistes | `paiements` (270-284) + devise/taux | `/api/paiements` CRUD | `/paiements` CRUD | `paiements` (64-68) | **API+UI** |
| Mouvements trésorerie | `mouvements` (296-326) FEC fields, devise, rapproche | `/api/mouvements` CRUD | `/mouvements` CRUD | `mouvements` (69-73) | **API+UI** |
| Rapprochement bancaire | `relevesBancairesImports`/`relevesBancairesLignes` (395-425) | `/api/releves-bancaires/import`, `/api/releves-bancaires/lignes/[id]` | `/releves-bancaires` | `relevesBancaires` (314-320) | **API+UI** |
| Échéances | `echeances` (328-339) recurrence/actif/rangAlerte | `/api/echeances` CRUD | `/echeances` CRUD | `echeances` (74-79) | **API+UI** |
| Financements | `financements` (341-350) organisme/montants/statut | `/api/financements` CRUD | `/financements` CRUD | `financements` (80-84) | **API+UI** (basique) |
| Adhérents | `adherents` (352-359) | `/api/adherents` CRUD | `/adherents` CRUD | `adherents` (85-89) | **API+UI** |
| Cotisations | `cotisations` (361-370) annee/montant/datePaiement | `/api/cotisations` CRUD + `[id]/paiement` | `/cotisations` CRUD | `cotisations` (90-94) | **API+UI** |
| Budget | `budget` (427-436) annee/poste/sens | `/api/budget` CRUD | `/budget` CRUD | `budget` (100-105) | **API+UI** |
| Comptabilité (Grand Livre) | `comptesComptables`/`ecrituresComptables`/`lignesEcriture`/`ecrituresProrata`/`clefsIdempotence` (1096-1195) append-only | `/api/comptabilite/comptes` GET+POST, `/ecritures` GET+POST(idempotent requis), `/ecritures/[id]` GET, `/ecritures/[id]/valider` POST, `/ecritures-prorata` POST ; `/api/export-fec` | `/comptabilite` (liste + détail + validation) ; `/export-fec` | `comptesComptables`/`ecrituresComptables` (244-265) | **API+UI (lecture/validation)** — saisie manuelle guidée limitée (voir gaps) |
| Matériel | `materiel` (438-448) | `/api/materiel` CRUD | `/materiel` CRUD | `materiel` admin/gest/mc (114-118) | **API+UI** |
| Échanges CRM | `echanges` (450-457) | `/api/echanges` CRUD | `/echanges` CRUD | `echanges` (119-122) | **API+UI** |
| Consentements RGPD | `consentements` (459-468) | `/api/consentements` CRUD | `/consentements` CRUD | `consentements` (123-126) | **API+UI** |
| Documents GED | `documents` (619-651) signature statut/fichier | `/api/documents` CRUD + fichier + signature | `/documents` liste/nouveau/[id] ; `/mes-documents` | `documents` admin/gest (177-180) | **API+UI** |
| Questionnaires | `questionnaires`/questions/reponses/valeurs (546-593) | CRUD questions/reponses/statistiques | `/questionnaires` CRUD + `/questionnaires/[id]/statistiques` ; public `/repondre/[id]` | `questionnaires` admin/gest, mc/pilotage lecture (145-151) | **API+UI** |
| Prospection | `connecteursProspection`/`campagnesProspection`/`messagesProspection` (767-841) | `/api/connecteurs-prospection`, `/api/prospection/campagnes*`, `/api/prospection/messages/[id]` | `/prospection` + `/parametres-prospection` | connecteurs admin (228-233), campagnes/messages admin/gest/pilotage (269-278) | **API+UI** (pilotage manuel) |
| WhatsApp groupes (notif équipe) | `whatsappGroupes` (714-739) 3 déclencheurs bool | `/api/whatsapp-groupes` CRUD | `/whatsapp-groupes` CRUD | `whatsappGroupes` admin (133-136) | **API+UI** (périmètre restreint) |
| Notifications push PWA | `abonnementsPush`/`preferencesNotifications` (848-868) | `/api/push/abonnement` `/cle-publique` `/preferences` | `/notifications` + composant `AssistantMidas`/push | session (pas table MATRICE dédiée, auth session) | **API+UI** (opt-in) |
| Copilote IA | `parametresIa`/`journalIa` (878-908) | `/api/copilote/question` (POST) ; `/api/parametres-ia` | `/parametres-ia` + `AssistantMidas` (widget) | `copiloteIa` (292-300), `journalIa` (301-307) | **API+UI** (MVP) |
| Support/SAV | registre `tickets`/`messagesTicket` (schema:196-223) | `/api/sav/*` (registre) ; `/api/support/*` (proxy client) | `/sav`, `/support` (+[id]/nouveau) | `tickets` admin/gest/editeur (185-189) | **API+UI** |
| Store modules / commandes | registre `modules*`/`commandesModules`/`lignes*`/`abonnementsModules`/`revenusAuteursModules` (295-481) | `/api/store/*`, `/api/modules/*`, `/api/admin/modules`, `/api/stripe/webhook` | `/store` (catalogue/panier/[slug]/proposer), `/modules` (modération), `/modules-actifs` | `modules` admin (193-195), signalements/abonnements/lignes (196-217) | **API+UI** (côté client+modération) ; **back-office revenus/commandes admin partiel** |
| Communauté | registre `contributeursCommunaute`/`contributions*`/signalements (489-569) | `/api/communaute/*` (auth/contributions/modération/signalements) | `/communaute/*` (pages complètes) | auth communauté séparée | **API+UI** |
| API publique | `clesApi`/`jetonsEmis`/`jetonsRevokes` (235-276) | `/api/public/v1/*` (evenements, lieux, billets, contacts, demandes-amelioration) + checkout billetterie/dons + docs ; `/api/cles-api/*` | `/parametres-api` (gestion clés) ; `/api/public/docs` | scopes fermés `api-publique-scopes.ts:7-14` (6 scopes) | **API+UI (gestion) / API** |
| Webhooks sortants | (table webhooks-abonnements, schema-webhooks) | `/api/webhooks/abonnements` CRUD + dispatch | **aucune page paramètres webhooks** trouvée (grep page = 0) | `webhooksAbonnements` admin (223-227) | **API seule** |
| Paramètres entité/TVA/import | `parametresEntite`/`tauxTva`/`importsSoldeOuverture` (972-1042) | `/api/configuration-initiale/*` | `/configuration-initiale` | admin (321-333) | **API+UI** |
| Pilotage | agrégats (lecture) | (pages serveur lisent DB) | `/pilotage` | `tableauBord` admin/gest/pilotage (17-21) + tables financières lecture | **UI+lecture DB** |
| Vitrine/portfolio | `pagesPubliques`/traductions/`vitrineInformations` (474-538) | `/api/pages-publiques*`, `/api/vitrine-informations` | `/vitrine` + `/vitrine/[id]` + `/vitrine/evenements*` + `/vitrine/informations` + `/parametres-vitrine` + `/widget` | pagesPubliques/vitrineInformations (137-144) | **API+UI** |
| Erreurs / retours | `erreursApplication` (664-676), `demandesAmelioration` (690-704) | `/api/erreurs`, `/api/public/demandes-amelioration` | `/erreurs` (éditeur), `/retours-utilisateurs` ; composant feedback | erreursApplication/demandesAmelioration (164-291) | **API+UI** |
| Conformité/traçabilité | `auditLog` (schema-audit:10-29, append-only trigger) | (écriture via helpers) | aucune UI consultation audit | n/a (technique) | **Infra seule** |

## 2. Trous fonctionnels par domaine (preuves)

### 2.1 Événements
- **Ce qui existe** : CRUD événement + statut/archivage + responsable (RLS) + lien lieu + capacité (`evenements.capacite` schema-metier:170) + indicateur diffusion/com communicationLancee (schema-metier:165-166) + anti-surréservation billetterie (`src/lib/billetterie-anti-surreservation.ts:16-45` détermine confirme/liste_attente ; checkout public refuse si complet `src/app/api/public/billetterie/[evenementId]/checkout/route.ts:79-97`).
- **Manques** :
  - **Récurrence** : aucune table/champ de récurrence (grep `recurr` dans schema-metier = seulement `echeances.recurrence` 335-337, pas d’événement). Création d’une série (hebdo/mensuel) absente.
  - **Multi-lieux / multi-séances** : `evenements.lieuId` est 1 FK unique (151) ; pas de table séances/occurrences. Un événement = une date + un lieu.
  - **Gestion des places avancée** : capacité globale oui, mais pas de zones/tarifs par zone, pas de plan de salle, pas de jauge par type de billet (le modèle billet n’a pas de type). Surbooking checkout public bloqué (409) mais le flux “liste d’attente” côté public n’est pas un parcours de réservation (le checkout refuse ; la mise en attente existe côté logique interne `billets.statut='liste_attente'`, 243-244).
  - **Cycle de vie** : pas d’états riches (brouillon/publié/annulé/reporté avec historique) au-delà de `statut` texte + archive bool.

### 2.2 Billets / billetterie (point critique mission)
- **Ce qui existe** : billet = enregistrement (evenementId, contactId, prix numérique libre, source, scanné, statut confirme/liste_attente, rang) (`schema-metier:228-245`). Checkout public Stripe crée une session paiement unique (`checkout/route.ts:112-145`) avec metadata prix/contactId/source ; bouton vitrine demande un **prix libre** saisi par l’acheteur (`bouton-achat.tsx:25-34,69-80` input number + envoi `{ prix: montant, source: "vitrine" }`).
- **Manques (impact élevé)** :
  - **Types/tarifs de billets** : aucune table `tarifs_billets`/`ticket_types` (aucun champ type/catégorie sur `billets`). Impossible de définir “Plein tarif / Réduit / Membre / Gratuit / Early bird”. **Le prix libre côté acheteur est une faiblesse métier réelle** : pas de contrôle de grille tarifaire, pas de cohérence comptable, risque d’erreur/sous-paiement (preuve : `bouton-achat.tsx:25-34` valide seulement >0 ; `checkout/route.ts:15-22` accepte tout `prix` positif).
  - **Quantité** : checkout crée 1 line_item `quantity: 1` fixe (`checkout/route.ts:124-137`) ; pas de panier multi-billets.
  - **Codes promo / remises / tarifs membres** : aucun champ/modèle promo.
  - **Transfert / remboursement billet** : pas de route remboursement billet (`rg rembourser src/app/api/billets src/app/api/public` = 0). Annulation existe (`/api/billets/[id]/annuler`).
  - **Confirmation / billet PDF / QR émis au paiement** : scan entrée existe (`/billets/[id]/entree`, `/billets/scan`) mais le lien “paiement Stripe confirmé → billet émis + QR envoyé” dépend du webhook (non audité bout-en-bout ici) ; pas de gabarit billet visible dans le code UI.
  - **Liste d’attente publique** : back-end supporte `liste_attente` (anti-surreservation) mais checkout public renvoie 409 “complet” (`checkout/route.ts:93-97`) sans parcours d’inscription en attente.

### 2.3 Dons
- **Ce qui existe** : table simple (donateur/montant/date/commentaire, 374-381), CRUD UI, checkout public Stripe (`/api/public/dons/checkout/route.ts` montant libre + metadata, 1-92), reçu non modélisé.
- **Manques** : campagnes de dons (objectif, progression, dates), dons récurrents, reçu fiscal/certificat de don généré, affectation à un événement/projet, relance donateurs, export dédié donateurs. (R19 : Daxko/Eventgroove/FeatsClub attendent fundraising lié au ticketing + reçus/reporting.)

### 2.4 Cotisations / adhérents
- **Ce qui existe** : adhérent lié à contact + dateAdhesion/alerte (352-359) ; cotisation par année/montant/datePaiement (361-370) ; endpoint paiement cotisation (`/api/cotisations/[id]/paiement`).
- **Manques** : renouvellement automatique (génération cotisation N+1), relances d’échéance/impayé (pas de job relance adhésion ; `notifier` ne couvre que billetterie/financier — `rg notifier(` => echeances, billets, evenements uniquement), pas de relance cotisation), statut d’adhésion calculé (à jour/expiré), carte adhérent/numéro, historique unifié, import/export adhérents dédié.

### 2.5 Financements (subventions/dossiers)
- **Ce qui existe** : organisme, montantDemande/obtenu, statut texte, alerte (341-350). CRUD UI.
- **Manques** : suivi de dossier (dates dépôt/réponse, pièces jointes liées, jalons, commentaires), lien à budget/échéance, taux de réussite, relance échéance dossier, modèles de dossiers. Modèle très minimal (statut libre texte).

### 2.6 Store / modules
- **Ce qui existe** : catalogue + versions WASM (capacités demandées/approuvées, hachage) + modération + signalements + commandes/paiement Stripe + abonnements modules + revenus auteurs (schema:295-481) ; routes store/admin/modules-actifs ; remboursement commande store (`/api/store/commandes/[id]/rembourser/route.ts` refund Stripe idempotent, 20-226).
- **Manques** : back-office admin consolidé commandes/revenus (API existe `/api/store/commandes/*` mais pas de page admin listant commandes/revenus/remboursements ; grep `src/app/modules/commandes` absent, pages store = catalogue/panier/proposer/slug). Tableau de bord auteur (revenus, versements). Gestion des litiges/factures store.

### 2.7 Comptabilité
- **Ce qui existe** : Grand Livre append-only (comptes/écritures/lignes/prorata/idempotence, schema-metier:1096-1195) ; API comptes+écritures+validation+prorata (`/api/comptabilite/*`) ; UI `/comptabilite` (liste/filtre/validation) ; export FEC (`/api/export-fec`, `/export-fec/page.tsx:1-40`).
- **Manques** : UI de **saisie** d’écriture comptable guidée (l’API POST écriture existe avec idempotence `comptabilite/ecritures/route.ts:39`, mais la page compta est orientée consultation/validation — à confirmer finement ; pas de formulaire “nouvelle écriture” évident). Rapprochement comptable ↔ opérations métier automatique plus riche (écritures d’origine existent : paiement/cotisation/don/mouvement/manuel). Gestion périodes/clôture, journaux paramétrables UI, balance/Grand livre imprimable, lettrage, TVA déclarative.

### 2.8 Paiements / remboursements
- **Ce qui existe** : remboursement **store module** réel Stripe (`store/commandes/[id]/rembourser/route.ts`).
- **Manques** : remboursement **billets** (aucune route ; annulation ≠ remboursement Stripe) ; remboursement/avoir **dons** ; lien paiement → écriture de contrepassation ; état remboursé sur billet/don. (R19 : Eventgroove cite refund/transfer rules comme feature ticketing.)

### 2.9 Questionnaires
- **Ce qui existe** : builder (types question), publication, réponses, page statistiques (`/questionnaires/[id]/statistiques`), réponse publique `/repondre/[id]`.
- **Manques** : export CSV/Excel des réponses, analyse croisée/filtres avancés, envoi ciblé par segment (contacts/adhérents), anonymisation réponses, logique conditionnelle (saut de questions), modèles enrichis.

### 2.10 Vitrine / portfolio
- **Ce qui existe** : pages publiques (CRUD + upload + renouveler + expiration palier gratuit, schema-metier:474-489), traductions nocturnes, vitrine infos/événements, widget embarquable (`/widget`, frame autorisée next.config), domaine/SEO basique.
- **Manques** : SEO avancé (meta/OG/sitemap/slug propre par page publique — `pagesPubliques` n’a pas de slug, seulement id/titre, 474-489), multi-pages structurées/menu, brouillon/preview, analytics vues (pas de compteur), formulaire contact/lead, billetterie intégrée plus riche (prix libre aujourd’hui).

### 2.11 Support / SAV
- **Ce qui existe** : tickets + messages (registre), statuts ouvert/en_cours/resolu/ferme + priorité (schema:41-57,196-223), quota tickets (`/api/sav/quota`).
- **Manques** : SLA (délais, escalade), catégories, pièces jointes, affectation agent, macros/réponses type, satisfaction post-résolution, lien vers entité métier.

### 2.12 Communauté / modération
- **Ce qui existe** : contributions (module/questionnaire) soumission→publication→suspension, signalements, modération, comptes contributeurs séparés (schema:483-569), UI complète.
- **Manques** : versioning riche du contenu partagé, commentaires/évaluation, modération par règles/auto (rate-limit signalements basique à confirmer), statistiques d’usage réelles (vues compteur simple 546).

### 2.13 Pilotage / KPI
- **Ce qui existe** : `/pilotage` (tableauBord MATRICE 17-21), stats questionnaires, agrégats DB.
- **Manques (à confronter au code page pilotage)** : KPI billetterie (taux remplissage, CA, no-show scan), funnel conversion vitrine→achat, CA dons/cotisations par période, prévision trésorerie visuelle (runway IA existe en outil mais pas dashboard dédié), exports KPI, alertes configurables. (R19 Daxko/Awi : reporting ventes/présence/revenus alimentant finance sans export manuel.)

### 2.14 IA copilote
- **Ce qui fait concrètement** : endpoint POST `/api/copilote/question` (`src/app/api/copilote/question/route.ts:24-91`) protégé par droit `copiloteIa:lecture`, commutateur org (`parametresIa`, `copiloteIaEstActif`), journalise chaque question (succès/erreur/refus) dans `journalIa` (schema-metier:899-908) avec outils appelés + durée ; appelle `poserQuestionCopilote` (Ollama client) avec outils MCP déterministes (`src/lib/ia/outils.ts` : `calculerRunwayTresorerie`, etc., calculs financiers faits par code, pas par le LLM ; requêtes DB dans `src/lib/ia/requetes.ts`). Réglage UI `/parametres-ia`.
- **Manques** : actions assistées (création brouillon, rappel) — volontairement absent (lecture seule/outil), mais pas d’aide contextuelle par écran, pas de résumé automatique périodique, pas de sources/citations structurées dans UI, dépendance Ollama locale (dégradation 502 propre). Périmètre outils étroit (trésorerie/quelques agrégats).

### 2.15 API publique / intégrations
- **Ce qui existe** : 6 scopes fermés (`api-publique-scopes.ts:7-14` : evenements lecture/écriture, lieux lecture, billets lecture/écriture, contacts lecture) ; v1 endpoints + docs OpenAPI ; jetons Ed25519 signés registre, jti persisté (schema:251-276) ; webhooks sortants API (abonnements CRUD + dispatch).
- **Manques** : scopes pour dons/cotisations/paiements/mouvements/adherents (besoins connecteurs compta/CRM), webhooks UI de gestion (API seule), pagination/filtrage/rate-limit documentés côté public, versionnement d’API au-delà de v1, sandbox clés de test.

### 2.16 Notifications (couverture par événement métier)
- **Ce qui existe** : push PWA `notifier()` sur catégories `financier`/`billetterie` (`src/lib/push.ts`) utilisé pour billetterie (anti-surreservation 133/208) + création billet/événement/échéance (`rg notifier(` => `evenements/route.ts:77`, `echeances/route.ts:41`, `billets/route.ts:76`). WhatsApp groupe (`src/lib/whatsapp.ts:106-140`) sur 3 déclencheurs : paiement sans facture, ticket support ouvert, relance prospection bloquée (schema-metier:723-739). Emails prospection (`email-prospection.ts`) et Brevo (quota/réservation) pour campagnes.
- **Manques** : confirmation d’inscription/billet émis (email), rappel J-1 événement, notification “paiement reçu/don reçu”, rappel cotisation/adhésion expirée, notification remboursement, préférences granulaires par canal (push seul a préférences financier/billetterie, 862-868), journal des notifications envoyées.

### 2.17 WhatsApp
- **Ce qui fait** : canal de notification d’équipe vers groupes (pas d’envoi individuel) ; déclencheurs limités à 3 cas (`whatsappGroupes` colonnes 723-739, `whatsapp.ts` mapping 115-120). Pas de conversation entrante, pas de template métier, pas de lien commande.
- **Manque** : couverture événementielle (rappel événement, confirmation billet) et intégration bidirectionnelle (hors scope actuel par conception D-WA1..D-WA5).

### 2.18 Sécurité / conformité fonctionnelle (lacunes UX)
- **Audit log** append-only existe (schema-audit) mais **aucune UI de consultation**.
- **Webhooks abonnements** gérables API seulement (MATRICE admin existe) — pas d’écran.
- **Anonymisation contact** existe (API) mais pas de flux RGPD global (registre traitements/export personne centralisé).

## 3. Synthèse GAP-1

### 3.1 Matrice (résumé domaine × couverture)

| Domaine | Couverture | Écart principal |
|---|---|---|
| Événements | API+UI | pas récurrence, pas multi-séances/multi-lieux, cycle de vie simple |
| Billets/billetterie | Partiel | **prix libre, pas de types/tarifs/quantité/promo, pas remboursement billet** |
| Dons | API+UI basique | pas campagnes, pas reçu fiscal, pas récurrence |
| Adhérents/cotisations | API+UI | pas renouvellement/relances auto, pas statut expiré |
| Financements | API+UI basique | suivi dossier/jalons absent |
| Store | API+UI (client) | back-office admin commandes/revenus absent |
| Comptabilité | API+UI (consult/valider/FEC) | saisie guidée UI limitée, clôture/balance/lettrage absents |
| Paiements/remboursements | Partiel | remboursements billets/dons absents (store seul) |
| Questionnaires | API+UI | export réponses/conditionnel/envoi ciblé absents |
| Vitrine | API+UI | SEO/slug/analytics/contact form absents |
| Support | API+UI | SLA/affectation/KB absents |
| Prospection | API+UI | automatisation réelle limitée, pas pipeline CRM |
| Notifications | Partiel | confirmations/rappels J-1/cotisation absents, couverture événementielle faible |
| IA copilote | MVP | périmètre outils étroit, pas d’actions assistées (by design) |
| API publique | Partiel | 6 scopes CRUD seulement, webhooks sans UI |
| Webhooks sortants | API seule | aucune UI de gestion |
| Audit | Infra seule | aucune UI consultation |

### 3.2 Top 15 « ce qui manque » (candidats v1.2) — classés Impact × Effort

Échelle effort (cf. `docs/eta-matrice-calibration.md`) : **S** = petit (≈0.5–2 j agent, 1-3 fichiers/modules), **M** = moyen (≈3-5 j), **L** = chantier (≥1-2 semaines, transverse). Impact = valeur métier directe (perte revenu/conformité/usage quotidien).

| # | Manque (candidat v1.2) | Impact | Effort | Preuve existant (fichier:ligne) | Nature du manque | Proposition (1 ligne) |
|---|---|---:|:---:|---|---|---|
| 1 | **Grille tarifaire billets (types/prix fixes) + quantité** (remplacer prix libre) | H | M | `src/app/vitrine/evenements/[id]/bouton-achat.tsx:25-34,69-80` (prix libre saisi) ; `src/app/api/public/billetterie/[evenementId]/checkout/route.ts:15-22,124-137` (prix positif libre, quantity=1) ; `src/db/schema-metier.ts:228-245` (billet sans type) | Logique métier + modèle + UI/API | Ajouter table `tarifs_billets` (evenementId, libellé, prix, quota) + choisir tarif/quantité côté vitrine et checkout. |
| 2 | **Codes promo / remises billetterie** | H | M | Aucun champ promo (schema-metier billets 228-245 ; checkout 15-22) | Logique métier + modèle + API/UI | Table `codes_promo` (type %, montant, validité, usages) appliquée au checkout Stripe. |
| 3 | **Remboursement billet (Stripe refund + statut)** | H | M | Remboursement existe seulement store : `src/app/api/store/commandes/[id]/rembourser/route.ts:20-226` ; aucun `rembourser` billets/dons (`rg` = 0) ; billet a `statut` simple (244) | Logique métier + API + UI | Route POST `/api/billets/[id]/rembourser` (refund Stripe idempotent) + statut `rembourse` + écriture comptable contrepassation. |
| 4 | **Confirmation billet / notification post-paiement (email + push)** | H | S | Notifications push limitées billetterie/financier (`src/lib/billetterie-anti-surreservation.ts:133,208` ; `src/app/api/billets/route.ts:76`) ; pas de confirmation achat dédiée | Logique métier + intégration | À webhook `checkout.session.completed` billet : envoyer email confirmation + push « billet confirmé » (template Brevo). |
| 5 | **Rappel J-1 événement (email/push)** | M | S | Aucune planification rappel ; `notifier()` existe (`src/lib/push.ts`) mais pas de cron rappel | Logique métier + cron | Job cron quotidien : événements J+1 → push/email aux contacts/billets confirmés. |
| 6 | **Renouvellement/relance cotisations adhésion** | H | M | `cotisations` = annee/montant/datePaiement (schema-metier:361-370) ; `notifier()` ne cible pas cotisations (`rg notifier` sans cotisation) | Logique métier + cron + UI | Générer cotisation N+1 + relances impayés (email/push) + statut adhérent calculé. |
| 7 | **Campagnes de dons (objectif/progression) + reçu fiscal** | M | M | `dons` table minimale (374-381) ; checkout don montant libre (`src/app/api/public/dons/checkout/route.ts:8-16`) | Modèle + API + UI | Ajouter `campagnes_dons` (objectif, dates) + lien don→campagne + génération reçu PDF. |
| 8 | **Remboursement don (et traçabilité)** | M | S | Pas de route remboursement don ; store seul (`store/commandes/[id]/rembourser/route.ts`) | Logique métier + API | Route remboursement don (Stripe refund si session) + statut remboursé. |
| 9 | **Back-office admin commandes/revenus store** | M | S | API store commandes existe (`src/app/api/store/commandes/*`) ; pas de page admin (pas de `src/app/modules/commandes/page.tsx`) | UI absente | Page admin liste commandes/abonnements/revenus + actions remboursement/versement. |
| 10 | **UI gestion webhooks sortants** | M | S | MATRICE `webhooksAbonnements` admin (autorisation.ts:223-227) ; API CRUD `/api/webhooks/abonnements/*` ; aucune page (`rg parametres-webhooks src/app --glob page.tsx` = 0) | UI absente | Page `/parametres-webhooks` (liste/ajout/test/révocation, secret 1 fois). |
| 11 | **Saisie guidée d’écriture comptable en UI** | M | M | API POST écritures idempotent (`src/app/api/comptabilite/ecritures/route.ts:39`) + validation (`/ecritures/[id]/valider`) ; page compta = consultation (`src/app/comptabilite/page.tsx`) | UI absente (flux) | Formulaire « nouvelle écriture » (journal, lignes débit/crédit équilibrées) branché sur POST existant. |
| 12 | **Export/analytique réponses questionnaires (CSV + filtres)** | M | S | Stats existent (`/api/questionnaires/[id]/statistiques`, page statistiques) ; pas d’export réponses | UI/API absente | Endpoint export CSV réponses + bouton sur page statistiques. |
| 13 | **Récurrence événements (séries)** | M | M | `evenements` = 1 date/1 lieu (schema-metier:147-172) ; `echeances.recurrence` existe (335) mais pas côté événements | Modèle + logique + UI | Générer occurrences (RRULE simple) ou table `evenements_occurrences` liée. |
| 14 | **SEO/slug vitrine + analytics basiques** | M | S | `pagesPubliques` sans slug (schema-metier:474-489) ; vitrine routes par id | Modèle + UI | Ajouter `slug` unique pages publiques + meta OG + compteur vues. |
| 15 | **Scopes API publique étendus (dons/cotisations/paiements) + webhooks doc** | M | S | Scopes fermés à 6 (`src/lib/api-publique-scopes.ts:7-14`) ; webhooks abonnements existent côté API | Contrat API | Étendre `SCOPES_API_PUBLIQUE` + OpenAPI pour connecteurs compta/CRM (lecture d’abord). |

### 3.3 Quick wins (S, impact H/M) — à faire en premier
- **#4** Confirmation billet post-paiement (email/push) — réutilise notifier + Brevo.
- **#5** Rappel J-1 événement (cron + notifier).
- **#8** Remboursement don (copie du pattern store/commande, plus simple).
- **#9** Back-office commandes/revenus store (UI sur API existante).
- **#10** UI webhooks sortants (UI sur API/MATRICE existante).
- **#12** Export CSV réponses questionnaires.
- **#14** Slug/SEO basique pages publiques.
- **#15** Extension scopes API publique (lecture) + doc.

### 3.4 Chantiers (L / M lourds) — planifier
- **#1+#2** Refonte billetterie (tarifs/types/quantité/promo) — **M/L** (modèle + checkout + webhook + vitrine + admin). Priorité #1 car le **prix libre** est une faiblesse métier/comptable.
- **#3** Remboursement billet bout-en-bout (Stripe + compta + statuts) — **M**.
- **#6** Cycle adhésion (renouvellement/relances/statut) — **M**.
- **#7** Campagnes dons + reçus fiscaux — **M** (reçu = PDF + conformité).
- **#11** Saisie comptable guidée — **M** (UX sensible, équilibre débit/crédit).
- **#13** Récurrence événements — **M** (modèle occurrences + UI).

### 3.5 Non-recommandé / à cadrer (risque > valeur immédiate)
- Réécriture billetterie type « plateforme ticketing » complète (sièges/plan de salle) : L+, hors cœur ERP associatif actuel.
- WhatsApp bidirectionnel/marketing : contrainte Meta/opt-in (déjà noté D-WA5) ; garder notification équipe.
- Actions IA autonomes en écriture : contraire au garde-fou actuel (calculs/outils déterministes, journalisation) — conserver lecture assistée.

## 4. Écarts « déjà signalés mais résolus » (vérification état actuel)
- RSI12c signalait comme P0 absents : configuration-initiale, diffusion-plateformes, comptabilité UI, dons [id], parametres-ia — **tous présents** aujourd’hui (pages vérifiées). Ne pas les replanifier.
- Webhooks abonnements : API+MATRICE OK mais **toujours sans UI** (confirmé). 
- Dons : CRUD UI maintenant présent (liste/nouveau/[id]) — le manque est fonctionnel (campagnes/reçu/remboursement), plus « absence d’écran ».

## 5. Limites
- Audit statique (pas d’exécution, pas de vérification webhook Stripe bout-en-bout en runtime, pas de DB). 
- Certaines capacités peuvent exister partiellement dans composants non parcourus exhaustivement ; les constats s’appuient sur routes/schémas/pages/grep.
- L’effort est une estimation S/M/L (matrice ETA) ; pas un chiffrage devis.

## 6. ETA (E7)
- `ETA_decl=[45,80]` min (fourchette demandée). 
- `reel≈70` min (lecture schémas+MATRICE+172 routes+117 pages+fichiers clés+R19 web+2 docs). 
- `écart = (70-80)/80 = -12.5%` vs borne probable (dans fourchette ; sous la probable). 
- Incertitude principale : vérification exhaustive de tous les écrans (échantillonnage ciblé sur domaines demandés).
