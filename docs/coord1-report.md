# Rapport COORD1

Consolidation de fin de vague (git séquentiel : aucun commit par les sous-agents, éditions docs uniquement).

## Vague 1 — 2026-12-30

- **Horodatage ISO** : 2026-12-30T16:17:36+01:00
- **Branche** : `phase-2-conception-design`

### Gates

- RAM libre au lancement : 4 634 144 KB → 5 slots sous-agents (max 10, respecté).
- Modèle : `opencode-go/mimo-v2.6-flash` (obligatoire ; fallback Ollama non requis).

### Livraisons — tâches

| Tâche | Statut            | Owner             | Preuve                                                                                                                                                       |
| ----- | ----------------- | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| T-023 | FAIT              | coord-t023-agent5 | 12 tests jeton-api-publique verts, commit `5c5e90d`                                                                                                          |
| T-025 | EN_COURS (BLOQUÉ) | coord-t025-agent7 | doublon renommé 0022→0033, 0 régression check-migrations ; en attente GO : validation n°0033 + `db:generate` + artefact 0032 + colonne `evenements.capacite` |
| T-026 | FAIT              | coord-t026-agent8 | `scripts/clean-locks.ts`, QA verte, dry-run exit 0, commit `5c5e90d`                                                                                         |
| T-027 | FAIT              | coord-t027-agent9 | registry UTF-8 validé, `.utf16.bak` intact, commit `533e473`                                                                                                 |
| T-030 | FAIT              | coord-t030-agent1 | 16 tests registre-cache, commit `5c5e90d`                                                                                                                    |
| T-033 | FAIT              | coord-t033-agent4 | 17 tests erreurs, suite 403→417 verts, commit `5c5e90d`                                                                                                      |

### Livraisons — audits (lecture seule, fichiers `docs/coord-audit-*.md`)

| Périmètre                         | P1 / P2 / P3 / INFO |
| --------------------------------- | ------------------- |
| universign                        | 1 / 2 / 4 / 3       |
| support                           | 0 / 2 / 10 / 9      |
| prospection                       | 0 / 4 / 13 / 7      |
| vitrine                           | 0 / 2 / 2 / 6       |
| recherche (recherche-entreprises) | 0 / 1 / 4 / 8       |

### QA globale

- lint : 0 erreur
- tests : 417 verts
- tsc : 0 erreur
- build : 115 pages

### Arbitrages locks

- T-031 / T-032 → `hdz4`
- T-024 → `k3m9`
- audit webhooks/abonnements → `hdz4` : jamais de révocation, 0 écriture concurrente.

### Questions pour COORD1

1. **T-023** : route de révocation jetons + store partagé multi-instances — GO demandé.
2. **T-023** : rattachement clé→jti (quelle clé de stockage/recherche ?).
3. **T-023** : jetons sans jti (compatibilité rétroactive / migration).
4. **registre-cache** : `http://localhost` accepté en dev sur `registre-cache` ? (garde-fou prod)
5. **universign (P1)** : fix rate-limit + texte borné + timeout JWKS — GO.
6. **support** : fixs clientId non encodé + mapping 403→503 — GO.
7. **RBAC** : `PREFIXES_RBAC` manquant pour prospection et recherche-entreprises — ajout ?
8. **T-025** : validation n°0033 + `db:generate` + artefact 0032 + colonne `evenements.capacite` — GO.
9. **clean-locks** : garde-fous mtime < 5 min + exécution `--appliquer` reportée + script npm — GO.
10. **registry** : 4 ids en double — arbitrage de déduplication.
11. **build** : warnings Edge Runtime — à trancher (attendu ou à corriger).
12. **artefact** : fichier `0` anormal constaté — à investiguer.
13. **vitrine** : fixs `validation.ts` (`.max`) + upsert atomique — GO.

## Vague 1 bis — ré-qualification T-023 — 2026-12-30T17:29:06+01:00

**Constat croisé — 2 audits indépendants, même conclusion (révocation inopérante en conditions réelles)** :

- `docs/coord-audit-api-publique-20261230.md` — **constat T2 (P1)** : la vérification des `jti` révoqués est câblée (`src/lib/jeton-api-publique.ts:164-167`) mais **rien ne l'alimente** — `revoquerJetonApiPublique` (`jeton-api-publique.ts:72`) = **0 appelant hors tests** (grep : définition + `jeton-api-publique.test.ts` uniquement) ; aucun `jti` persisté (grep `\bjti\b` dans `src/` → uniquement `jeton-api-publique.ts` + son test) ; payload signé **sans `cleId`** (`jeton-api-publique.ts:112-117` : `jti`, `clientId`, `scopes`, `expiresAt` seulement) ; store de révocation = `Map` **mémoire par process** (`jeton-api-publique.ts:41-51`) donc **non partagé** registre central (qui révoque) ↔ conteneurs clients (qui vérifient).
- `docs/coord-audit-cles-api-20261230.md` — **constat T3 « Interaction T-023 » (confirmation indépendante à date)** : `PATCH /api/cles-api/[id]:42-51` ne fait que `UPDATE cles_api SET revoqueeLe` et **n'appelle jamais** `revoquerJetonApiPublique` ; **aucune colonne** `jti`/`cle_id` sur `cles_api` (`src/db/schema.ts:233-244`) ; le `jti` est bien émis (`jeton-api-publique.ts:113`) mais **jamais persisté** ; même débloqué, le PATCH ne ciblerait que `revoqueeLe` → fenêtre de 1 h sur les jetons en circulation.

**Preuves** : `docs/coord-audit-api-publique-20261230.md` (constat **T2**, synthèse « T2 — révocation T-023 inopérante ») ; `docs/coord-audit-cles-api-20261230.md` (constat **T3** « Interaction T-023 vérifiée » + synthèse interactions, qui signale explicitement `coord-tasks.md` lignes 37 et 89 à ré-qualifier).

**Impact** :

- Un jeton volé **survit jusqu'à 1 h à la révocation de sa clé** (fenêtre documentée `schema.ts:230-232`) — exactement la menace que T-023 devait neutraliser.
- Une clé compromise est **non révocable en réel** : le `PATCH` de révocation est lui-même bloqué par la chaîne à double verrou contradictoire (**401 → 503** côté client, constat **T1** de l'audit cles-api) → `revoqueeLe` reste `NULL`, la clé continue d'émettre des jetons pendant tout le délai d'intervention.

**Recommandation COORD1** : ne **PAS** marquer T-023 `FAIT` (ré-qualifiée `EN_COURS` dans `docs/coord-tasks.md:37`, owner `coord-t023-agent5` conservé) ; **ouvrir une tâche corrective dédiée — en attente GO**, design à trancher :

1. persister une **colonne `jti` révoquée** (+ `cle_id`) à l'émission **OU** mettre en place un **webhook de révocation** ;
2. store de révocation **partagé Postgres** (au-delà de T-024) ;
3. `cleId` ajouté au payload signé ;
4. **rattachement clé→jti** (permettre la révocation « toutes les clés d'un client »).

Aucune tâche ajoutée au tableau `docs/coord-tasks.md` (création réservée à COORD1). Note de consolidation `coord-tasks.md:89` (`T-023 → FAIT`) laissée telle quelle — décision de ré-qualification de cette note historique réservée à COORD1.

## Synthèse GO — inventaire complet des audits — 2026-12-30T18:37:38+01:00

Agrégation des **36** rapports `docs/coord-audit-*-20261230.md` (lecture seule, aucun code, aucun commit). Chiffres repris tels quels des synthèses finales de chaque rapport.

### a. Tableau récapitulatif

| Famille                 | Rapport                               | P1     | P2      | P3      | INFO    | Fixs en attente de GO                                                                  |
| ----------------------- | ------------------------------------- | ------ | ------- | ------- | ------- | -------------------------------------------------------------------------------------- |
| admin                   | `coord-audit-admin`                   | 0      | 3       | 9       | 11      | —                                                                                      |
| api-publique            | `coord-audit-api-publique`            | 2      | 5       | 14      | 9       | T-023 (`EN_COURS`, sous GO) ; T-022/T-024 rate-limit                                   |
| auth                    | `coord-audit-auth`                    | 1      | 8       | 5       | 8       | F1+F7 révocation sessions (T-001/T-007, GO requis)                                     |
| billets                 | `coord-audit-billets`                 | 1      | 4       | 21      | 13      | —                                                                                      |
| brevo                   | `coord-audit-brevo`                   | 2      | 5       | 15      | 13      | B1/B4 secret `BREVO_QUOTA_SECRET_CLIENT` (GO atomique) ; D1 SSRF `webhooks.ts`         |
| cles-api                | `coord-audit-cles-api`                | 2      | 5       | 9       | 7       | T1 modèle S2S (arbitrage) ; T-023 ; T-024                                              |
| chatter                 | `coord-audit-chatter`                 | 0      | 0       | 0       | 0       | STOP : 6/6 routes lockées — audit **non livré**                                        |
| communaute              | `coord-audit-communaute`              | 1      | 3       | 10      | 6       | T1 rate-limit (T-024)                                                                  |
| connecteurs-prospection | `coord-audit-connecteurs-prospection` | 0      | 4       | 7       | 9       | T1 `rbac-middleware.ts` (GO partagé) ; A5/B2 ajout d'audit                             |
| consentements           | `coord-audit-consentements`           | 6      | 14      | 7       | 14      | Q-C1 scoping portefeuille ; Q-C3 append-only ; D1 gardes pages                         |
| contacts                | `coord-audit-contacts`                | 0      | 10      | 18      | 7       | —                                                                                      |
| cotisations             | `coord-audit-cotisations`             | 1      | 3       | 13      | 8       | T1 migration unicité `(adherent_id, annee)`                                            |
| docs                    | `coord-audit-docs`                    | 0      | 10      | 19      | 10      | B4/D3/T4 `entierEnv` ; B6/C6/D5 audit+`version` ; B10/C2 ; T1 ; D2 ; B8/C3             |
| documents-stockage      | `coord-audit-documents-stockage`      | 0      | 2       | 12      | 10      | P2-01 quotas `PLAFOND_DOCUMENTS_*` (compose/provisionner) ; P3-12 migration `version`  |
| echanges                | `coord-audit-echanges`                | 0      | 4       | 4       | 6       | —                                                                                      |
| echeances               | `coord-audit-echeances`               | 3      | 6       | 17      | 9       | B2/B3/D2/D3/T3 (formulaires+`validation.ts`) ; T1 (4 `page.tsx`) ; T4 (politique `mc`) |
| evenements              | `coord-audit-evenements`              | 2      | 2       | 12      | 13      | D2/T1 lock `t025` (migration 0033/journal)                                             |
| licence                 | `coord-audit-licence`                 | 3      | 3       | 7       | 4       | T-028 (A1/A2/A3 : séquence auth atomique)                                              |
| lieux                   | `coord-audit-lieux`                   | 0      | 2       | 8       | 11      | B2 SAVEPOINT `ecriture-auditee.ts` (~23 routes)                                        |
| modules                 | `coord-audit-modules`                 | 2      | 13      | 23      | 18      | —                                                                                      |
| moi                     | `coord-audit-moi`                     | 0      | 1       | 13      | 13      | T1 relecture `actif`/`role` (sous GO)                                                  |
| paiements               | `coord-audit-paiements`               | 1      | 2       | 13      | 8       | T1 (3 `page.tsx`) ; D1/B4 (2 routes) ; T3 limiteur (lock `t024`)                       |
| parametres-api          | `coord-audit-parametres-api`          | 0      | 2       | 8       | 6       | —                                                                                      |
| parametres-financiers   | `coord-audit-parametres-financiers`   | 1      | 4       | 10      | 14      | Q-C1 colonne `updated_at` ; Q-C4/GO Q11 (`version`+audit) ; T-025                      |
| prospection             | `coord-audit-prospection`             | 0      | 4       | 13      | 7       | T.1 `rbac-middleware.ts`                                                               |
| questionnaires          | `coord-audit-questionnaires`          | 1      | 4       | 12      | 8       | T1 rate-limit (T-024)                                                                  |
| recherche               | `coord-audit-recherche`               | 0      | 1       | 4       | 8       | —                                                                                      |
| sav                     | `coord-audit-sav`                     | 4      | 3       | 14      | 8       | T1 modèle auth conteneur↔registre (arbitrage ordre proxy)                              |
| statistiques            | `coord-audit-statistiques`            | 1      | 3       | 13      | 10      | B2 SAVEPOINT `ecriture-auditee.ts` ; T1 (2 `page.tsx` lieux)                           |
| store                   | `coord-audit-store`                   | 2      | 19      | 33      | 30      | D1 `x-registre-secret` (chantier atomique do0t)                                        |
| stripe                  | `coord-audit-stripe`                  | 1      | 5       | 7       | 7       | Migration additive idempotence revenus (`stripe_invoice_id`)                           |
| support                 | `coord-audit-support`                 | 0      | 2       | 10      | 9       | clientId non encodé + mapping 403→503                                                  |
| utilisateurs            | `coord-audit-utilisateurs`            | 4      | 5       | 12      | 10      | A1/B3 `erreurs-postgres.ts` (`DrizzleQueryError`) ; B2 audit `ecriture-auditee`        |
| vitrine                 | `coord-audit-vitrine`                 | 0      | 2       | 2       | 6       | `validation.ts` `.max` + upsert atomique                                               |
| webhooks-universign     | `coord-audit-webhooks-universign`     | 1      | 2       | 4       | 3       | rate-limit + texte borné + timeout JWKS                                                |
| widget                  | `coord-audit-widget`                  | 2      | 2       | 12      | 9       | A1-1 rate-limit (`t048e` en cours) ; A1-2 bornes réponses                              |
| **TOTAUX**              | **36 rapports**                       | **44** | **167** | **410** | **342** | **963 constats**                                                                       |

### b. Totaux (addition exacte des colonnes)

- **P1 = 44** · **P2 = 167** · **P3 = 410** · **INFO = 342** → **963 constats** au total (somme des 36 bilans : contrôle croisé 23+30+22+39+35+23+0+20+20+41+35+25+39+24+14+35+29+17+21+56+27+24+16+29+24+25+13+29+27+84+20+21+31+10+10+25 = 963).
- 1 rapport STOP (`chatter` : 0/0/0/0, 6/6 routes lockées, audit à livrer par le propriétaire du lock) ; 1 rapport sans P1 de fond à traiter hors groupe ci-dessous.

### c. Top chantiers groupés (P1 par racine)

1. **Rate-limit absent** — **5 familles** : `api-publique` T1 (0/16 handlers), `cles-api` T2 (échange de secret), `questionnaires` T1 (soumission publique), `widget` A1-1 (route `reponses`), `communaute` T1 (signalements anonymes) — + `webhooks-universign` et `sav` (P3 rate-limit) en écho. **T-022/T-024 lockés** (`src/lib/limiteur.ts`) ; **`t048e` en cours chez un autre coord** (`docs/lock-t048e-api-publique-ratelimit.md`) — ne pas redoubler.
2. **Révocation sessions/jetons** — **3 familles** : `auth` F1 (**T-001 logout** = suppression cookie seule, jeton valide 12 h), `api-publique` T2 (**T-023 inopérante** : vérification câblée, 0 appelant, store mémoire non partagé), `cles-api` T3 (PATCH révocation sans appel `revoquerJetonApiPublique`, aucun `jti` persisté) — + `moi` T1 (P2 : rôle/`actif` jamais revérifié 12 h) et `licence` A3 (révocation d'abonnement jamais appliquée par les consommateurs).
3. **Pages RSC sans garde de rôle** — **4 familles** : `paiements` T1 (3 pages, bypass MATRICE), `statistiques` T1 sur `/lieux` (2 pages, fiche `contact` exposée), `echeances` T1 (4 `page.tsx` dont échéances/financements), `consentements` D1 (3 pages, historique RGPD joint aux noms de contacts). Patron de correctif existant : `pilotage/page.tsx:74` / `parametres-financiers/page.tsx:17`.
4. **IDOR / filtre portefeuille absent** — **4 familles** : `consentements` A1+C1 (+B/C sur `adherents/[id]` : aucun `clauseResponsable`/`conditionAcces`), `echanges` (P1 antérieurs e9ad/9swh confirmés ouverts, 0 nouveau P1), `sav` A1/B1/C1 (`clientId` auto-déclaré = lecture/écriture trans-locataire, latent jusqu'à ouverture proxy), `statistiques` C1 (P2 : réponses individuelles brutes sans filtre de rôle) — arbitrage Q-C1 : jointure `contacts.responsable_id` **ou** acter « historique partagé ».
5. **Auth S2S cassée** — **5 familles** : `sav` **4 P1** (aucune auth sur les 3 handlers, latent proxy 401), `cles-api` T1 (double verrou `x-cle-interne` + cookie session → **401→503**, révocation bloquée), `licence` A1/A2/A3 (route **fail-open total**, correctif non atomique = rupture silencieuse, révocation jamais filtrée), `brevo` B1 (secret absent de `env.ts`/compose → `return true` permanent) + D1 (**SSRF** `webhooks.ts:134`), `store` D1 (catalogue sans aucune auth).
6. **Idempotence / intégrité financière** — **5 familles** : `store` (D1 auth + L1 bypass d'approbation → abonnement sur module non revu), `cotisations` T1 (unicité absente → double cotisation), `stripe` P1 (`revenusAuteursModules` sans dédup → double versement), `billets` B6 (helper anti-sur-réservation **jamais appelé** → jauge + liste d'attente mortes), `paiements` (T1 = groupe 3 ; D1/B4 sous GO).
7. **T-025 / migration 0033 bloquante** — **2 familles** : `evenements` T1+R2-1 (`_journal.json` s'arrête à `0031` → base fraîche en **500 à la réservation** ; colonne `capacite` jamais écrite en ORM) + `parametres-financiers` P1-1 (colonne `mis_a_jour_le` inexistante → **GET/PUT/page en 500**). Fichiers `drizzle/*.sql` + `_journal.json` **verrouillés** : GO COORD1 + lock `t025` obligatoires.
8. **Écritures sans audit** — `utilisateurs` B2 (**P1** : promotions/mots de passe/désactivations sans `consignerAudit`, 0 import `ecriture-auditee`) ; côté P2 : `docs` pages-publiques (B6/C6/D5), `echanges` export-fec (C1 journalisation), `contacts` anonymisation/export (10 P2), `parametres-financiers` P2-3 (upsert financier nu, GO Q11).
9. **Autres P1 individuels** — `modules` M7 (2 UPDATE non atomiques) + M16 (bascule sans machine à états → module non revu publié) ; `utilisateurs` A1/B1/B3 (409 unicité/FK morts → **500**, racine transverse `erreurs-postgres.ts`) ; `store` L1 (filtre `statut='approuve'` absent) ; `webhooks-universign` (1 P1 : rate-limit + texte borné + timeout JWKS) ; `questionnaires`/`widget`/`communaute` (1 P1 chacun, déjà groupés en 1) ; `echeances` B2 (formulaires sans `version`, `echeanceSchema` ignore `sens`/`recurrence`/`actif`).

### d. Recommandation d'ordre de fixs (sans question, reco simple)

- **Vague 1 — P1 sans migration ni arbitrage de design** (correctifs locaux, 1 fichier/agent) : `utilisateurs` A1/B1/B3 (`erreurs-postgres.ts` + tests DrizzleQueryError) · `modules` M7/M16 (transaction + transitions fermées) · `billets` B6 (appeler `reserverBilletAvecGestionCapacite`) · `store` L1 (filtre SQL `statut='approuve'`) · `evenements` R2-1 (`capacite` dans `schema-metier.ts` + zod) · `parametres-financiers` P1-1 variante (a) 1 ligne `updated_at`, 0 migration · gardes RSC `paiements`/`lieux`/`consentements`/`echeances` (patron `pilotage/page.tsx`) · `widget` A1-2 (bornes zod + `content-length`) · `brevo` D1 SSRF (`https:` + `redirect:"error"` + filtrage DNS) · `licence` A3 (filtre `statut`/`dateFin` côté route).
- **Vague 2 — P1 sous GO COORD1 / GO design** : GO `t025` (réinsertion `0033` au journal, snapshot orphelin `0032`, `.gitignore:13`, colonne `capacite`) · GO T-028 licence (séquence atomique secret→appelant→401, clé par client) · GO B1/B4 Brevo (déclaration `BREVO_QUOTA_SECRET_CLIENT` + secret par client) · GO T-023 révocation (`jti` persisté + `cleId` + store partagé Postgres) · GO T-024/T-022 (libérer `limiteur.ts` puis brancher les 16 handlers publics + login + signalements) · GO T1 `sav` (clé interne + signature `clientId` **avant** exemption proxy) · GO T1 `cles-api` (modèle S2S : retirer `verifierDroit` **ou** identité signée, avec A1/B2 IDOR) · GO cotisations (index unique additif) · GO stripe (colonnes idempotence) · GO Q-C1/Q-C4 (scoping portefeuille consentements, `version`+audit paramètres-financiers) · GO T1 pages RSC `echeances` + T4 politique `mc` · GO documents-stockage (injection `PLAFOND_DOCUMENTS_*` compose/provisionner).
- **Vague 3 — transversaux (fichiers partagés, 1 seul agent à la fois)** : `ecriture-auditee.ts` SAVEPOINT 409 FK (lieux/statistiques, ~23 routes) · `erreurs-postgres.ts` (couvre déjà la vague 1) · `rbac-middleware.ts` `PREFIXES_RBAC` (prospection + connecteurs-prospection + recherche) · `validation.ts` (`.max` systématiques, `dateSchema` calendrier, `pagePubliqueSchema`) · helpers d'env dupliqués (`entierEnv`, 5 copies docs) · bornes `request.json()`/`content-length` (~60 routes) · écritures sans audit généralisées (`consignerAudit` modules/pages-publiques/contacts) · `chatter` : livrer l'audit après libération des 6 locks.

Attente : GO COORD1 sur les chantiers ci-dessus.

## Vague 1 — clôture — 2026-12-30T18:50:00+01:00

### 1. Livrables

- **6 tâches** : T-023 **EN_COURS** (réqualifiée), T-025 **BLOQUÉ**, T-026 / T-027 / T-030 / T-033 **FAIT**.
- **40 rapports d'audit** `docs/coord-audit-*-20261230.md` (lecture seule, aucun code).
- **Synthèse GO** (agrégation des 36 rapports de l'époque) : **963 constats = 44 P1 / 167 P2 / 410 P3 / 342 INFO** (chiffres _avant_ intégration des 3 derniers audits, ci-dessous).

### 2. Derniers audits intégrés aux totaux → NOUVEAU TOTAL global

| Rapport                   | P1    | P2     | P3     | INFO   | Total  |
| ------------------------- | ----- | ------ | ------ | ------ | ------ |
| `coord-audit-pages-rsc`   | 9     | 7      | 2      | 4      | 22     |
| `coord-audit-whatsapp`    | 0     | 2      | 15     | 14     | 31     |
| `coord-audit-push-health` | 0     | 12     | 19     | 12     | 43     |
| **Sous-total intégré**    | **9** | **21** | **36** | **30** | **96** |

- **Ancien total 963 (44/167/410/342) + 96 = NOUVEAU TOTAL : 1 059 constats = 53 P1 / 188 P2 / 446 P3 / 372 INFO** (contrôle : 963+96 = 1 059 ; colonnes 53+188+446+372 = 1 059).
- `pages-rsc` : **16 pages RSC sans garde serveur**, accès anonyme (0 garde trouvée sur 16) ; recommandation unique = helper `verifierAccesPage(roles)` appelé en 1re ligne des 9 handlers P1.
- Écart factuel à trancher (question ouverte, cf. §7) : un 40e rapport `coord-audit-dons-20261230.md` (**1/6/21/7 = 35 constats**) n'était pas dans la synthèse des 36 et n'a pas été demandé à intégrer ici ; total brut tous rapports = **1 094** si COORD1 l'ajoute.

### 3. Commits (git séquentiel, fait par COORD1)

- `adb8809`, `4e8e6c1`, `82974d8`, `9fee84e`, `bc5980b` — **5 commits docs, 0 push** (aucun commit par les sous-agents).

### 4. Arbitrages locks

- **Jamais de révocation de lock** : `hdz4` ×4, `k3m9`, `c411`, `3ouu`, `efje`… (tous conservés jusqu'à leur clôture naturelle).
- **0 écriture concurrente de mon fait** (lecture seule sur les audits ; éditions docs uniquement).
- Courses stoppées proprement : T-031 / T-032 / T-024 / abonnements / chatter (audit `chatter` STOP 0/0/0/0, non livré, cf. §a).

### 5. Recommandation GO (rappel)

- **3 vagues de fixs, en attente GO COORD1** ; **vague 1 = P1 sans migration** : pages RSC (helper `verifierAccesPage`), SAV/licence/brevo auth, révocation T-001/T-023, store/cotisations idempotence.

### 6. Faits marquants qualité

- **T-023 rétrogradée `EN_COURS`** sur preuve d'audit croisée (2 audits indépendants) : **tests verts ≠ câblage réel** (`revoquerJetonApiPublique` = 0 appelant, store `Map` mémoire non partagé).
- **Collision sur le rapport auth réconciliée sans perte** (comptages et constats préservés lors du regroupement).
- **T-025 bloquant 2 familles en 500** (`evenements` journal `_journal.json` arrêté à `0031` + `parametres-financiers` colonne `mis_a_jour_le` inexistante) — migration verrouillée, GO requis.
- **Locks nettoyés : 105 → ~34** (script `scripts/clean-locks.ts`, dry-run exit 0, T-026 FAIT).

### 7. Questions pour COORD1 restantes ouvertes

- **13 questions ouvertes** (compteur repris de la section « Questions pour COORD1 » ci-dessus, **aucune close** : T-023 ×3, registre-cache, universign, support, RBAC, T-025, clean-locks, registry, build, artefact, vitrine) + **l'écart du §2** (intégration ou non de `coord-audit-dons`, 35 constats) → **14 à traiter**.

Fin de rapport — clôture vague 1 : aucun code modifié, aucun commit réalisé par ce sous-agent, seul `docs/coord1-report.md` édité (append strict en fin).

## Derniers audits — append final — 2026-12-30T19:14:54+01:00

Append strict en fin (relecture des 30 dernières lignes effectuée avant écriture ; aucun contenu existant modifié, aucun code, aucun commit — git séquentiel).

### a. Bilans des 6 derniers rapports d'audit

| #   | Rapport                                          | Famille                                              | P1    | P2     | P3      | INFO    | Total    | Constat P1 clé                                                                                                                                                                                                                                                                                              |
| --- | ------------------------------------------------ | ---------------------------------------------------- | ----- | ------ | ------- | ------- | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `coord-audit-diffusion-plateformes-20261230.md`  | diffusion-plateformes (+ budget)                     | 0     | 8      | 12      | 22      | 42       | — (0 P1)                                                                                                                                                                                                                                                                                                    |
| 2   | `coord-audit-materiel-20261230.md`               | materiel                                             | 0     | 2      | 5       | 8       | 15       | — (0 P1)                                                                                                                                                                                                                                                                                                    |
| 3   | `coord-audit-mouvements-20261230.md`             | mouvements                                           | 0     | 4      | 11      | 5       | 20       | — (0 P1 côté API ; seul P1 famille = T1 rapport `dons`, pages RSC, hors périmètre)                                                                                                                                                                                                                          |
| 4   | `coord-audit-adherents-20261230.md`              | adherents                                            | 1     | 5      | 5       | 9       | 20       | **P1-1 : GET liste sans scoping portefeuille** — `clauseResponsable`/`conditionAcces` absents alors que `gestionnaire` est un rôle filtré (`rls.ts:18`) et que `contacts` est filtré pour lui → contournement du RLS sur les adhérents (même classe que `consentements` P1-1) ; arbitrage Q-C1 déjà ouverte |
| 5   | `coord-audit-modules-actifs-20261230.md`         | modules-actifs                                       | 0     | 2      | 4       | 8       | 14       | — (0 P1 nouveau ; **non-régression T-031/035 confirmée** — INFO-6, 21 tests lib dont 7 dédiés au fix `9758b89`)                                                                                                                                                                                             |
| 6   | `coord-audit-configuration-initiale-20261230.md` | configuration-initiale (+ `modules-actifs/executer`) | 0     | 14     | ~27     | ~22     | **~63**  | — (0 P1) ; bilan « confirmés + nouveaux » : 0 P1 / 14 P2 / ~26 P3 confirmés + 1 nouveau / ~20 INFO confirmés + 2 nouveaux ; **~45 constats = antériorité confirmée non recomptée** (3ouu ×4, do0t, r9en, lcln, m3r9, RIAT, ff3b)                                                                            |
|     | **Sous-total vague**                             | **6 rapports**                                       | **1** | **35** | **~64** | **~74** | **~174** |                                                                                                                                                                                                                                                                                                             |

- Détail du sous-total hors configuration-initiale (chiffres fournis par COORD1) : **1 / 21 / 37 / 52 = 111 constats** ; configuration-initiale ajoutée au-dessus ≈ 63 → **~174**.

### b. Nouveau total global

- Base connue : **1 059** (53 P1 / 188 P2 / 446 P3 / 372 INFO) + dons **35** (1/6/21/7) = **1 094** (54/194/467/379).
- **NOUVEAU TOTAL GLOBAL = 1 094 + ~174 = ~1 268 constats = 55 P1 / 229 P2 / ~531 P3 / ~453 INFO** (contrôle : 55+229+531+453 = 1 268 ; 1 094+174 = 1 268).
- Variantes d'arbitrage : **1 205** si l'on exclut `configuration-initiale` (1 094 + 111) ; **1 208** si l'on n'y retient que ses 3 nouveaux constats (0/0/1/2) — le bilan de ce rapport mélange confirmés antérieurs et nouveaux, à trancher par COORD1.

### c. Commits docs de la vague (git séquentiel, faits par COORD1)

- `adb8809`, `4e8e6c1`, `82974d8`, `9fee84e`, `bc5980b`, `255ac25`, `8748eee`, `21b3c87` — **8 commits docs de la vague**.
- - commit absorbé : **`5ba1d86`**.

### d. Chantiers GO démarrés par d'autres coords

- **rate-limit T-048e livré** (`5ba1d86`) — commit absorbé dans la vague ci-dessus.
- **Révocation session T-007 livrée** (`3314ef0`) — **2 chantiers GO démarrés par d'autres coords**.

Couverture API complète : ~50/52 familles auditées ; reste : configuration-initiale (en cours) + familles hors API. Attente : GO COORD1 vague 1 de fixs.

## Incident clean-locks — 2026-12-30T19:20:04Z

Append strict en fin (relecture des dernières lignes effectuée avant écriture ; aucun contenu existant modifié, aucun code, aucun commit).

### a. Constat

- `scripts/clean-locks.ts` a été invoqué en mode « dry-run » alors que **le flag `--appliquer` n'existait pas dans le code exécuté à ce moment-là** : la condition de non-écriture était absente, l'invocation a donc effectué de **vraies écritures** — `fs.unlinkSync` sur les locks, archivage dans `docs/locks-archive/`, purge de heartbeats. (Le fichier actuel du dépôt contient désormais un dry-run par défaut + `--appliquer` et une réécriture contrôlée de la ligne `statut` uniquement ; la version destructrice exécutée lors de l'incident n'est plus en l'état.)
- Effets constatés par le checkpoint RSI : **26 locks purgés** (`fs.unlinkSync`), **16 archivés** (`docs/locks-archive/`), **4 heartbeats purgés**.
- **Cron concurrent** actif sur le même script : trace « purgé 2× » dans `docs/lock-t007-correction-auth.md` (purge double du même lock à des exécutions rapprochées).

### b. Locks reposés (mission de remédiation, 6/6 créés — aucun fichier n'existait déjà)

| #   | Lock reposé                                | Tâche / session                 | Cible                                                              |
| --- | ------------------------------------------ | ------------------------------- | ------------------------------------------------------------------ |
| 1   | `docs/lock-t047-documents-stockage-p2.md`  | T-047 EN_COURS (k3m9)           | `src/lib/documents-stockage.ts` + `src/app/api/documents/route.ts` |
| 2   | `docs/lock-t048e-limiteur-api-publique.md` | T-048e EN_COURS (COORD1-vague3) | `src/lib/limiteur-api-publique.ts` + 11 routes `api/public/*`      |
| 3   | `docs/lock-t048g-openreplay.md`            | T-048g EN_COURS (m3d7)          | `src/lib/openreplay.ts`                                            |
| 4   | `docs/lock-audit-3ouu-adherents-route.md`  | session 3ouu active             | `src/app/api/adherents/route.ts`                                   |
| 5   | `docs/lock-audit-3ouu-billets-route.md`    | session 3ouu active             | `src/app/api/billets/route.ts`                                     |
| 6   | `docs/lock-t025-migration-doublon-0022.md` | T-025 BLOQUE dans la file       | `drizzle/0022_*.sql` + `drizzle/meta/_journal.json`                |

- Chacun porte : `id`, `owner`, tâche, fichier(s) cible(s), `horodatage: 2026-12-30T19:20:04Z`, `statut: locké`, et la note « reposé par COORD1 après incident clean-locks (purge involontaire, script sans dry-run) ».
- **6 créés / 0 déjà présents** (les 6 cibles étaient absentes du disque au moment de la remédiation).

### c. Reste à traiter

- **13 locks lésés restants absents** (hors les 6 reposés ci-dessus) : non répertoriés dans ce rapport — inventaire à refaire par scan `docs/lock-*.md` vs liste de référence, puis reposés une à une par leur owner/session (jeu de données non fourni à ce sous-agent, aucune supposition inventée ici).
- **Triplication R4 webhooks/universign — 3 locks sur le même périmètre, à arbitrer par COORD1** :
  - `docs/lock-t048f-universign-webhook.md` — owner `coord-20261230-015321-2983`, statut **libéré** (T-048f réattribuée à l79q par arbitrage) ;
  - `docs/lock-t048f-webhooks-universign.md` — owner **`COORD1-vague3`**, statut **locké** (19:04) ;
  - `docs/lock-t048f-webhooks-universign-route.md` — owner **`coord-20261230-014927-l79q`** (`?` initialement non identifié dans la trace RSI), statut **locké** (18:37).
  - Conflit connu entre les deux statuts `locké` sur `src/app/webhooks/universign/route.ts` + `src/lib/universign-webhook.ts` → trancher le lock retenu et libérer/l'autre (ou formaliser périmètres distincts lib/route déjà évoqués).

### d. Recommandation (sous GO)

Corriger `scripts/clean-locks.ts` sous **GO** :

1. **dry-run réel** : mode lecture seule par défaut, écriture explicitement conditionnée à `--appliquer` (jamais d'`unlinkSync`, jamais d'archivage silencieux — réécriture de la ligne `statut` uniquement, conforme à la doc T-026) ;
2. **garde `mtime < 5 min`** : ne jamais toucher un lock modifié depuis moins de 5 minutes (protection contre les sessions en écriture active et contre les purges rapprochées du cron) ;
3. **format de statut tolérant** : parser `statut`/`Statut`, `locké`/`locke`, clés `- pris :` / horodatages sans secondes (cf. purges doubles « purgé 2× » de `lock-t007` et purge de l'horodatage sans secondes de `lock-t048f`) ;
4. **sérialisation cron** : verrou d'exécution du script pour éviter deux purges concurrentes sur la même exécution.
