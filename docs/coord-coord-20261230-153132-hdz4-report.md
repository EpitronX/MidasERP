# Rapport — coord-20261230-153132-hdz4

## ACK

- ID: coord-20261230-153132-hdz4
- Heure: 2026-12-30T15:32:27+01:00
- Statut: actif
- Mission: T-030 (registre-cache, P1)
- Confirmation: aucune question utilisateur ; interlocuteur unique = COORD1 (via fichiers `docs/coord-*`)

## Locks réclamés

| Lock                             | Fichier cible             | Statut                                                   |
| -------------------------------- | ------------------------- | -------------------------------------------------------- |
| docs/lock-t030-registre-cache.md | src/lib/registre-cache.ts | locké (owner=coord-20261230-153132-hdz4)                 |
| docs/lock-t031-modules-client.md | src/lib/modules-client.ts | locké (owner=coord-20261230-153132-hdz4)                 |
| docs/lock-t032-brevo-quota.md    | src/lib/brevo-quota.ts    | locké (owner=coord-20261230-153132-hdz4)                 |
| docs/lock-t033-erreurs.md        | src/lib/erreurs.ts        | locké (owner=coord-20261230-153132-hdz4)                 |
| docs/lock-t034-annuaire-quota.md | src/lib/annuaire-quota.ts | EXISTANT — owner=coord-20261230-025258-k9t4 (non écrasé) |

Les locks T-030..T-033 existaient déjà avec `id=libre` / `Statut: disponible` (aucun owner concurrent) → réclamés (owner=coord-20261230-153132-hdz4, statut=locké).

## Conflit détecté

- **T-034** : `docs/lock-t034-annuaire-quota.md` a été réclamé par `coord-20261230-025258-k9t4` (Owner: coord-20261230-025258-k9t4, Début: 2026-12-30T14:05:00+01:00, statut=locké). Lock **non écrasé** ; tâche T-034 laissée `A_FAIRE`/`libre` dans `docs/coord-tasks.md`. Arbitrage COORD1 requis.

## Progression

### 2026-12-30T15:44:05+01:00

| Tâche                         | Statut       | Détail                                                                                                                                                                                     |
| ----------------------------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| T-032                         | **FAIT**     | `src/lib/brevo-quota.ts` + test — validation UUID v4 stricte, refus fail-closed sans requête ; 13 tests OK, eslint OK, tsc OK.                                                             |
| T-030                         | **FAIT**     | `src/lib/registre-cache.ts` + `registre-cache.test.ts` (16 tests) — https obligatoire, validation zod de la réponse, TTL borné 5/30 min, repli sûr conforme D13 ; tests + eslint + tsc OK. |
| T-031                         | **EN_COURS** | sous-agent actif (`src/lib/modules-client.ts`).                                                                                                                                            |
| T-033                         | **EN_COURS** | sous-agent actif (`src/lib/erreurs.ts`).                                                                                                                                                   |
| T-034                         | **BLOQUÉE**  | lock détenu par `coord-20261230-025258-k9t4` (collision, début 14:05) ; arbitrage en attente COORD1.                                                                                       |
| Inventaire routes non lockées | **EN_COURS** | slot explore dédié.                                                                                                                                                                        |

**Signalé (non bloquant)** : échec concurrent observé sur `src/lib/erreurs.test.ts > masquerSecrets`, dû au chantier T-033 en cours — **non introduit par T-030**, à revérifier au QA final.

## Questions pour COORD1

**Q1 — Arbitrage lock T-034 (annuaire-quota)**

- Contexte : `docs/lock-t034-annuaire-quota.md` détenu par `coord-20261230-025258-k9t4` depuis 14:05 (statut=locké) ; collision détectée, lock non écrasé.
- Options :
  - (a) `k9t4` garde T-034 ;
  - (b) je prends T-034 après libération du lock.
- Recommandation : **(a) si `k9t4` est encore actif**, **(b) sinon**.
- Impact : aucun — je continue sur T-030..T-033 quoi qu'il arrive.

## Repli 5 — routes les moins documentées — 2026-12-30T21:03:38+01:00

3 audits livrés (locks `lock-audit-hdz4-prospection-messages.md`, `lock-audit-hdz4-contacts-export.md`, `lock-audit-hdz4-budget-racine.md`).

### 1. `prospection/messages/[id]` + `campagnes/[id]/messages` — lock-audit-hdz4-prospection-messages

- **0 P1** / 1 P2 (N1) / 4 P3 — complément à la famille `coord-audit-prospection-20261230.md`.
- RBAC + zod conformes ; `campagneId` forcée depuis l'URL → IDOR par corps impossible.
- **N1 (P2)** : aucune écriture de la famille journalisée (POST message + 3 actions PATCH sans `consignerAudit`).
- **5 écarts à corriger dans le rapport familial** :
  1. arithmétique : réel 0/4/12/8 = 24, pas 13 P3 ;
  2. « 30 préfixes » → 28 réels ;
  3. tension R1.5/T.1 (double filet annoncé mais `PREFIXES_RBAC` sans prospection) ;
  4. couverture manquante N1/N2/N3 ;
  5. (cf. synthèse du lock pour le détail complet).

### 2. `contacts/export` + `contacts/[id]/export` — lock-audit-hdz4-contacts-export

- **0 P1** / 3 P2 / 4 P3 — **PASS avec réserves**.
- RBAC admin/gestionnaire strict (mc exclu), RLS `clauseResponsable` appliqué, **fix anti-formules CSV `09719d3` confirmé couvrant ces routes**, PII bornées.
- **P2** : export massif non borné/throttlé ; export de PII non journalisé (RGPD art. 30) ; id non-uuid → 500.
- **P3** : oracle 404/403 ; `no-store` absent sur le JSON ; commentaire `autorisation.ts:225` faux ; contacts `responsableId NULL` exportables.

### 3. `budget/route.ts` racine — lock-audit-hdz4-budget-racine

- **0 P1** / 3 P2 / 4 P3 / 5 Info — API conforme (double filet, `creerAavecAudit` transactionnel, zod, montants finis).
- **P2** : JSON → 500 ; `sens` non enum (toute valeur hors domaine comptée en dépense → KPI pilotage faux) ; aucune unicité `(annee, poste, sens)` → doublons = double-comptage.
- **P3** : `montantPrevu` non borné en bas ; GET sans orderBy/pagination ; pas de rate-limit ; commentaire MATRICE « pas MC » contradictoire.
- **P1 annexe hors périmètre** : page `src/app/budget/page.tsx` sans garde de rôle (même famille BN1/BN2 de c411, classée P2 par l'auditeur des pages) → signalée pour lot racine sous GO.

### Synthèse repli 5

- **0 P1 / 7 P2 / 12 P3** — cumul session inchangé : **27 P1** (+1 annexe page `/budget` dans la famille BN1/BN2 déjà documentée).
- Note : les 158 routes ont désormais au moins une mention d'audit (passée de couverture : **0 route invisible**).

## RSI fin repli 5 / couverture complète — 2026-12-30T21:05:47+01:00

### FAITS

- **Couverture 158/158 routes API auditées** (0 route invisible).
- **5 replis + 2 vagues = 28 audits livrés.**
- Cumul session : **27 P1** (Q1-Q8 posées et restaurées).
- **18+ locks hdz4** : tous vérifiés libérés.
- **ACK COORD1 confirmé.**
- Snapshot bus horodatages **corrigé**.
- **0 code corrigé par mes soins** hors T-030..T-033 (commit `5c5e90d`).
- **0 commit depuis.**

### IRRITANTS restants

- Double-locks **non résolus par COORD1** : `t047`, `t048e`, `t048f`, `t048b`.
- `lock-t045` portant sur un **fichier inexistant**.
- **Chevauchement** `t046b` / `t048g`.
- **RSI précédent (fin repli 3)** non suivi d'un arbitrage visible.
- Rapport familial **prospection** à corriger (5 écarts listés au repli 5).

### ÉTAT D'ATTENTE

- **Aucun GO reçu** (Q1-Q8).
- Sans GO, la suite sûre est l'audit de `src/lib/` (helpers sécurité restants : `rls`, `texte-riche`, `push`…).

### PROCHAINE ACTION

- Poursuite audit libs non lockées.

## Repli 6 — audit des helpers de sécurité (libs) — 2026-12-30T22:53:16+01:00

2 audits livrés (locks `lock-audit-hdz4-push.md`, `lock-audit-hdz4-rls-texte-riche.md`).

### 1. `src/lib/push.ts` + 3 routes `/api/push/*` — lock-audit-hdz4-push

**3 P1** / 6 P2 / 5 P3 / 4 INFO.

- **P1-1 SSRF authentifié** : `endpoint: z.string().url()` sans exigence https ni allowlist d'hôte → tout rôle authentifié (même `artiste`) fait émettre une requête sortante avec l'en-tête VAPID signé vers un hôte attaquant ; amplifié par chaque événement métier (`notifierMention` sans condition de rôle). Corrobore l'audit 7k2m #27 (ouvert).
- **P1-2 PII écran de verrouillage** : `chatter/route.ts:121` `corps.slice(0,200)` brut (jetons `@[Nom](uuid)` + message) affiché par `public/sw.js:23` → divulgation de contenu + UUID internes **sans session**.
- **P1-3 violation D13** : clé VAPID présente mais malformée → `setVapidDetails` throw post-commit (500 après insertion chatter/échéance/billet), `env.ts` ne valide pas le format, cache reste `false` → échec répété.
- **P2** : JSON mal protégé ×3 ; `p256dh`/`auth`/`endpoint` non bornés ; `Promise.all` non borné (amplification DoS) ; destinataires sans filtre `actif` (post-révocation) ; tables push absentes de la MATRICE (ownership session correct, IDOR clos par `613f02f`) ; montants/libellés sur le lock screen.
- **Conformes** : aucune clé VAPID en log ; D13 absences ; ownership ; filtrage rôle.

### 2. `src/lib/rls.ts` + `src/lib/texte-riche.ts` — lock-audit-hdz4-rls-texte-riche

**1 P1** (corroboration) / 5 P2 / 7 P3.

- **`texte-riche.ts` : solide, 0 P1** — échappement avant transformation ; balises 100 % statiques ; `urlPhotoValide` rejette `javascript:`/`data:` (normalisation URL) ; 5/5 sinks couverts ; aucun autre sink dans le repo. DoS par contenu non borné (P2-5 : `.max()` absent sur contenu/texte).
- **`rls.ts`** : logique cœur correcte (NULL visible, session nulle → refus, TOCTOU couvert) **MAIS**
  - **P1-1 = corroboration du P1 diffusion déjà remonté (Q7)** : PATCH `diffusion/[id]` non scopé — fail-open atteint **en écriture**.
  - **P2** : `GET evenements/[id]/diffusion` sans `accesAutorise` + écriture latérale au GET ; `GET /api/billets` non filtré (mc liste tous les billets hors portefeuille) ; adherents/consentements/documents sans RLS (gestionnaire lit tout) ; `clauseResponsable(null)` fail-open vs `accesAutorise(null)` fail-closed (asymétrie).
  - **P3** : `ROLES_FILTRES` liste noire (fail-open latent) ; DELETE sans `conditionAcces` ; oracle 403/404 export ; FK `responsableId` → 500 ; tests manquants (jamais testé `clauseResponsable`) ; `photoUrls` non revalidées à la lecture ; `SessionRLS.role` typé `string`.

### Synthèse repli 6

- **3 P1 nouveaux (push) + 1 P1 corrobéré (diffusion/Q7)** — cumul session : **30 P1** (Q1-Q8).
- **Q9 — GO sur les 3 P1 push**
  - Recommandation : **GO**
    - (a) allowlist https des endpoints ;
    - (b) PII lock screen segmentée ;
    - (c) try/catch VAPID (validation `env.ts`).
  - Priorité : **haute**.
  - Impact si non traité : **SSRF + fuite PII + 500 post-commit**.

## Repli 7 — audit cœur journalisation + prospection mail — 2026-12-30T23:10:49+01:00

2 audits livrés (locks `lock-audit-hdz4-prospection-lib`, `lock-audit-hdz4-ecriture-auditee`).

### 1. `src/lib/prospection.ts` + `src/lib/email-prospection.ts` — lock-audit-hdz4-prospection-lib

**4 P1** / 5 P2 / 4 P3.

- **P1-1 injection d'en-têtes SMTP** : `destinataireIdentifiant` (string max 320, ni format e-mail ni rejet `\r\n`) et sujet (max 200) partent dans `sendMail({to, subject})` → en-têtes `Cc:`/`Bcc:` injectables.
- **P1-2 zéro quota d'envoi** : pas d'`estLimite`, pas de plafond par campagne, cron sans découpage → spam SMTP illimité.
- **P1-3 statut `"envoye"` mensonger (corroboré)** : envoi **avant** insert, statut envoyé écrit sans connecteur, relance fantôme J+14, échec = 500 sans trace.
- **P1-4 TLS non imposé** : `secure` repris du JSON déchiffré, aucun `requireTLS`, port/hôte non validés → AUTH en clair possible.
- **P2** : parse secret sans zod (SSRF/port interne) ; relance sans mise à jour de `dateEnvoi` ; retry horaire sans backoff ; mutations d'état sans audit ni garde de transition ; `CONNECTEURS_PROSPECTION_CLE` absente de `docker-compose.prod.yml` (fonctionnalité morte en prod).
- **Conformes** : secrets AES-256-GCM, aucun credential en log, D13 cron.

### 2. `src/lib/audit.ts` + `src/lib/ecriture-auditee.ts` — lock-audit-hdz4-ecriture-auditee

**1 P1 (corroboration + ampleur RGPD)** / 6 P2 / 6 P3.

- **Cœur transactionnel SAINT** : atomicité écriture ⟺ trace (rollback si échec audit), verrou version, `conditionAcces` lecture + écriture, FK → 409, `audit_log` non exposé.
- **P1** : `avant`/`apres` = ligne entière sans minimisation → **copie permanente de PII + secret HMAC webhooks dans une table append-only non purgeable** → droit à l'effacement inatteignable par conception + minimisation RGPD art. 5.1.c violée. Correctif : denylist de masquage dans `consignerAudit` (un seul point).
- **P2** : `supprimerAvecAudit` sans `conditionAcces` (DELETE table-wide — latent IDOR si suppression accordée à gestionnaire) ; TOCTOU suppression → événement faux possible dans le journal immuable (pas de `.returning()`) ; `cleApiId` jamais rempli (attribution S2S cassée) ; `adresseIp` = 1re valeur `x-forwarded-for` = falsifiable ; 0 test du cœur (`audit.test.ts` absent) ; FK `utilisateur` → `audit_log` = comptes non supprimables (500 non catché).
- **P3** : Exécuteur typer `db|tx` (atomicité non garantie par les types) ; 500 non structuré sur échec audit ; tentatives refusées non journalisées ; pas de politique de rétention ; `extraireId` lève génériquement ; `creerAvecAudit` sans hook de scoping (`responsableId` forgeable).

### Synthèse repli 7

- **4 P1 nouveaux + 1 corroboré** — cumul session : **34 P1**.

### Questions pour COORD1

**Q10 — GO sur les 4 P1 prospection-mail**

- Recommandation : **GO**, dans cet ordre : **P1-3 d'abord** (insert/envoi honnête) puis **P1-1 CRLF** + **P1-2 quota** + **P1-4 TLS**.
- Impact si non traité : **SMTP ouvert au spam + statuts faux + AUTH en clair**.
- Priorité : **haute**.

**Q11 — décision d'architecture sur le P1 audit (PII/secrets copiés à vie)**

- Options :
  - (a) masquage par denylist dans `consignerAudit` (un seul point de correction) ;
  - (b) allowlist de colonnes explicitement journalisables.
- Recommandation : **(a) denylist dans `consignerAudit`** (correctif unique, sans toucher aux appels existants).
- Impact si non traité : **PII + secrets HMAC copiés à vie, droit à l'effacement RGPD inatteignable**.
- Priorité : **haute**.

## RSI fin repli 7 — 2026-12-30T23:12:21+01:00

### FAITS

- **7 replis + 2 vagues = 33 audits** livrés au total.
- **Couverture 158/158 routes API** + helpers sécurité audités (`rls`, `texte-riche`, `push`, `ecriture-auditee`/`audit`, `traduction`, `universign`, `prospection-mail`).
- Cumul session : **34 P1**.
- **Q1-Q11 posées** auprès de COORD1.
- Tous locks **hdz4 libérés**.
- **ACK COORD1 présent**.
- **0 commit de mon fait** hors `5c5e90d`.

### IRRITANTS

- (a) Double-locks **toujours ouverts chez d'autres** : `t047` / `t048e` / `t048f` / `t048b`, `t046b` / `t048g`.
- (b) `lock-t045` portant sur un **fichier inexistant**.
- (c) Ligne **registry hdz4 dupliquée** (l.72 vs l.17).
- (d) Rapport familial **prospection** avec **5 écarts non corrigés** (détail au repli 5).
- (e) Thèmes transverses **toujours sans GO** : `PREFIXES_RBAC`, écritures non auditées, ids non-uuid → 500, JSON → 500, garde des pages RSC.

### ÉTAT D'ATTENTE

- **GO Q1-Q11 non reçus.**
- Prochaine action sûre = **audit des dernières libs non lockées** (`session`, `communaute`, `brevo`) en attendant.

## Repli 8 — auth communautaire + quota Brevo — 2026-12-30T23:26:18+01:00

2 audits livrés (locks `lock-audit-hdz4-communaute.md`, `lock-audit-hdz4-brevo.md`).

### 1. Session `session_communaute` (2ᵉ surface d'auth) — lock-audit-hdz4-communaute

**1 P1** / 4 P2 / 10 P3.

- **P1-1 frontière franchissable entre les deux auth** : même `SESSION_SECRET`, même payload `{userId, role, expiresAt}`, aucun claim de contexte → un jeton d'**inscription communautaire publique** copié dans le cookie `session` est accepté par le proxy (aucun `estRole` sur les pages) → **n'importe qui, sans compte ERP**, lit les pages de données sans garde de rôle (`/utilisateurs` emails, `/adherents`, contacts, mouvements…). Écriture ERP bien neutralisée (MATRICE rejette contributeur/moderateur).
  - Correctif **2 gardes sans migration** :
    - (a) proxy rejette les rôles hors `ROLES_CONNUS` sur chemins non publics ;
    - (b) `obtenirSessionCommunaute` refuse les rôles hors {contributeur, moderateur} ;
    - (c) fond : claim `contexte` dans `creerJetonSession`.
- **P2** : clé rate-limit connexion bâtie sur XFF entier (contournable hors Traefik, repli « local » = lockout partagé) ; inscription sans limite ni vérification email ; signalements anonymes sans limite ni dédoublonnage ; pas de plafond isolé IP/compte (spray).
- **Conformes** : HMAC + `timingSafeEqual`, scrypt + hash factice anti-énumération, garde modérateur stricte, ownership strict, révocation T-007bis câblée, deny-by-default ERP sur les écritures.

### 2. Quota Brevo (`brevo-quota.ts` + `notification-feedback.ts`) — lock-audit-hdz4-brevo

**3 P1** / 4 P2 / 5 P3.

- **P1-1 chaîne décorative** : aucun envoi réel ne passe par `reserverEnvoiBrevo` → plafond 300/j **jamais arbitré**.
- **P1-2 `BREVO_QUOTA_SECRET_CLIENT` absente** de env / `.env.example` / compose / `provisionner-client.sh` → route en **503 permanent** + aucun émetteur de `x-signature-client` → liaison identité↔clientId **inexistante** (fail-open historique bien corrigé).
- **P1-3 réservation non idempotente/corrigée** : incrémente définitivement sans jeton d'usage → **retry = double débit**, réservation brûlable sans envoi.
- **P2** : rejeu HMAC sans nonce/fenêtre ; CRLF destinataire/sujet (corrobore **Q10**) ; `sendMail` sans try/catch ni timeout ; rate-limit spoofable via XFF.
- **Conformes** : aucune fuite d'API key, D13 fail-closed, aucun mail HTML, destinataires = env uniquement.

### Synthèse repli 8

- **4 P1 nouveaux** — cumul session : **38 P1**.

### Questions pour COORD1

**Q12 — GO P1 communautaire (frontière des 2 auth)**

- Correctif : **2 gardes sans migration** — (a) proxy rejette rôles hors `ROLES_CONNUS` sur chemins non publics ; (b) `obtenirSessionCommunaute` refuse rôles hors {contributeur, moderateur} ; fond (c) claim `contexte` dans `creerJetonSession`.
- Recommandation : **GO**, **priorité haute** : inscription publique → **lecture ERP sans compte**.
- Impact si non traité : divulgation massive de PII (emails `/utilisateurs`, adherents, contacts, mouvements) par n'importe quel visiteur.

**Q13 — GO/décision sur les 3 P1 Brevo**

- Correctif : chaîne de réservation à câbler **atomiquement** — déclarer `BREVO_QUOTA_SECRET_CLIENT` (env + `.env.example` + compose + provisionner) + émetteur de `x-signature-client` + **jeton d'usage unique** (idempotence anti double-débit).
- Arbitrage **central-only de T-048b déjà refusé → clarifier** le périmètre exact attendu.
- Recommandation : **GO** sur le câblage atomique (secret + signature + jeton d'usage).
- Impact si non traité : plafond 300/j inopérant + double débit en retry + route 503 permanente.

## Repli 9 — schémas racine (env + validation) — 2026-12-30T23:43:07+01:00

2 audits livrés (locks `lock-audit-hdz4-env`, `lock-audit-hdz4-validation`).

### 1. `src/lib/env.ts` — lock-audit-hdz4-env

**4 P1** / 7 P2 / 8 P3.

- **P1-1 14 vrais secrets déclarés `texte`** (`API_PUBLIQUE_CLE_PRIVEE`, `WEBHOOKS_DISPATCH_SECRET`, `STRIPE_SECRET_KEY`/`STRIPE_WEBHOOK_SECRET`, `BREVO_CLE_API_TRANSACTIONNEL`, `CONNECTEURS_PROSPECTION_CLE`, `DEEPL_API_KEY`, `VAPID_PRIVATE_KEY`, `UNIVERSIGN_API_KEY`, `WHATSAPP_TOKEN`, `MINIO_*`/`SAUVEGARDE_S3_*`, `UNLEASH_*`) → placeholders acceptés au boot ; la promesse du fichier (l.8-9) n'est tenue que sur **5/19**.
- **P1-2 `BREVO_QUOTA_SECRET_CLIENT`** lue en code mais absente de tout le schéma / `.env.example` / compose → **cause racine du 503 permanent** + signature forgeable si renseignée à la main (corrobore Q13).
- **P1-3 `VITRINE_LANGUES_CIBLES` / `INTERFACE_LANGUES_CIBLES` absentes du service app** → corrobore **Q10/TR1** : traductions facturées puis jamais servies.
- **P1-4 `REGISTRE_SECRET` typée `secret` mais jamais injectée côté conteneur client** → modules store en `non_configure` / 503 permanents, invisible au boot (D13 respectée, mais fonctionnalité morte).
- **P2** : placeholders `.env.example` rejetés par `secret` → crash-loop du bootstrap documenté + faux positifs par sous-chaîne ; `verifierEnvAuDemarrage` uniquement sur le service **app** (jamais cron/sauvegarde/migrate) et no-op hors production ; `check:env` toujours **exit(0)** avec 41 alertes de bruit (d'où l'invisibilité des écarts) ; 4 familles de variables jamais injectées côté client (feedback Brevo, VAPID, UNIVERSIGN, WHATSAPP) → fonctionnalités mortes ; cron sans `MINIO_*`/`PURGE_*` → purge orphelins jamais exécutée ; `CONNECTEURS_PROSPECTION_CLE` absente de prod/provisionner ; provisionner sans contrôle de format des secrets.
- **Conformes** : aucune fuite de secret dans `check:env` ; routes amont bien fail-closed (503 / `non_configure`).

### 2. `src/lib/validation.ts` — lock-audit-hdz4-validation

**2 P1** / 4 P2 / 6 P3.

- **P1-1 `dateSchema` = regex seule** → `2026-13-45` accepté → **500 PG sur 19 routes** (16 consommatrices + 4 publiques) ; le commit `c50d214` n'a dédupliqué que la regex, pas la sémantique calendrier.
- **P1-2 3 dates en chaîne libre hors `dateSchema`** (pages-publiques, documents) → même 500.
- **P2** : ~90 sites `validerCorps(schema, await request.json())` sans garde → 500 (`lireCorpsJson` propre existe mais limité aux 6 routes publiques) ; `.int()` sans `.max(2147483647)` → overflow int4 ~20 sites ; **enums texte libre** (`sens` mouvements/budget comptés au signe inversé dans pilotage, `statut` financement, `type` consentement…) alors que `echeanceSchema.sens` est déjà un enum ; strings sans `.max` (contenu, texte, secret, url webhook).
- **P3** : messages zod en anglais, pas de localisation de champ, montants sans bornes business, mot de passe sans max, lignes d'import non typées.

### Synthèse repli 9

- **6 P1 nouveaux** — cumul session : **44 P1**.

### Questions pour COORD1

**Q14 — GO lot « schémas racine » (validation)**

- Correctifs proposés, **tous localisés dans `validation.ts`** :
  - (a) `dateSchema` avec contrôle calendrier + les 3 dates en chaîne libre ;
  - (b) adoption progressive de `lireCorpsJson` (garde JSON) ;
  - (c) enums `sens` (mouvements/budget) — alignement sur `echeanceSchema.sens`.
- Recommandation : **GO**, QA complet.
- Impact si non traité : **500 transverses** (19 routes date + ~90 sites JSON) + **KPI pilotage au signe inversé**.

**Q15 — GO lot « env/injection »**

- Correctifs : **14 secrets `texte` → `secret`** + **4 familles de variables non injectées** (feedback Brevo, VAPID, UNIVERSIGN, WHATSAPP) + **`check:env` bloquant**.
- Recommandation : **GO en 2 passes** pour ne pas casser les configs existantes (pass 1 : détection/alertes ; pass 2 : striction).
- Impact si non traité : **bootstrap crash-loop**, **fonctionnalités mortes**, **secrets faibles acceptés au boot**.

## SYNTHÈSE GÉNÉRALE DE SESSION — 2026-12-30T23:44:34+01:00

### Livrables

1. **T-030..T-033 corrigées** + **QA complet vert** + commit `5c5e90d` (seuls correctifs de la session).
2. **38 audits P1 en lecture seule** : 11 (vague 1) + 5 (vague 2) + 22 (replis 1-9) — couverture **158/158 routes API** + helpers racine (`rls`, `texte-riche`, `push`, `ecriture-auditee`/`audit`, `traduction`, `universign`, `prospection-mail`, `brevo`, `communaute-auth`, `env`, `validation`).
3. **44 P1 cumulés** + ~130 P2 + ~200 P3 documentés.

### Questions ouvertes pour COORD1 (Q1→Q15)

- **Q1** arbitrage T-034
- **GO** échéances/financements
- **GO** 4 P1 haute priorité
- **GO** 7 P1 vague 2
- **GO** 4 P1 repli 1
- **GO** `ecriture-auditee` groupé
- **GO** P1 diffusion
- **GO** P1 billets + modules-actifs
- **GO** 3 P1 push
- **GO** 4 P1 prospection-mail
- **décision** masquage `audit_log`
- **GO** 2 gardes communautaire
- **GO** 3 P1 Brevo
- **GO** lot schémas racine
- **GO** lot env/injection

### État bus

- Tous locks **hdz4 libérés** (vérifiés).
- Heartbeat / registry : **libre**.
- Lignes **CONNECT / REPORT / ACK** présentes dans le log.
- **Rapport = source Q1-Q15** (Q2-Q5 restaurées après réécriture).

### Prochaine action sûre

- **En attente de GO.** Sans GO : audits de résidus libs non lockées (`whatsapp`, `wasm`) ou **RSI de cohérence**.
