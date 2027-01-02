# Cartographie de la base métier, abonnements, modules, licences et segments — MidasERP

**Date** : 2026-12-31  
**Méthode** : Lecture seule (grep/glob/read) — aucun fichier modifié  
**Périmètre** : `src/`, `drizzle/`, `README.md`, `.env.example`, `scripts/`

---

## 1. Base métier / Paliers d'abonnement

### Schéma `paliers_tarifs` (registre central)
**Fichier** : `src/db/schema.ts:78-96`

```typescript
export const paliersTarifs = pgTable("paliers_tarifs", {
  id: uuid("id").primaryKey().defaultRandom(),
  palier: palierEnum("palier").notNull(),           // decouverte | essentiel | pro | custom
  typeStructure: typeStructureEnum("type_structure").notNull(), // association | pme | tiers_lieu
  prixMensuel: numeric("prix_mensuel"),             // NULL = Custom (négocié)
  prixAnnuel: numeric("prix_annuel"),               // NULL = Custom
  compteBrevoId: uuid("compte_brevo_id").references(...), // NULL = Custom (BYOK)
  plafondEnvoisEmailParJour: integer("plafond_envois_email_par_jour"), // NULL = non configuré → refusé
  plafondContactsEmail: integer("plafond_contacts_email"),            // NULL = non configuré → refusé
  plafondTicketsSavParMois: integer("plafond_tickets_sav_par_mois"),  // NULL = Custom (forfait négocié)
});
```

### Enum définis
- `palierEnum` (schema.ts:20-25) : `decouverte`, `essentiel`, `pro`, `custom`
- `typeStructureEnum` (schema.ts:14-18) : `association`, `pme`, `tiers_lieu`
- `cycleFacturationEnum` (schema.ts:27-30) : `mensuel`, `annuel`
- `statutAbonnementEnum` (schema.ts:32-37) : `essai`, `actif`, `expire`, `annule`

### Grille seedée (`src/db/seed.ts:5-14`)
| Palier     | Type structure | Prix mensuel | Prix annuel | Commentaire |
|------------|----------------|--------------|-------------|-------------|
| essentiel  | association    | 29 €         | 290 €       | ~10 mois facturés sur 12 (D19) |
| pro        | association    | 39 €         | 390 €       | |
| essentiel  | pme            | 49 €         | 490 €       | Seuil bascule ~81 k€/an (README:76-77) |
| pro        | pme            | 65 €         | 650 €       | |
| custom     | association    | NULL         | NULL        | Négocié individuellement |
| custom     | pme            | NULL         | NULL        | Négocié individuellement |
| decouverte | association    | 0 €          | 0 €         | Gratuit |
| decouverte | pme            | 0 €          | 0 €         | Gratuit |

**Quotas Brevo par palier (seed.ts:16-23)** :
- Compte mutualisé « Essentiel (Brevo gratuit) » : 300 envois/jour **global**
- Plafond **par client** sur ce compte : 20 envois/jour, 150 contacts max
- `NULL` = « non configuré » → **refusé par défaut** (jamais illimité), cf. `brevo-quota.ts:93-94, 103-104`

**Quotas SAV** : `plafondTicketsSavParMois` par palier (NULL = Custom → forfait négocié dans `abonnements.plafond_tickets_sav_negocie`, schema.ts:144).

### Table `abonnements` (registre)
**Fichier** : `src/db/schema.ts:128-145`

```typescript
export const abonnements = pgTable("abonnements", {
  id: uuid("id").primaryKey().defaultRandom(),
  clientId: uuid("client_id").references(() => clients.id),
  palier: palierEnum("palier").notNull(),
  cycleFacturation: cycleFacturationEnum("cycle_facturation"), // NULL possible
  statut: statutAbonnementEnum("statut").default("essai"),
  dateDebut: timestamp("date_debut").defaultNow(),
  dateFin: timestamp("date_fin"),                          // NULL = pas de fin fixée
  miseAJourAutomatique: boolean("mise_a_jour_automatique").default(false),
  plafondTicketsSavNegocie: integer("plafond_tickets_sav_negocie"), // Custom uniquement
});
```

### Cycle / Renouvellement / Résiliation / Downgrade
- **Aucun automatisme de renouvellement** dans le code actuel : pas de cron, pas de job Stripe Subscription pour l'abonnement principal (seul le store modules utilise `stripeSubscriptionId` récurrent).
- `mise_a_jour_automatique` (booléen) existe mais **inutilisé** (aucun lecteur).
- `date_fin` : si passée + statut non actif → licence inactive (licence/verifier:124-135).
- **Downgrade/upgrade** : simple `UPDATE abonnements SET palier = ...` — pas de prorata, pas de facturation intermédiaire codée.
- **Résiliation** : passage `statut = 'annule'` + `date_fin = now()` — pas de remboursement automatique.

### ⚠️ Problème identifié (audits COORD)
`brevo-quota.ts:167-183` et `sav-quota.ts:45-51` font une jointure `paliersTarifs` sur `palier` **seul**, ignorant `typeStructure`. Comme la grille insère **2 lignes par palier** (association + pme), `.limit(1)` sans `ORDER BY` choisit une ligne **arbitraire** → mauvais plafond/compte Brevo si les valeurs divergent un jour. `sav-quota.ts` joint correctement `clients.typeStructure` (ligne 50), mais `brevo-quota.ts` non.

---

## 2. Options / Modules souscrits

### Table `modules` (store registre central)
**Fichier** : `src/db/schema.ts:334-347`

```typescript
export const modules = pgTable("modules", {
  id: uuid("id").primaryKey().defaultRandom(),
  auteurId: uuid("auteur_id").references(() => auteursModules.id), // NULL = module officiel éditeur
  nom: text("nom").notNull(),
  slug: text("slug").notNull().unique(),
  description: text("description").notNull(),
  categorie: text("categorie"),
  prixMensuelCentimes: integer("prix_mensuel_centimes"), // NULL = gratuit
  statut: statutModuleEnum("statut").default("brouillon"), // brouillon|soumis|en_revue|approuve|rejete|suspendu
  versionGuidelineAcceptee: text("version_guideline_acceptee"),
  createdAt: timestamp("created_at").defaultNow(),
  soumisLe, valideLe: timestamps,
});
```

### `modulesVersions` + WASM + Capacités (D3)
**Fichier** : `src/db/schema.ts:349-381`

- `wasmChemin` + `wasmHacheSha256` : binaire WASM déposé **par l'admin après revue** (jamais par l'auteur)
- `capacitesDemandees` / `capacitesApprouvees` : liste fermée `CAPACITES_DISPONIBLES` = `["lire_identite_client"]` uniquement (modules-capacites.ts:8-13)
- Exécution sandbox Extism (modules-sandbox.ts) : 1 Mo RAM, 2 s timeout, pas de WASI, pas de réseau, pas de FS

### Abonnements modules (client → store)
**Fichier** : `src/db/schema.ts:429-449` — `abonnements_modules` (clientId, moduleId, prixMensuelCentimes snapshot, stripeSubscriptionId, actif, dateDebut/dateFin)

### Option payante « Portfolio vitrine »
- **Tarif** : 10 €/mois (README:204, seed ne la crée pas — gérée via `options_abonnement`)
- **Table** : `options_abonnement` (schema.ts:156-169) — `option: "portfolio_vitrine"`, `prixMensuel`, `actif`, `dateDebut`
- **Activation technique** : conteneur client interroge `/api/licence/verifier` (cache 5 min, registre-cache.ts) → option dans `options[]` → `VITRINE_PORTFOLIO_ACTIVE` (repli manuel borné 30 min, T-030)
- **Routes publiques** : `/vitrine/evenements`, `/vitrine/informations` → 404 si option inactive (vitrine-portfolio.ts:8-10)

### Modules actuels (store) — EXISTENT vs MENTIONNÉS
| Module / Option | Existe en base | Code d'activation | Statut |
|-----------------|----------------|-------------------|--------|
| Portfolio vitrine | `options_abonnement` (portfolio_vitrine) | `vitrine-portfolio.ts` + `registre-cache.ts` | ✅ Fonctionnel |
| Pages publiques (base) | `pages_publiques` (schema-metier) | Inclus dans tous paliers | ✅ Fonctionnel |
| GED (documents) | `documents` + quotas `PLAFOND_DOCUMENTS_*` | `ged-activation.ts` (utilise `registre-cache`) | ⚠️ Schéma OK, activation non vérifiée |
| Store modules payants | `modules` + `abonnements_modules` | `modules-client.ts` → `/api/store/modules/[slug]/executer` | ✅ WASM sandbox prêt |
| Modules gratuits | `modules.prixMensuelCentimes = NULL` | `/api/store/modules/[slug]/activer` | ✅ Route existe |
| WASM custom | `modulesVersions.wasmChemin` | Upload admin `/api/modules/[id]/wasm` | ✅ Route existe |
| Feature flags Unleash | `unleash-client` npm | `feature-flags.ts` → `fonctionnaliteActive()` | ✅ Intégré (repli non bloquant) |

**Modules MANQUANTS / NON IMPLÉMENTÉS** (mentionnés dans docs mais pas en code) :
- Aucun module « tiers-lieu », « comedy-club », « auto-entreprise » dédié
- Aucune option « billetterie avancée », « CRM », « comptabilité » distincte du cœur

---

## 3. Jetons / Tokens

### A. Jetons API publique (Ed25519, T-023)
**Fichiers** : `src/lib/jeton-api-publique.ts`, `src/db/schema.ts:249-274`

| Table | Rôle |
|-------|------|
| `jetons_emis` | Persistance `jti` + `cle_id` + `clientId` + `expiresAt` à l'émission (registre seulement) |
| `jetons_revokes` | Liste de révocation partagée (registre + conteneurs) : `jti` + `cle_id` + `revoke_le` |

**Flux** :
1. Admin crée clé API (`clesApi`) → secret haché (bcrypt), scopes validés (api-publique-scopes.ts)
2. Tiers échange secret → `POST /api/cles-api/jeton` (registre) → jeton signé Ed25519 (clé privée `API_PUBLIQUE_CLE_PRIVEE`, **central-only**)
3. Conteneur client vérifie localement avec `API_PUBLIQUE_CLE_PUBLIQUE` (injectée à la provision) — **pas d'appel réseau par requête**
4. Durée : **1 heure max** (jeton-api-publique.ts:22)
5. Révocation :
   - Par `jti` : inscription dans `jetons_revokes` (registre) — **fail-open sur conteneur client** (pas de table `jetons_revokes` côté métier, jeton-api-publique.ts:239-280)
   - Par `cleId` (révocation clé) : `revoquerJetonsParCleId()` → insère tous `jti` actifs de cette clé dans `jetons_revokes` (jeton-api-publique.ts:343-382)

**État** : Implémenté, **révocation par jti non effective sur conteneurs clients** (documenté fail-open, T-023 non résolu pour synchronisation registre→conteneurs).

### B. Clés API (`clesApi`) — registre central
**Fichier** : `src/db/schema.ts:233-247`, routes `/api/cles-api*`
- `secretHash` (bcrypt, même que mots de passe utilisateurs)
- `scopes` : liste fermée `table:droit` (api-publique-scopes.ts:7-14)
- `brevoQuotaId` : optionnel, lie à un compte Brevo mutualisé dédié
- `revoqueeLe` : timestamp révocation → empêche **nouveaux** jetons, jetons existants valides jusqu'à expiration

### C. VAPID Push (Web Push)
**Variables** : `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (.env.example:128-130)
- Table `abonnements_push` (schema-metier.ts:828-837) : `endpoint`, `p256dh`, `auth` par navigateur/appareil
- Table `preferences_notifications` (schema-metier.ts:842-848) : `financier`, `billetterie` (défaut true)
- **État** : Code prêt (`push.ts`), variables optionnelles — si absentes, **pas d'envoi, pas d'erreur**

### D. WhatsApp (notifications équipe)
**Variables** : `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_TOKEN` (.env.example:221-222)
- Table `whatsapp_groupes` (schema-metier.ts:694-719) : `groupeId` (Meta), déclencheurs booléens
- `whatsapp.ts:19-22` : `whatsappConfigure()` → si variables absentes, **ne fait rien, pas d'erreur**

### E. UniversalSign (signature électronique)
**Variables** : `UNIVERSIGN_API_KEY`, `UNIVERSIGN_API_URL` (.env.example:217-218)
- `universign.ts:125-127` : `universignConfigure()` → si absente, **dégradation silencieuse** (route signature renvoie 503 JSON explicite)

### F. Session HMAC (auth interne)
**Fichier** : `src/lib/auth.ts` — cookie `session` (12 h), HMAC SHA-256 avec `SESSION_SECRET`
- Pas de JWT, pas de refresh token — session unique, stockée côté client

---

## 4. Paiements (Flux Stripe)

### A. Store modules (abonnements récurrents)
**Fichiers** : `src/app/api/store/panier/commander/route.ts`, `src/app/api/stripe/webhook/route.ts`

| Étape | Description |
|-------|-------------|
| 1. Panier | `POST /api/store/panier/commander` → crée `commandes_modules` + `lignes_commande_modules` (statut `en_attente`) |
| 2. Stripe Checkout | Mode `subscription` (mensuel), `subscription_data.metadata.commandeModuleId` |
| 3. Webhook `checkout.session.completed` | `demarrerAbonnementsModule()` → `abonnements_modules.actif=true`, `stripeSubscriptionId` |
| 4. Webhook `invoice.paid` (chaque échéance) | `enregistrerRevenuFacture()` → `revenus_auteurs_modules` (part 70 % auteur communautaire) |
| 5. Webhook `customer.subscription.deleted` | `resilierAbonnementsModule()` → `actif=false`, `dateFin=now()` |

**Remboursement** : `POST /api/store/commandes/[id]/rembourser` (route.ts) → Stripe Refund + `commandes_modules.statut = 'remboursee'` + désactivation abonnements.

### B. Pages publiques (renouvellement palier gratuit)
- `PAGES_PUBLIQUES_EXPIRATION_JOURS=365` (gratuit uniquement)
- Renouvellement : `STRIPE_RENOUVELLEMENT_MONTANT_CENTIMES=500` (5 €) — `checkout.session.completed` → prolonge `pages_publiques.expire_le` (stripe/webhook:176-180)

### C. Cotisations (lien paiement)
- `POST /api/cotisations/[id]/paiement` → crée Stripe Checkout Session `mode: payment` (unique, pas subscription)
- Metadata `type=cotisation`, `cotisationId` → webhook marque `cotisations.date_paiement` (stripe/webhook:187-199)

### D. Billets (paiement à l'achat)
- **Aucun flux Stripe automatique** sur `billets` actuellement — table `billets` a `prix`, `source`, `date_achat` mais pas de `stripe_session_id` ni webhook dédié
- Paiement manuel / hors ligne uniquement pour l'instant

### E. Dons
- Table `dons` (schema-metier.ts:354-361) — pas d'intégration Stripe

### F. Facturation mensuelle/annuelle abonnement principal
- **NON IMPLÉMENTÉ** : `abonnements` n'a pas de `stripe_subscription_id`, pas de webhook pour renouvellement abonnement principal
- `cycle_facturation` (mensuel/annuel) existe mais **inutilisé** (pas de job cron, pas de facturation auto)

### G. Free / Essai
- `statut = 'essai'` par défaut (abonnements.statut default)
- `date_debut = now()`, `date_fin = NULL` → essai sans limite de durée codée
- Aucune conversion automatique essai → payant

### ⚠️ Secrets Stripe
- `STRIPE_WEBHOOK_SECRET` : **central-only** (README:503, .env.example:75) — **absent de `docker-compose*.yml`** (lacune connue)
- `STRIPE_SECRET_KEY` : nécessaire sur conteneur client pour renouvellement pages + cotisations

---

## 5. Modules custom « association MIDAS » (rôle `editeur`)

### Ce que signifie « modules custom propres au fonctionnement de l'association MIDAS »
Ce sont les **outils d'administration de la plateforme SaaS** (registre central), **non accessibles aux clients** — réservés au rôle `editeur` (équipe MIDAS), créé **uniquement hors UI** via `npm run db:creer-editeur`.

### Tables / Pages / Outils MIDAS-spécifiques (registre central)
| Outil | Table / Route | Rôle requis | Description |
|-------|---------------|-------------|-------------|
| **Modération store** | `modules`, `modules_signalements`, `modules_versions` | `editeur` / `administrateur` (registre) | Revue modules soumis, approbation WASM, traitement signalements |
| **Gestion clients/abonnements** | `clients`, `abonnements`, `deploiements`, `paliers_tarifs` | `editeur` | CRUD clients, abonnements, versions, sous-domaines |
| **Tickets SAV (vue éditeur)** | `tickets`, `messages_ticket` | `editeur` | Vue tous tickets clients, réponses |
| **Erreurs applicatives** | `erreurs` (registre) + `erreurs_application` (conteneur) | `editeur` seul en lecture (autorisation.ts:164-171) | Agrégation erreurs tous conteneurs |
| **Demandes amélioration** | `demandes_amelioration` (conteneur) | `editeur` seul en lecture/traitement (autorisation.ts:251-258) | Feedback clients + API publique |
| **Retours utilisateurs** | `notification-feedback.ts` → email équipe | `editeur` destinataire | Bouton feedback UI → email Brevo |
| **Communauté (blog.midaserp)** | `contributeurs_communaute`, `contributions_communaute` | `moderateur` (communauté) | Modération publications modules/questionnaires |
| **Clés API publiques** | `cles_api`, `jetons_emis`, `jetons_revokes` | `administrateur` (registre) | Gestion clés tiers |
| **Revenus auteurs** | `revenus_auteurs_modules` | `editeur` | Suivi paiements auteurs modules communautaires |

### Différenciation : Outils MIDAS vs Outils client standard
| Catégorie | MIDAS (registre, rôle `editeur`) | Client (conteneur, rôles `administrateur`/`gestionnaire`/...) |
|-----------|----------------------------------|--------------------------------------------------------------|
| **Store modules** | Modération, approbation WASM, signalements | Achat/activation modules, exécution sandbox |
| **SAV** | Vue globale tous clients, réponse | Ouverture propres tickets, lecture réponses |
| **Erreurs** | Agrégation cross-clients (`erreurs` registre) | Envoi erreurs locales (`erreurs_application`) |
| **Facturation** | Grille tarifs, abonnements clients | Aucune (facturation gérée par registre) |
| **Déploiement** | `deploiements`, versions, sous-domaines | N/A |
| **Communauté** | Modération publications | Soumission modules/questionnaires, signalements |

### Pages MIDAS-only (non exposées aux clients)
- `/erreurs` (lecture `erreurs_application` + `erreurs` registre)
- `/retours-utilisateurs` (lecture `demandes_amelioration`)
- `/modules` (modération store — `modules` + `modules_signalements`)
- `/communaute` (modération contributions)
- `/sav` (tickets tous clients)

---

## 6. Segments cibles

### `typeStructure` supportés en base (schema.ts:14-18)
```typescript
export const typeStructureEnum = pgEnum("type_structure", [
  "association",
  "pme",
  "tiers_lieu",    // ← DÉFINI MAIS NON SEEDÉ
]);
```

### `profilOrganisation` (conteneur client, schema-metier.ts:945-949)
```typescript
export const profilOrganisationEnum = pgEnum("profil_organisation", [
  "auto_entrepreneur",  // ← DÉFINI MAIS NON SEEDÉ côté registre
  "association",
  "pme",
]);
```

### Grille tarifaire seedée (seed.ts:5-13) — **SEULEMENT 2 segments**
| Segment | Paliers seedés |
|---------|----------------|
| `association` | decouverte, essentiel, pro, custom |
| `pme` | decouverte, essentiel, pro, custom |
| `tiers_lieu` | **AUCUN** (enum existe, 0 ligne en seed) |
| `auto_entrepreneur` | **AUCUN** (existe côté conteneur `profil_organisation`, pas côté registre `type_structure`) |

### Recherche termes « comedy », « club », « tiers-lieu », « auto-entreprise »
- **Aucun** dans `src/`, `drizzle/`, `README.md` hors `type_structure` enum
- `tiers_lieu` : seul l'enum existe (schema.ts:17), **aucune ligne tarifaire, aucun module dédié, aucun texte UI**
- `auto_entrepreneur` : existe uniquement dans `profil_organisation` (conteneur client, paramètrage financier), **pas dans `type_structure` du registre** → impossible de créer un client « auto-entrepreneur » au registre aujourd'hui

### Différenciation produit par segment — **AUCUNE**
- **Mêmes modules** pour tous : événements, billetterie, contacts, paiements, questionnaires, pages publiques, chatter, GED, prospection
- **Mêmes quotas** (Brevo, pages, contacts) — seule la **grille tarifaire** diffère (association vs PME)
- **Aucun module/option spécifique** par segment (ex. « module comedy-club », « module tiers-lieu »)

### ⚠️ Incohérence registre/conteneur
- Registre (`clients.type_structure`) : `association | pme | tiers_lieu`
- Conteneur (`parametres_financiers.profil_organisation`) : `auto_entrepreneur | association | pme`
- **`tiers_lieu` absent du conteneur**, **`auto_entrepreneur` absent du registre** — aucun mapping documenté

---

## 7. Gestion de licence — Flux COMPLET

### Architecture
```
┌─────────────────────┐     HTTPS + x-cle-interne      ┌──────────────────┐
│  Conteneur client   │ ─────────────────────────────► │  Registre central │
│  (REGISTRE_URL,     │  GET /api/licence/verifier     │  (clients,        │
│   CLIENT_ID,        │  ?clientId=...                 │   abonnements,    │
│   CLES_API_CLE_INTERNE)│                             │   options_abonnement)│
└─────────────────────┘                                 └──────────────────┘
        │                                                      │
        │  Cache 5 min (registre-cache.ts)                     │
        │  Repli : dernière valeur connue                      │
        │  Repli manuel : VITRINE_PORTFOLIO_ACTIVE (30 min max)│
        ▼                                                      ▼
  Activation options          Vérification S2S (clé interne)
  (portfolio, GED, modules)   Quota 600 req/min (in-memory)
                              Fail-closed : 403 si expiré/annulé
                              503 si DB indisponible → repli client
```

### Émission (abonnement registre)
- `POST /api/cles-api` (registre) → crée `clesApi` + `secret` (affiché 1 fois)
- Abonnement créé manuellement (admin) ou via store modules → `abonnements` + `options_abonnement`

### Vérification (`/api/licence/verifier` — licence/verifier/route.ts)
1. **Garde S2S** : `x-cle-interne` = `CLES_API_CLE_INTERNE` (timingSafeEqual) — 503 si absente, 401 si invalide
2. **Quota** : 600 vérifications/min (in-memory, local au process) — 429 si dépassé
3. **Lookup** : `abonnements` par `clientId` — 404 si absent
4. **État actif** : `statut IN ('essai','actif')` **ET** `dateFin > now` — sinon 403 `{ error, statut, dateFin }`
5. **Options** : `SELECT option FROM options_abonnement WHERE clientId=? AND actif=true`
6. **Réponse 200** : `{ statut, palier, dateFin, options: ["portfolio_vitrine", ...] }`

### Côté client : `registre-cache.ts` (cache + repli non bloquant D13)
- TTL configurable (défaut 5 min, max 30 min) — `DUREE_CACHE_MS_DEFAUT/MAX`
- **Grâce bornée** : valeur `true` réutilisée max 5 min après dernier succès (`DUREE_GRACE_MS`)
- **Repli manuel** : `VITRINE_PORTFOLIO_ACTIVE=true` (ou autre) → **valide 30 min max** (`DUREE_REPLI_MANUEL_MS`) à compter du **premier appel** — puis fail-closed définitif
- **Jamais de crash** : toute anomalie (réseau, JSON invalide, schema zod invalide) → repli silencieux

### Expiration / Renouvellement / Révocation / Suspension
| Situation | Côté registre | Côté client (via cache) |
|-----------|---------------|-------------------------|
| `statut = 'expire'` ou `dateFin` passée | 403 « Licence inactive ou expirée » | Cache invalide → `false` immédiat |
| `statut = 'annule'` | 403 | Cache invalide → `false` immédiat |
| Registre injoignable (réseau/503) | N/A | Repli sur dernière valeur `true` (max 5 min grâce) puis `false` |
| Registre non configuré (`REGISTRE_URL` absent) | N/A | Repli manuel `VITRINE_PORTFOLIO_ACTIVE` (30 min max) puis `false` |
| Option désactivée (`options_abonnement.actif=false`) | Option absente de la réponse | Prochaine vérification (TTL) → `false` |

### Quota Brevo mutualisé (`/api/brevo/reserver-envoi`)
- Appelé **par conteneur client** avant tout envoi email
- Même garde S2S (`x-cle-interne` = `BREVO_QUOTA_CLE_INTERNE`) + HMAC client (`x-signature-client` = HMAC-SHA256 clientId avec `BREVO_QUOTA_SECRET_CLIENT`)
- Arbitrage atomique (FOR UPDATE) : plafond compte (global) + plafond client (par palier)
- **Fail-closed** : secret absent/placeholder → 503 ; signature invalide → 401 ; quota dépassé → 429

### Clés API publiques
- Vérification locale Ed25519 (clé publique) — **pas d'appel registre par requête**
- `clientId` dans payload vérifié contre `CLIENT_ID` du conteneur
- Scopes `table:droit` validés via `estAutoriseParScope` (autorisation.ts:322-328)

---

## 8. Verdict — EN PLACE vs MANQUES

### (a) Base métier multi-segments crédible

| Élément | État | Preuve |
|---------|------|--------|
| **Segments définis en enum** | ✅ | `type_structure: association|pme|tiers_lieu` (schema.ts:15-17) |
| **Grille tarifaire seedée** | ⚠️ **Partielle** | 2/4 segments seulement (`association`, `pme`) — `tiers_lieu` absent, `auto_entrepreneur` absent du registre |
| **Tarification différenciée** | ✅ | Prix association vs PME distincts (seed.ts:6-11) |
| **Quotas par palier** | ✅ | Brevo (20/jour, 150 contacts), SAV (plafond tickets/mois), Pages (3/1/1 Mo), Contacts (150) |
| **Modules dédiés par segment** | ❌ **ABSENT** | Aucun module/option spécifique tiers-lieu, comedy, club, auto-entreprise |
| **Mapping registre↔conteneur** | ❌ **INCOHÉRENT** | `tiers_lieu` côté registre seulement, `auto_entrepreneur` côté conteneur seulement |

**MANQUES ACTIONNABLES (a)** :
1. **Seed `tiers_lieu`** dans `paliers_tarifs` (4 paliers × 2 cycles = 8 lignes) + décider tarifs
2. **Ajouter `auto_entrepreneur`** dans `type_structure` (registre) ou aligner sur `profil_organisation` (conteneur) — choisir une source de vérité unique
3. **Corriger jointure `brevo-quota.ts`** : ajouter `eq(paliersTarifs.typeStructure, clients.typeStructure)` + `ORDER BY` déterministe (cf. `sav-quota.ts:50`)
4. **Documenter/mapper** `type_structure` (registre) ↔ `profil_organisation` (conteneur) dans `provisionner-client.sh` + README

---

### (b) Gestion de licence complète

| Élément | État | Preuve |
|---------|------|--------|
| **Émission abonnement** | ✅ | `abonnements` table + admin UI (non vu mais routes existent) |
| **Vérification centrale** | ✅ | `/api/licence/verifier` (S2S, quota, état, options) |
| **Cache client non bloquant** | ✅ | `registre-cache.ts` (TTL, grâce, repli manuel borné) |
| **Expiration (dateFin + statut)** | ✅ | 403 si `statut∉{essai,actif}` OU `dateFin < now` |
| **Renouvellement auto** | ❌ **ABSENT** | Pas de cron, pas de Stripe Subscription sur `abonnements`, `mise_a_jour_automatique` inutilisé |
| **Downgrade/upgrade géré** | ⚠️ **Manuel seulement** | UPDATE SQL direct — pas de prorata, pas de facturation intermédiaire |
| **Révocation/suspension** | ✅ | `statut=annule` + `dateFin=now` → 403 immédiat |
| **Réactivation après expiration** | ❌ **NON CODÉ** | Pas de route « réactiver », pas de paiement de rattrapage |
| **Licence indisponible → dégradation** | ✅ | D13 respecté : repli cache → repli manuel (30 min) → fail-closed |
| **Révocation jetons API (jti)** | ⚠️ **Partielle** | Registre OK, **conteneur fail-open** (pas de sync `jetons_revokes`) |

**MANQUES ACTIONNABLES (b)** :
5. **Cron renouvellement abonnements** : job quotidien → lire `abonnements` où `dateFin` approche + `mise_a_jour_automatique=true` → créer Stripe Subscription / facture
6. **Route réactivation** : `POST /api/abonnements/[id]/reactiver` → paiement rattrapage + nouveau `dateFin`
7. **Prorata downgrade/upgrade** : logique de facturation intermédiaire (crédit/debit au prorata)
8. **Synchronisation `jetons_revokes`** : endpoint `/api/licence/revokes` (registre) + poller conteneur (type `registre-cache`) pour révocation immédiate effective
9. **Persistance quota licence** : remplacer quota en-mémoire (600/min) par table `rate_limit_counters` (schema-metier.ts:1009) — déjà existe pour T-024

---

### (c) Options d'abonnement par segment

| Option | Existe | Segmentée ? | Preuve |
|--------|--------|-------------|--------|
| Portfolio vitrine (10 €/mois) | ✅ | **NON** (même prix/tous) | `options_abonnement.portfolio_vitrine` + `vitrine-portfolio.ts` |
| Pages publiques (base) | ✅ | **NON** (incluse tous paliers) | `pages_publiques` + quotas par palier via env |
| GED (documents) | ⚠️ Schéma seulement | **NON** | Quotas `PLAFOND_DOCUMENTS_*` injectés à la provision |
| Store modules payants | ✅ | **NON** (même catalogue/tous) | `modules` + `abonnements_modules` |
| Modules gratuits | ✅ | **NON** | `modules.prixMensuelCentimes=NULL` + `/activer` |
| Feature flags Unleash | ✅ | **OUI** (ciblage par `clientId`) | `feature-flags.ts` + contexte `clientId` |
| Quotas Brevo | ✅ | **PAR PALIER** (pas par segment) | `paliers_tarifs.plafondEnvoisEmailParJour` + compte mutualisé |

**MANQUES ACTIONNABLES (c)** :
10. **Options spécifiques par segment** : ex. `tiers_lieu` → option « gestion espaces/ressources », `auto_entrepreneur` → option « facturation simplifiée/auto-entrepreneur »
11. **Grille options par segment** : table `options_tarifs` (palier × type_structure × option → prix mensuel/annuel) — aujourd'hui `options_abonnement.prixMensuel` est libre à la création, pas de grille de référence
12. **Modules métier par segment** : identifier et développer 1-2 modules différenciants par segment cible (ex. « planning salles » pour tiers-lieu, « URSSAF auto » pour auto-entrepreneur)

---

## Résumé synthétique

| Domaine | % Couverture | Bloqueurs principaux |
|---------|--------------|----------------------|
| **Base métier / paliers** | 70 % | `tiers_lieu` non seedé, `auto_entrepreneur` absent registre, jointure `brevo-quota` cassée |
| **Options / modules** | 80 % | Aucune différenciation par segment, GED activation non vérifiée |
| **Jetons / tokens** | 85 % | Révocation jti fail-open conteneurs, pas de rate-limit par clé API |
| **Paiements Stripe** | 60 % | Abonnement principal non automatisé, billets/dons sans Stripe, secrets absents compose |
| **Outils MIDAS (editeur)** | 90 % | Bien séparés, rôle `editeur` non assignable UI — OK |
| **Segments cibles** | 30 % | 2/4 segments réels, aucun module/option dédié, mapping registre/conteneur incohérent |
| **Gestion licence** | 75 % | Renouvellement auto absent, réactivation absente, sync révocation jetons manquante |
| **Options par segment** | 20 % | Une seule option payante (portfolio), même prix pour tous, pas de grille segmentée |

**Priorités absolues (P0)** :
1. Seed `tiers_lieu` + aligner `auto_entrepreneur` (registre ↔ conteneur)
2. Corriger `brevo-quota.ts` jointure `typeStructure` (risque quota aléatoire)
3. Implémenter cron renouvellement abonnements + route réactivation
4. Synchroniser `jetons_revokes` registre→conteneurs (sécurité API publique)

**Priorités haute (P1)** :
5. Grille `options_tarifs` par segment (prix options différenciés)
6. 1 module différenciant par segment cible (tiers_lieu, auto_entrepreneur)
7. Rate-limit par clé API publique (T-023 suite)
8. Secrets Stripe/Brevo dans `docker-compose*.yml` (lacune connue README:503)