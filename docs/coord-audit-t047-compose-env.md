# T-047 — Audit préalable (lecture seule) : compose / .env / provisioning / routes documents

- **Tâche** : T-047 — vague audit 5/7 (COORD1)
- **Date** : 2026-12-30
- **Auteur** : sous-agent audit lecture seule (modèle `opencode-go/mimo-v2.6-flash`)
- **Mode** : **aucune modification** — GO COORD1 non accordé → plan uniquement
- **Fichiers écrits** : uniquement le présent rapport (`docs/coord-audit-t047-compose-env.md`)
- **Branche** : `phase-2-conception-design`

---

## 0. Contrôle préalable des locks — **RÉSULTAT DÉCISIF : périmètre principal VERROUILLÉ**

Un `grep` sur tous les `docs/lock-*.md` (motifs `docker-compose|.env.example|provisionner-client|documents/route`) et la lecture des fichiers trouvés donnent **5 locks actifs `statut : locké`** couvrant **l'intégralité des fichiers principaux du périmètre** :

| Fichier du périmètre                  | Lock(s) actif(s) couvrant                                                                                                                | Statut lu dans le lock                | Décision d'audit         |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- | ------------------------ |
| `docker-compose.yml`                  | `lock-t047-compose-413.md`, `lock-t047-documents-stockage-p2.md`, `lock-t048b-brevo-quota-cle-interne.md`                                | `locké` / `locké` / `locké (BLOQUÉ…)` | **NON AUDITÉ — signalé** |
| `docker-compose.prod.yml`             | mêmes 3 locks                                                                                                                            | idem                                  | **NON AUDITÉ — signalé** |
| `scripts/provisionner-client.sh`      | mêmes 3 locks                                                                                                                            | idem                                  | **NON AUDITÉ — signalé** |
| `.env.example` (racine)               | `lock-t047-documents-stockage-p2.md`, `lock-t048b-brevo-quota-cle-interne.md`, `lock-t048b-brevo-secret.md`, `lock-audit-env-postfix.md` | tous `locké`                          | **NON AUDITÉ — signalé** |
| `src/app/api/documents/route.ts`      | `lock-t047-compose-413.md`, `lock-t047-documents-stockage-p2.md`                                                                         | `locké`                               | **NON AUDITÉ — signalé** |
| `src/app/api/moi/documents/route.ts`  | **aucun**                                                                                                                                | libre                                 | audité (§2.6)            |
| `docker-compose.outils.yml`           | **aucun**                                                                                                                                | libre                                 | audité (§2.1)            |
| `docker-compose.observabilite.yml`    | **aucun**                                                                                                                                | libre                                 | audité (§2.2)            |
| `infra/docker-compose.yml`            | **aucun**                                                                                                                                | libre                                 | audité (§2.3)            |
| `infra/docker-compose.registre.yml`   | **aucun**                                                                                                                                | libre                                 | audité (§2.4)            |
| `infra/.env.example`                  | **aucun**                                                                                                                                | libre                                 | audité (§2.5)            |
| `infra/openreplay/docker-compose.yml` | **aucun**                                                                                                                                | libre                                 | lecture ciblée (§2.7)    |

**Conformité à la consigne** : les fichiers `statut=locké` n'ont **pas** été audités (ni lus en profondeur, ni planifiés ici) ; ils sont **signalés** ci-dessous. Les 3 locks se chevauchent sur les mêmes fichiers et un **conflit est déjà ouvert, non arbitré** (cf. §1.3) : c'est la première question à traiter avant tout GO.

---

## 1. FAITS — signalement des locks (fichiers non audités)

### 1.1 `lock-t047-documents-stockage-p2.md` — owner `coord-20261230-125747-k3m9`

- Horodatage : `2026-12-30T17:40:55Z` ; **`statut : locké`** (L6).
- Périmètre : P2-01 injection `PLAFOND_DOCUMENTS_MO` / `PLAFOND_DOCUMENTS_NOMBRE` dans `docker-compose.yml`, `docker-compose.prod.yml`, `scripts/provisionner-client.sh` (+ `.env.example`, commentaire `documents-stockage.ts:121`) **et** P2-02 (413 + rate-limit) dans `src/app/api/documents/route.ts` — cf. `docs/coord-audit-documents-stockage-20261230.md`.

### 1.2 `lock-t047-compose-413.md` — id `COORD1-vague3`

- **`statut : locké`** (L6), **`GO : COORD1 (vague 3), consigne explicite de prise de lock`** (L7).
- Fichiers cibles (L8) : `docker-compose.yml`, `docker-compose.prod.yml`, `scripts/provisionner-client.sh`, `src/lib/documents-stockage.ts` (commentaire seul), `src/app/api/documents/route.ts`.
- **Même tâche T-047 que le lock §1.1, mêmes fichiers** → doublon de lock déjà signalé par son owner (L9-10).

### 1.3 `lock-t048b-brevo-quota-cle-interne.md` — owner `coord-20261230-161304-23VR`

- Fichiers cibles (L5) : `.env.example`, `docker-compose.yml`, `docker-compose.prod.yml`, `scripts/provisionner-client.sh`.
- **`statut : locké (BLOQUÉ — en attente arbitrage COORD1 sur l'étanchéité central-only, aucune écriture effectuée)`** (L7).

### 1.4 Deux locks secondaires touchant `.env.example`

- `lock-t048b-brevo-secret.md` : **`statut : locké`** (L7), cible inclut `+ .env.example` (L5).
- `lock-audit-env-postfix.md` : **`Statut : locké (audit P1 lecture seule…)`** (L7), couvre la vérif de `src/lib/env.ts` **et** la « vacuité des placeholders `.env.example` » (L11).

### 1.5 Constat de synthèse

> **Les 5 fichiers « cœur » du périmètre T-047 (2 compose racine, `.env.example`, `provisionner-client.sh`, `documents/route.ts`) sont verrouillés par 3 owners différents, dont 2 sur la même tâche T-047 et 1 BLOQUÉ en attente d'arbitrage.** Aucun correctif ne peut être planifié avec certitude tant que COORD1 n'a pas arbitré : les lignes exactes citées par les locks (ex. `docker-compose.yml:67-84`, `docker-compose.prod.yml:15-49`) risquent de changer sous le plan.

**Le plan de correction détaillé de ces 5 fichiers existe déjà**, produit par l'audit P1 amont et réservé aux owners des locks : `docs/coord-audit-documents-stockage-20261230.md` (§3, lignes P2-01 et P2-02). **Je ne le duplique pas ici** (fichiers verrouillés → non audités), il est reproduit à titre de renvoi en §3.

---

## 2. FAITS — audit des fichiers NON verrouillés (lecture seule)

### 2.1 `docker-compose.outils.yml` — état : conforme, 2 observations mineures

- **État** : 6 services (`redis`, `mailpit`, `gotenberg`, `metabase`, `uptime-kuma`, `ollama`) tous sous `profiles: ["outils"]` (L17, 30, 40, 47, 57, 66) → **rien ne démarre par défaut**, conforme au principe « un simple `docker compose up` ne change rien » (L3-5) et à la dégradation silencieuse. Aucune variable d'environnement requise → **aucun impact `.env.example`**.
- **Écart mineur (E1)** : tags non épinglés `axllent/mailpit:latest` (L29) et `ollama/ollama:latest` (L66) — même famille que le constat I-06 de l'audit documents-stockage (`minio/minio:latest`). Reproductibilité / supply chain.
- **Plan de correction E1** : `docker-compose.outils.yml:29` → `axllent/mailpit:<version stable épinglée>` ; `:66` → `ollama/ollama:<tag stable>`. Fichier non verrouillé → faisable dès GO.
- **Risque** : **négligeable** (dev uniquement, profil non activé par défaut). Ordre : dernière étape.

### 2.2 `docker-compose.observabilite.yml` — état : structurellement sain, 1 écart de documentation

- **État** : stack GlitchTip autonome (projet `-p midaserp-observabilite`), images épinglées (`postgres:17-alpine`, `valkey/valkey:8-alpine`, `glitchtip:v6.2`), healthchecks OK, réseau externe `midaserp_web` déclaré (L96-98), labels Traefik (L76-82). Variables `${GLITCHTIP_DB_PASSWORD:?}`, `${GLITCHTIP_SECRET_KEY:?}`, `${GLITCHTIP_DOMAINE:?}` en **fail-fast délibéré** (L29, 54, 55) : c'est un empilement **central VPS** lancé à la main avec env inline (L16-19) — l'échec précoce y est **conforme** (la règle « jamais d'erreur si absente » s'applique aux variables _optionnelles applicatives_ des conteneurs clients, pas aux secrets d'infra centrale exigés à l'amorçage).
- **Écart (E2)** : le commentaire L14-15 référence `docker-compose.openreplay.yml, si présent` — **ce fichier n'existe pas à la racine** (openreplay vit dans `infra/openreplay/docker-compose.yml`, avec profil `otel` par défaut). Dérive de doc qui peut faire échouer un opérateur qui cherche le mauvais chemin.
- **Plan de correction E2** : `docker-compose.observabilite.yml:14` → remplacer « `(docker-compose.openreplay.yml, si présent)` » par « `(infra/openreplay/docker-compose.yml, profil otel désactivé par défaut)` ».
- **Point non vérifié (verrouillé)** : la doc L5-6 renvoie à `.env.example` et `scripts/provisionner-client.sh` pour `SENTRY_DSN`/`NEXT_PUBLIC_SENTRY_DSN` → **non audités (locks)**, reporté en §4.
- **Risque** : **nul** (commentaire seul).

### 2.3 `infra/docker-compose.yml` — état : **conforme, aucun écart**

- **État** : Traefik + Unleash, 4 variables exigées en `:?` : `ACME_EMAIL` (L29), `UNLEASH_DB_PASSWORD` (L45, 59), `UNLEASH_API_TOKEN` (L64), `UNLEASH_DOMAINE` (L74).
- **Vérification croisée** : les 4 sont **présentes dans `infra/.env.example`** (L1 `ACME_EMAIL`, L5 `UNLEASH_DB_PASSWORD`, L9 `UNLEASH_DOMAINE`, L16 `UNLEASH_API_TOKEN`) → **alignement 1:1, aucun manque**.
- **Risque résiduel connu** (informatif, aucun correctif proposé) : `/var/run/docker.sock` monté en `:ro` pour Traefik (L35) — standard Traefik, surface d'attaque assumée et documentée.

### 2.4 `infra/docker-compose.registre.yml` — état : **conforme, aucun écart**

- **État** : db/redis/migrate/app, build multi-target (`target: migrator` L92 pour migrate, runner pour app L113-115) — **cohérent avec les cibles Docker `deps/builder/migrator/cron/runner`**.
- **Secrets central-only** : couverts par `env_file: .env.registre` (L96-99 migrate, L128-129 app) qui injecte **toutes** les variables du fichier, commentaires L123-125 explicitant « secrets central-only » → **pas de secret mal propagé** : aucune variable n'a besoin d'être déclarée individuellement, l'`env_file` fait le travail. `SESSION_SECRET` re-déclarée en `environment` en `:?` pour échouer tôt (L131) — volontaire et documenté (L126-127).
- **Volumes GED/documents/chatter** bien montés (L140-143), avertissement explicite sur `MINIO_ENDPOINT` (L136-139).
- **Risque résiduel** (informatif) : `.env.registre` non versionné (gitignoré, L20-21) → dépendance totale au runbook `docs/runbook-deploiement-prod.md` §2.2 ; `${REGISTRE_TAG:-latest}` (L84, 109).

### 2.5 `infra/.env.example` — état : **aligné, aucun écart**

- Contient exactement les 4 variables requises par `infra/docker-compose.yml` (cf. §2.3) avec placeholders commentés (`changez-moi-avec-une-valeur-aleatoire-longue`, L5, L16) et consigne de propagation du jeton Unleash vers chaque conteneur client (L14-15).
- **Écart (E3, à trancher)** : les variables `GLITCHTIP_DB_PASSWORD`, `GLITCHTIP_SECRET_KEY`, `GLITCHTIP_DOMAINE` (exigées en `:?` par `docker-compose.observabilite.yml`) sont **absentes de `infra/.env.example`** — le fichier d'exemple d'infra ne couvre pas la stack observabilité. Leur absence est _peut-être_ assumée (env inline au lancement, cf. §2.2), mais rien ne le documente dans `infra/.env.example`.
- **Plan de correction E3 (optionnel, à décision COORD1)** : ajouter en fin de `infra/.env.example` un bloc commenté `# Observabilité GlitchTip (lancé avec env inline, cf. docker-compose.observabilite.yml)` listant les 3 variables. **Risque : nul** (fichier non verrouillé, ajout purement documentaire ; ne rien déclarer en `:?` côté autre compose).
- **Non vérifié (verrouillé)** : présence/absence de `GLITCHTIP_*` et `SENTRY_*` dans `.env.example` **racine** → lock actif, report §4.

### 2.6 `src/app/api/moi/documents/route.ts` — état : **conforme, aucun écart**

- **`verifierDroit` absent, mais c'est le pattern documenté et voulu** : la MATRICE `documents` n'accorde à `artiste` **aucun** droit table-wide, et le commentaire interne le dit explicitement — `src/lib/autorisation.ts:162-170` : « _L'accès en lecture scopé de l'artiste à ses propres documents passe par GET /api/moi/documents, pas par cette matrice table-wide (même logique que /mes-evenements et /mes-paiements)_ ». C'est exactement l'exception AGENTS.md (« accès scopé par ligne via `/api/moi/*` (jointure `utilisateurs.artiste_id`) »).
- **Pattern identique aux routes sœurs** : `grep verifierDroit|obtenirSession` sur `src/app/api/moi/` → les 3 routes (`paiements`, `evenements`, `documents`) utilisent toutes `obtenirSession` + contrôle de rôle, **zéro** appel `verifierDroit` → cohérence interne vérifiée.
- **Dégradation silencieuse (D13)** : `gedActive()` faux → `return NextResponse.json([])` (L19-21), aucun throw. GED désactivée → réponse vide propre.
- **Scoping strict** : `artisteId` de l'utilisateur (L23-31) + `inArray(typeDocument, ["contrat", "attestation"])` (L45) + `retireLe IS NULL` (L46) → jamais de facture ni de document d'un autre artiste ; `artisteId` absent → `[]` (L29-31), pas d'erreur.
- **Aucune écriture** dans cette route (GET seul) → pas de droit d'écriture à contourner.
- **Plan de correction** : **aucun** (0 écart). Risque : nul.

### 2.7 `infra/openreplay/docker-compose.yml` — lecture ciblée du header (L1-50)

- Adaptation Traefik documentée, `caddy` supprimé, port MinIO hôte retiré, services `otel` derrière **profil désactivé par défaut** (L13-19) → conforme « rien ne change sans action explicite ». Aucune anomalie relevée dans le périmètre de l'audit sur cette lecture (le fichier complet n'a pas été audité ligne à ligne — hors enjeu T-047).

---

## 3. Plan de correction — ordre de passage (global, pour GO)

> Les étapes 1-2 portent sur des fichiers **verrouillés** : elles sont **subordonnées à l'arbitrage COORD1 (étape 0)** et au maintien/levée des locks. Le détail technique figure dans `docs/coord-audit-documents-stockage-20261230.md` (P2-01, P2-02) — je le référence sans le redévelopper (fichiers non audités ici).

| Ordre | Étape                                                                                                                                               | Fichiers + lignes                                                                                                                                                       | Changement                                                                                                                                                                                                                                                                                              | Verrouillé ?      | Risque                                                                                                       |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- | ------------------------------------------------------------------------------------------------------------ |
| **0** | **Arbitrage COORD1 des 3 locks** (§1.1-1.3) : trancher le doublon T-047 ×2 et le BLOQUÉ T-048b (`BREVO_QUOTA_CLE_INTERNE`, étanchéité central-only) | `docs/lock-t047-*.md`, `docs/lock-t048b-brevo-quota-cle-interne.md`                                                                                                     | Désigner 1 owner unique des fichiers compose/provisioning, ou séparer les chantiers (PLAFOND vs BREVO) par blocs de lignes distincts                                                                                                                                                                    | **OUI**           | **Élevé si ignoré** (2 implémentations concurrentes sur les mêmes lignes → conflit git + doubles injections) |
| 1     | **P2-01** injection quotas GED (plan de l'audit amont, cf. renvoi §1.1)                                                                             | `docker-compose.yml:67-84` (bloc `environment` app), `docker-compose.prod.yml:15-49`, `scripts/provisionner-client.sh`, commentaire `src/lib/documents-stockage.ts:121` | Ajouter `PLAFOND_DOCUMENTS_MO: ${PLAFOND_DOCUMENTS_MO:-}` + `PLAFOND_DOCUMENTS_NOMBRE: ${PLAFOND_DOCUMENTS_NOMBRE:-}` (modèle `PLAFOND_CONTACTS_EMAIL`), les écrire dans le `.env` généré par le provisioning, corriger le commentaire faux                                                             | **OUI** (3 locks) | **Faible** : additif, `:-` = dégradation silencieuse si absent ; QA : `npm run check:env`                    |
| 2     | **P2-02** pré-contrôle upload → 413 + rate-limit                                                                                                    | `src/app/api/documents/route.ts` (~L112 `formData()`, avant ; L143 contrôle taille)                                                                                     | Reprendre le pré-contrôle `content-length` de `contacts/import/route.ts:32-50` → **413 avant `formData()`**, conserver le contrôle `fichier.size`, brancher `estLimite` (`documents:upload:<userId>`)                                                                                                   | **OUI** (2 locks) | **Faible-moyen** : chemin d'upload critique → test ciblé obligatoire (413, upload normal, upload > plafond)  |
| 3     | E2 doc observabilité                                                                                                                                | `docker-compose.observabilite.yml:14`                                                                                                                                   | Corriger la référence `docker-compose.openreplay.yml` → `infra/openreplay/docker-compose.yml`                                                                                                                                                                                                           | non               | nul                                                                                                          |
| 4     | E1 épinglage tags outils                                                                                                                            | `docker-compose.outils.yml:29`, `:66`                                                                                                                                   | Épingler `mailpit` et `ollama`                                                                                                                                                                                                                                                                          | non               | négligeable (dev)                                                                                            |
| 5     | E3 bloc GLITCHTIP (optionnel, décision COORD1)                                                                                                      | `infra/.env.example` (fin de fichier)                                                                                                                                   | Ajouter bloc commenté des 3 variables `GLITCHTIP_*`                                                                                                                                                                                                                                                     | non               | nul (doc seule)                                                                                              |
| **6** | **QA complet** (ordre CI)                                                                                                                           | —                                                                                                                                                                       | `npm run check:env` (alignement `.env.example` ↔ compose+provisioning, `package.json:33`) → `npm.cmd run lint` → `npm.cmd test` → `npm.cmd run build`. _Note : `scripts/run-qa.mjs:155-160` n'inclut PAS `check:env` ni `check-docker-env` ; les lancer manuellement après toute modification compose._ | —                 | —                                                                                                            |

---

## 4. Écarts DÉFÉRÉS (fichiers verrouillés — non audités, à traiter après levée des locks)

Ces points sont **signalés, pas audités** (consigne §0) :

1. **Alignement `.env.example` ↔ `docker-compose.yml` / `.docker-compose.prod.yml` ↔ `provisionner-client.sh`** : non vérifié (4 locks). **Outil déjà prêt** : `npm run check:env` (`scripts/check-env-alignment.mjs`) — l'exécuter en premier après levée des locks fournira l'état des écarts en une commande (il ne couvre que les 2 compose racine + provisioning ; `check-docker-env.mjs` reste non câblé — cf. `docs/remaining-work.md:2`).
2. **Variables `SENTRY_DSN` / `NEXT_PUBLIC_SENTRY_DSN`** : renvois du commentaire `docker-compose.observabilite.yml:5-6` vers `.env.example` + `provisionner-client.sh` → à confirmer après levée des locks.
3. **`BREVO_QUOTA_CLE_INTERNE`** (lock T-048b BLOQUÉ) : écart déjà documenté ailleurs (`docs/coord-coord-20261230-133014-az2a-report.md:775` : les scripts check ne détectent pas l'écart `.env.example` ↔ compose pour BREVO/FEEDBACK) → **dépend de l'arbitrage étape 0**.
4. **P2-01 / P2-02** : plan complet déjà produit dans `docs/coord-audit-documents-stockage-20261230.md` §3 (lignes P2-01, P2-02) + §5 questions à COORD1 — en attente des locks.

---

## 5. PREUVES (citations exactes)

- `docs/lock-t047-compose-413.md:6` → `- statut : locké` ; `:7` → `- GO : COORD1 (vague 3), consigne explicite de prise de lock` ; `:8` → `- fichiers cibles : docker-compose.yml, docker-compose.prod.yml, scripts/provisionner-client.sh, src/lib/documents-stockage.ts (commentaire seul), src/app/api/documents/route.ts` ; `:9-10` → `- conflits signalés (non arbitrés ici, reportés à COORD1) : docs/lock-t047-documents-stockage-p2.md (owner coord-20261230-125747-k3m9, statut locké, même tâche T-047, mêmes fichiers)`.
- `docs/lock-t047-documents-stockage-p2.md:6` → `- statut : locké` ; `:4` → périmètre incluant `(+ .env.example, commentaire src/lib/documents-stockage.ts:121) et src/app/api/documents/route.ts`.
- `docs/lock-t048b-brevo-quota-cle-interne.md:5` → `- fichier cible : .env.example, docker-compose.yml, docker-compose.prod.yml, scripts/provisionner-client.sh` ; `:7` → `- statut : locké (BLOQUÉ — en attente arbitrage COORD1 sur l'étanchéité central-only, aucune écriture effectuée)`.
- `docs/lock-t048b-brevo-secret.md:7` → `- **statut** : locké` ; `:5` → `- **cible** : src/app/api/brevo/reserver-envoi/route.ts + test colocalisé route.test.ts (+ .env.example)`.
- `docs/lock-audit-env-postfix.md:7` → `- **Statut** : **locké** (audit P1 lecture seule — aucun fichier modifié hors ce lock)` ; `:11` → « vacuité des placeholders `.env.example` ».
- `src/lib/autorisation.ts:162-170` → « GED. MC exclu par défaut… L'accès en lecture scopé de l'artiste à ses propres documents passe par GET /api/moi/documents, pas par cette matrice table-wide » + `documents: { administrateur: [...], gestionnaire: [...] }` (aucun `artiste`).
- `src/app/api/moi/documents/route.ts:12-21` → `obtenirSession` + `if (session.role !== "artiste") … 403` + `if (!(await gedActive())) return NextResponse.json([])` ; `:44-47` → `eq(documents.artisteId, utilisateur.artisteId), inArray(documents.typeDocument, ["contrat", "attestation"]), isNull(documents.retireLe)`.
- `infra/docker-compose.yml:29,45,64,74` (4 × `:?`) vs `infra/.env.example:1,5,9,16` (les 4 mêmes noms) → alignement vérifié.
- `infra/docker-compose.registre.yml:96-99,128-129` → `env_file: - .env.registre` ; `:131` → `SESSION_SECRET: ${SESSION_SECRET:?…}` ; `:92` → `target: migrator`.
- `docker-compose.observabilite.yml:14` → `# reverse-proxy partagé (infra/docker-compose.yml) et du chantier OpenReplay (docker-compose.openreplay.yml, si présent)` — fichier introuvable à la racine (`glob docker-compose*.yml` : 4 fichiers, aucun `openreplay`).
- `docker-compose.outils.yml:29` → `image: axllent/mailpit:latest` ; `:66` → `image: ollama/ollama:latest` ; tous les services `profiles: ["outils"]`.
- `package.json:33` → `"check:env": "node scripts/check-env-alignment.mjs"` ; `scripts/run-qa.mjs:155-160` → séquence `Lint → Typecheck → Tests → Build` (sans `check:env`).
- `docs/coord-audit-documents-stockage-20261230.md:54-55` → lignes P2-01 (injection `PLAFOND_DOCUMENTS_*`, `docker-compose.yml:67-84`, `docker-compose.prod.yml:15-49`, commentaire `documents-stockage.ts:121` « faux ») et P2-02 (`formData()` L112 avant contrôle L143, précedent 413 `contacts/import/route.ts:32-50`).

---

## 6. AUCUN COMMIT · aucun fichier modifié

- **Aucun `git commit`, aucun push, aucun `docker`, aucun lint/build/test exécuté, aucun fichier du bus touché.**
- **Aucune modification** de `.yml`, `.env.example`, `scripts/**`, `src/**` : les fichiers du périmètre n'ont été **lus que si non verrouillés** ; les fichiers verrouillés n'ont pas été audités.
- **Seul fichier créé** : `docs/coord-audit-t047-compose-env.md` (le présent rapport), conformément à la règle « unique fichier d'écriture ».

---

## 7. RISQUES

| #   | Risque                                                                                                                                                                | Niveau       | Atténuation                                                                                           |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ | ----------------------------------------------------------------------------------------------------- |
| R1  | **Doublon de lock T-047** (2 owners, mêmes fichiers) + 3e lock T-048b BLOQUÉ → 2 implémentations concurrentes possibles sur `docker-compose.yml:67-84` / `prod:15-49` | **Élevé**    | Arbitrage COORD1 **avant** tout GO (étape 0) ; n'exécuter qu'un seul owner par bloc de lignes         |
| R2  | Un plan rédigé sur des lignes figées devient faux si un owner modifie le compose entre-temps                                                                          | Moyen        | Étape 0 → re-vérifier les lignes (ou faire relire le plan par l'owner en place) juste avant exécution |
| R3  | Correction P2-02 (413) sur route d'upload si elle casse un client existant (proxy qui n'envoie pas `content-length`)                                                  | Faible-moyen | Reprendre exactement le précedent `contacts/import` déjà en prod ; tests ciblés 413/normal            |
| R4  | Oubli de `npm run check:env` (pas dans `run-qa.mjs`) → écart `.env.example`/compose non détecté                                                                       | Faible       | Étape 6 obligatoire dans la QA                                                                        |
| R5  | Fichiers secondaires (outils/observabilite/infra) modifiés par erreur en croyant les couvrir                                                                          | Faible       | Périmètre strict listé en §2 ; ces fichiers ne sont **pas** ceux des locks                            |

---

## 8. PROCHAINE ACTION — prêt pour GO ?

**Audit livré, mais GO NON RECOMMANDÉ en l'état** pour l'étape « correction » :

1. ✅ **Prêt** : audit des 7 fichiers non verrouillés (§2) — 3 écarts mineurs E1-E3 + 0 écart sur `/api/moi/documents` et l'infra.
2. ⛔ **Bloqué** : les 5 fichiers cœur du périmètre sont **verrouillés** (§1) → plan de correction détaillé **déféré** (§4), déjà produit ailleurs pour P2-01/P2-02.
3. 🔎 **GO recommandé uniquement après** : (a) arbitrage des 3 locks par COORD1, (b) levée/confirmation du lock retenu, (c) re-vérification des lignes citées. Ensuite, exécution dans l'ordre de §3 (étapes 1 → 6).

---

## 9. QUESTIONS POUR COORD1

1. **Arbitrage des locks (bloquant)** : `lock-t047-compose-413.md` (id `COORD1-vague3`, « GO vague 3 ») et `lock-t047-documents-stockage-p2.md` (owner `…k3m9`) couvrent **les mêmes fichiers pour la même tâche** ; `lock-t048b-brevo-quota-cle-interne.md` (BLOQUÉ) ajoute `.env.example` + mêmes compose. **Lequel garde-t-on, et sur quel bloc de lignes ?** Faut-il fusionner T-047 + T-048b en un seul passage compose (injection `PLAFOND_*` + `BREVO_QUOTA_CLE_INTERNE` en une édition) pour éviter 2 allers-retours ?
2. **Étendue de l'audit différé** : faut-il, après levée des locks, **re-déclencher une passe T-047** sur les 5 fichiers cœur (alignement `.env.example` ↔ compose ↔ provisioning, injection `SENTRY_*`, plan P2-01/P2-02 revu ligne à ligne), ou vous suffit-il du plan déjà produit dans `docs/coord-audit-documents-stockage-20261230.md` ?
3. **E3 — GlitchTip** : les 3 variables `GLITCHTIP_*` doivent-elles être documentées dans `infra/.env.example` (bloc commenté), ou l'env inline au lancement (documenté dans le header du compose) est-il assumé ?
4. **E1 — tags `:latest`** (`mailpit`, `ollama` dans `docker-compose.outils.yml`) : à épingler maintenant (correctif trivial non verrouillé) ou à rattacher à une revue unique des tags image du dépôt ?
5. **QA** : confirmer que `npm run check:env` doit être ajouté à la séquence `scripts/run-qa.mjs` (aujourd'hui absent) — hors périmètre T-047, à rattacher à `docs/remaining-work.md:2`.
