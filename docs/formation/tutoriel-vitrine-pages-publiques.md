# Tutoriel : Vitrine & Pages publiques — Publier des actualités, gérer la vitrine portfolio, intégrer le widget

> **Objectif** : Créer et publier des pages publiques (actualités), configurer la page d'informations de la structure, activer l'option portfolio (événements à venir), intégrer l'encadré `/widget` sur un site tiers.

---

## Prérequis

| Élément | Détail |
|---------|--------|
| **Rôle requis** | `administrateur` ou `gestionnaire` (droits `pagesPubliques:ecriture`, `vitrineInformations:ecriture`) |
| **Option Portfolio vitrine** | Payante (10 €/mois, suivie côté registre central `options_abonnement.portfolio_vitrine`). Sans elle : `/vitrine/evenements` et `/vitrine/informations` renvoient 404. |
| **Plafonds par palier** (injectés à l'installation via `scripts/provisionner-client.sh`) : `PLAFOND_PAGES_PUBLIQUES` (nb max, absent = illimité), `PAGES_PUBLIQUES_MAX_PHOTOS` (photos/page, défaut 1), `PAGES_PUBLIQUES_MAX_MO` (taille max, 1 Mo palier gratuit), `PAGES_PUBLIQUES_EXPIRATION_JOURS` (365 = 1 an, gratuit seulement). |
| **Accès** | Barre de navigation → **Pages publiques** + **Paramètres vitrine** |

---

## Étapes pas-à-pas

### 1. Créer une page publique (actualité) — `/pages-publiques/nouveau`
- Cliquer **Nouvelle page**.
- Formulaire :
  | Champ | Type | Obligatoire | Notes |
  |-------|------|-------------|-------|
  | **Titre** | texte | Oui | Affiché dans la liste `/vitrine` et en `<h1>` sur la page détail. |
  | **Date (optionnelle)** | date | Non | Date de l'actualité (tri décroissant sur `/vitrine`). |
  | **Contenu** | textarea | Oui | **Syntaxe minimale** : `**gras**`, `*italique*`, lignes commençant par `- ` → liste à puces. **Tout le texte est échappé** avant rendu → aucune injection HTML/JS possible. |
  | **Photos** | composant `SelecteurPhotos` | Non | Upload réel (jpeg/png/webp/gif) → stocké volume `uploads_data` → servi `/uploads/...` OU URL externe http(s) validée. Max `PAGES_PUBLIQUES_MAX_PHOTOS` par page (défaut 1). Taille max `PAGES_PUBLIQUES_MAX_MO` (1 Mo gratuit). |
  | **Publiée (visible des visiteurs)** | case | Oui (défaut cochée) | Si décochée = brouillon, invisible sur `/vitrine` et `/widget`. |
- Cliquer **Créer** → redirection vers `/pages-publiques`.

> **Aperçu temps réel** : sous le formulaire, un encart « Aperçu » montre le rendu HTML (`rendreTexteRiche`) avant soumission.

### 2. Gérer les pages publiques — `/pages-publiques`
- Tableau : **Titre**, **Date**, **Publiée** (Oui/Non), **Expire le** (date ou « jamais »).
- **Expiration (palier gratuit uniquement)** : à la création, `expireLe = createdAt + 365 jours` (configurable via `PAGES_PUBLIQUES_EXPIRATION_JOURS`). Passé ce délai : page masquée sur `/vitrine` jusqu'à renouvellement.
- **Renouvellement** (si expirée ou pour prolonger) :
  - Dans la fiche page (`/pages-publiques/[id]`) → bouton **Renouveler**.
  - **Sans Stripe** : prolongation gratuite d'un an (clic unique).
  - **Avec Stripe** (`STRIPE_SECRET_KEY` + `STRIPE_RENOUVELLEMENT_MONTANT_CENTIMES=500` + webhook) : ouvre **Stripe Checkout** 5 € → prolongation effective à la confirmation (`checkout.session.completed` sur `/api/stripe/webhook`).
  - Statuts affichés dans la fiche : `renouvellement=en_cours` / `annule`.

### 3. Configurer la page « Informations » vitrine — `/parametres-vitrine`
- Accessible même sans option Portfolio active (message d'avertissement si inactive).
- Formulaire (édition unique, une seule ligne `vitrineInformations`) :
  | Champ | Type | Notes |
  |-------|------|-------|
  | **Présentation** | textarea (riche) | Même syntaxe que pages publiques (`**gras**`, `*italique*`, `- liste`). |
  | **Adresse** | texte | Affichée sur `/vitrine/informations`. |
  | **E-mail de contact** | email | Lien `mailto:` sur la page publique. |
  | **Téléphone** | texte | Affiché tel quel. |
  | **Horaires** | textarea | Ex. « Lun-Ven 9h-18h » ; syntaxe riche possible. |
- Cliquer **Enregistrer** → visible sur `/vitrine/informations` (si Portfolio actif).

### 4. Activer / vérifier l'option Portfolio vitrine
- **Côté registre central** : table `options_abonnement` → ligne `portfolio_vitrine: true` pour le `client_id`.
- **Côté conteneur client** : vérification non bloquante (D13) via `GET /api/licence/verifier?clientId=...` (cache 5 min, repli sur `VITRINE_PORTFOLIO_ACTIVE` local).
- **Si active** : deux routes publiques supplémentaires :
  - `/vitrine/evenements` → événements à venir (non archivés, non annulés, date ≥ aujourd'hui), triés par date. Champs : date, nom, lieu (nom + ville). **Noms non traduits** (noms propres).
  - `/vitrine/informations` → contenu de `vitrineInformations` + adresse, téléphone, email, horaires.
- **Traduction automatique** (DeepL, cron 3h/nuit) : si `DEEPL_API_KEY` + `VITRINE_LANGUES_CIBLES` (ex. `en,de`) → titres/contenus traduits stockés dans `pages_publiques_traductions` / `vitrine_informations_traductions`. Sélecteur de langue (FR + cibles) sur chaque page publique (`?lang=xx`), sauf `/widget` (langue via URL iframe).

### 5. Intégrer le widget sur un site tiers — `/widget`
- Page **Pages publiques** (`/pages-publiques`) → section « Encadré intégrable sur votre site existant » → code `<iframe>` affiché :
```html
<iframe src="https://<sous-domaine>.midaserp.com/widget"
        title="Actualités et prochaines dates"
        style="width:100%;max-width:400px;border:0"
        loading="lazy"></iframe>
```
- **Seule page exemptée** de `X-Frame-Options: DENY` (voir `next.config.ts`) → conçue pour être embarquée.
- Contenu : prochaines dates (depuis événements) + dernières actualités (pages publiques publiées, non expirées).
- **Langue** : via `?lang=xx` dans l'URL de l'iframe (ex. `src=".../widget?lang=en"`).
- **Badge « Fait avec MIDAS ERP »** : affiché en pied de vitrine et widget. Masquable sur Pro/Custom via variable `MASQUER_BADGE_MIDASERP=true` (gratuit : toujours affiché).

---

## Tableau de correspondance écran / action

| Écran (URL) | Action principale | Rôle minimal | Public / Privé |
|-------------|-------------------|--------------|----------------|
| `/pages-publiques` | Lister, créer, voir expiration | `pagesPubliques:lecture` | Privé (admin/gestionnaire) |
| `/pages-publiques/nouveau` | Créer page (titre, date, contenu riche, photos) | `pagesPubliques:ecriture` | Privé |
| `/pages-publiques/[id]` | Modifier, supprimer, renouveler (Stripe) | `pagesPubliques:ecriture` / `suppression` (admin seul) | Privé |
| `/parametres-vitrine` | Configurer infos structure (texte, adresse, email, tel, horaires) | `vitrineInformations:ecriture` | Privé |
| `/vitrine` | Liste actualités publiées, non expirées | — | **Public** (sans connexion) |
| `/vitrine/[id]` | Détail page publique (contenu riche, photos, traduction) | — | **Public** |
| `/vitrine/evenements` | Événements à venir (option Portfolio) | — | **Public** (404 si option inactive) |
| `/vitrine/informations` | Infos structure (option Portfolio) | — | **Public** (404 si option inactive) |
| `/widget` | Encadré intégrable (iframe) | — | **Public** (iframe) |
| `/repondre/[id]` | Répondre questionnaire public | — | **Public** |

---

## Résultat attendu

- Pages publiques créées, publiées, visibles sur `/vitrine` (tri date décroissante).
- Photos uploadées ou URLs externes validées (http/https only, pas de `javascript:`).
- Expiration gérée : page masquée après 1 an (gratuit) → renouvellement 1 clic ou 5 € Stripe.
- Page Informations renseignée → visible sur `/vitrine/informations` (Portfolio actif).
- Événements à venir publiés automatiquement sur `/vitrine/evenements` (Portfolio actif).
- Widget `<iframe>` copié-collé sur site tiers → affiche actus + dates.
- Traduction automatique nuit (DeepL) → sélecteur langue FR/EN/DE… sur pages publiques.

---

## Erreurs courantes + solutions

| Symptôme | Cause probable | Solution |
|----------|----------------|----------|
| « Impossible de créer la page » / 400 | Plafond `PLAFOND_PAGES_PUBLIQUES` atteint (ex. 3 au palier Essentiel) | Upgrader le palier (Pro/Custom) ou supprimer d'anciennes pages. |
| Upload photo refusé | Fichier > `PAGES_PUBLIQUES_MAX_MO` (1 Mo gratuit) OU format non supporté | Compresser l'image ; formats acceptés : jpeg, png, webp, gif. |
| Page non visible sur `/vitrine` | Non publiée (`publie: false`) OU expirée (`expireLe` passé) | Cocher « Publiée » ; si expirée → bouton « Renouveler » dans fiche. |
| `/vitrine/evenements` → 404 | Option Portfolio non active | Vérifier `options_abonnement.portfolio_vitrine` côté registre OU `VITRINE_PORTFOLIO_ACTIVE=true` en local. |
| Traduction non affichée | `DEEPL_API_KEY` absente OU cron non exécuté (3h) | Configurer `DEEPL_API_KEY` + `VITRINE_LANGUES_CIBLES` ; attendre cron ou relancer manuellement `npx tsx scripts/traduire-vitrine.ts`. |
| Widget ne s'affiche pas sur site tiers | `X-Frame-Options: DENY` sur autre page | Utiliser **uniquement** `/widget` (seule page autorisée en iframe). |
| Badge MIDAS ERP visible alors qu'on veut le masquer | Palier Gratuit/Essentiel (badge obligatoire) | Passer au palier Pro/Custom + `MASQUER_BADGE_MIDASERP=true`. |

---

## Pour aller plus loin

- **SEO / métadonnées** : pas de balises `<meta>` personnalisables par page (volontairement minimaliste). Pour un site complet, utiliser le site principal de la structure + widget pour l'actualité.
- **Analytics** : pas de suivi intégré (Matomo/GA non inclus). Ajouter via script tiers dans le `<head>` du site principal, pas dans la vitrine MIDAS.
- **Personnalisation CSS** : pas de thème par client. Le widget hérite du CSS global (`globals.css`) — pour un style propre, héberger le widget sur un sous-domaine dédié et styler l'iframe via CSS parent (limité).
- **API publique** : scope `pagesPubliques:lecture` **non exposé** en v1 — lecture seule via `/vitrine` publique.
- **Sauvegarde** : photos pages publiques incluses dans la sauvegarde chiffrée quotidienne (volume `uploads_data` + `age` + S3).