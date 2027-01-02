# RSI14-F3 — Audit PROCESS / INFRA / RGPD / CI / GOUVERNANCE (granularité fine)

**Date** : 2027-01-02  
**Auteur** : sous-agent audit (RSI 14-F3, passe 3/3 « RSI TRIPLE granularité fine », directive opérateur 2027-01-02)  
**Base auditée (SHA origin/main, fetch initial)** : `5aa0193e0eac72f974629088ed23e96bb401548a` (`5aa0193e fix(a11y): solde V-MAQ-s règle button...`, 2027-01-02T04:57:51Z)  
**Périmètre** : lecture seule (`git show origin/main:<fichier>` + API GitHub actions/releases/tags). **AUCUN correctif code/config appliqué.**  
**Écritures (exclusives)** : `docs/rsi-findings/rsi14f3-process-infra-rgpd-2027-01-02.md`, `docs/rsi-recherches/30-rsi14f3-process.md`.

---

## 0. Synthèse exécutive

| Axe | Score | Verdict |
|---|---:|---|
| CI/CD | 17/20 | Solide (build+e2e+docker, Node 22, npm ci, audit high, cache). Lacunes : pas de deploy auto, actions non épinglées SHA, dry-run migration dernier run en échec (ancien SHA). |
| Docker/infra | 18/20 | Bon durcissement (non-root, healthchecks, réseau demo isolé, interpolation .env sûre). Lacunes : images non épinglées digest, receivers alerting null (démo), nom compose monitoring absent du repo. |
| RGPD | 16/20 | Fondations bonnes (consentement OpenReplay, sanitisation Sentry, purges auto, confidentialité détaillée). Écarts : défaut traces Sentry incohérent, `PURGE_WEBHOOKS_JOURS` absent .env.example/env.ts, métriques adoption non déclarées explicitement. |
| Scripts/gouvernance | 16/20 | Garde-fous RSI présents (append-only/protégés/UTF-8). Écarts : `docs/coord-protocol.md` en UTF-16 LE BOM (FF FE) sur origin, seed non idempotent (connu), mojibake commentaires demo compose. |
| Dettes maîtrisées | 15/20 | Dettes tracées/conscientes. Restent actions opérateur (clés, VPS drill, WSL2, décision deps PDF, etc.). |
| **TOTAL** | **82/100** | **Aucun P0 constaté** (pas de blocage démo GO / pas d'illégalité évidente). Risques principaux P2/P3, 1 P1 de gouvernance (BOM coord-protocol sur origin). |

---

## 1. OBSERVE — preuves (5 volets)

### 1.a CI/CD

| Élément | Preuve (origin/main) | Verdict |
|---|---|---|
| Workflow CI principal | `.github/workflows/ci.yml` : jobs `build` (checkout@v4, setup-node@v4 node 22 + cache npm, `npm ci`, `npm audit --audit-level=high`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`) ; `e2e` (needs build, postgres:17-alpine service, playwright chromium, copie static/public standalone, `npm run test:e2e` avec diagnostic step-summary/annotations, artifact playwright-report 7j) ; `docker` (needs build, buildx, tag `git describe --tags --always`, build sans push). | Conforme / robuste. |
| Concurrency CI | `group: ci-${{ github.ref }}`, `cancel-in-progress: true`. | OK. |
| Workflow integration | `.github/workflows/integration.yml` : déclencheur push/PR paths ciblés (`src/integration/**`, schéma, ledger, package, vitest, workflow, `drizzle/**`) + workflow_dispatch ; postgres:16-alpine service ; Node 22 cache npm ; attente pg_isready ; migrations via `npx tsx scripts/appliquer-migrations-autocommit.ts` ; `npm run test:integration` ; artifact coverage 7j. | OK (ciblé). |
| Workflow migration-dryrun | `.github/workflows/migration-dryrun.yml` : workflow_dispatch + cron `30 4 * * *` ; postgres:17-alpine ; 3 cycles (apply autocommit, `check:migrations`, ré-apply idempotence, `drizzle-kit generate` => "No schema changes") ; résumé échec en step summary. | Design OK (défensif). |
| Derniers runs GitHub (API) | CI run **#310** (id `53251179257`, `push`, head_sha `5aa0193e0eac72f974629088ed23e96bb401548a`, 2027-01-02T04:58:18Z) = **success**. Integration run `53232112569` (head_sha `feee6f3054b8a1c31b0826a4e7fd02b9b429dbf5`, 2027-01-02T01:52:31Z) = **success** (ancien SHA, pas HEAD). Migration Dry-Run run `53142324573` (head_sha `347a1ea48165109c628aab41a56c9167fe266d37`, 2027-01-01T13:03:32Z) = **failure** (ancien SHA). | CI HEAD vert ; integration non rejouée sur HEAD ; dry-run dernier connu en échec sur ancien SHA. |
| Tags/releases | Tags : `v1.0.3` (1de49d2), `v1.0.2` (d3ac222), `v1.0.1` (17ae9df), `v1.0.0` (63a74bb). | OK. |
| Lacunes CI | Pas de workflow deploy/release automation. Actions épinglées par tag majeur (`@v4/@v6`) non par SHA (supply-chain). Build docker CI sans push/scan/signature. Integration ne couvre pas tous les chemins métier (paths filtrés). Migration-dryrun échec ancien non investigué ici (lecture seule). | À traiter. |

### 1.b Docker / infra

| Élément | Preuve | Verdict |
|---|---|---|
| Dockerfile | Multi-stage `deps/builder/migrator/cron/runner/sauvegarde` sur `node:22-alpine`. `runner` : USER non-root `nextjs:nodejs` (uid/gid 1001), `HOSTNAME=0.0.0.0`, `PORT=3000`, copie standalone + node_modules + src pour MCP copilote, `mkdir` volumes avec chown, `CMD ["node","server.js"]`. `migrator` : `CMD ["npx","--no-install","tsx","scripts/appliquer-migrations-autocommit.ts"]`. | OK (cohérent attentes). |
| Build args / NEXT_PUBLIC | `NEXT_PUBLIC_OPENREPLAY_*` et `NEXT_PUBLIC_SENTRY_*` passés en ARG/ENV au build (figés bundle) — cohérent commentaire. | OK. |
| Cron image | Crontab root : trad vitrine 03:00, trad interface 03:15, purge 04:00 dim, relances prospection hourly, dispatcher webhooks `* * * * *`, renouveler abonnements 05:00, fermer tickets SAV 05:30, reset quotas SAV 00:00 1er du mois. | OK (large couverture). |
| Sauvegarde image | `postgresql17-client` + `age` + `aws-cli`, cron 02:00, script `sauvegarde-chiffree.sh`. | OK (version PG alignée 17). |
| docker-compose.demo.yml | Interpolation `.env` `${VAR:-defaut}` (SESSION_SECRET, Brevo, Stripe, DeepL, VAPID, webhooks, CHIFFREMENT_CLE, etc.) ; défauts sûrs/vides = dégradation silencieuse. `app` dépend de `migrate` `service_completed_successfully` ; healthcheck `/api/health`. `seed-demo` sur target `cron` (a node_modules+src) — commentaire explicatif. Réseau `midaserp_demo_network` isolé. `DEMO_MODE/NEXT_PUBLIC_DEMO=true`, `DEMO_AUTORISER_PRODUCTION=false`. | OK. |
| docker-compose.demo.yml (écarts) | Commentaires mojibake visibles (`IntAcgrations`, `sA r`, `A-02 bouton dAcsactivAc`) — encodage/édition passée, non bloquant runtime. SENTRY_TRACES_SAMPLE_RATE fixé à `1.0` (demo) mais incohérent avec défaut code 0.1 (voir RGPD). | P3 doc/encodage ; P2 cohérence RGPD. |
| Monitoring | `monitoring/alertmanager.yml` : statique, receivers `null` (aucune notif externe), inhibition P1>P2/P3, routes par sévérité, templates ref `/etc/alertmanager/templates/*.tmpl`. `prometheus.yml` : scrape app/node/postgres/cadvisor/traefik/blackbox/alertmanager/unleash/glitchtip, file_sd clients. `monitoring/docker-compose.monitoring.yml` **absent** de `origin/main` (vérifié `git ls-tree`). | Configs statiques valides ; absence compose monitoring = écart doc/packaging (à confirmer intention). |
| Loadtests | `loadtests/common.js` : k6, BASE_URL/DEMO creds paramétrables, métriques custom, seuils p95<500 et <1% erreurs, headers API publique, pause humaine. Import `http` en fin de fichier (inhabituel mais fonctionnel en k6). | OK (usage local/staging). |

### 1.c RGPD

| Élément | Preuve | Verdict |
|---|---|---|
| Sanitisation Sentry | `src/lib/sentry-sanitize.ts` : masquage email/téléphone, suppression query string, suppression headers sensibles/cookies/body env, conservation user.id uniquement si pseudonymisé hex, `beforeSend`/`beforeSendTransaction` câblés client+serveur (`src/sentry.server.config.ts`, `src/instrumentation-client.ts`). Défaut `TAUX_ECHANTILLONNAGE_TRACES_DEFAUT = 0.1`. | Conforme intention V-COMP. |
| Confidentialité | `src/app/confidentialite/page.tsx` : finalités, bases légales, destinataires (hébergeur, registre, Brevo, Stripe, DeepL, OpenReplay auto-hébergé, VAPID, GlitchTip/Sentry), transferts UE, durées (session 12h, erreurs 90j, webhooks 180j défaut, audit_log « aucune purge auto par défaut, décision opérateur », demandes amélioration conservées temps traitement), cookie session, droits/CNIL, section OpenReplay conditionnée à `NEXT_PUBLIC_OPENREPLAY_PROJECT_KEY`. | Bon niveau (honnête). |
| OpenReplay consentement | `src/lib/openreplay.ts` : clé consentement localStorage `midas:suivi-ux-consentement`, `consentementSuiviAccorde()` fail-closed, pas de démarrage sans consentement ni sans project key, `retirerConsentementSuivi()` discard + suppression, pages sensibles exclues (`/login`, `/confidentialite`, `/mentions-legales`, `/repondre`, `/vitrine`, `/widget`), `domSanitizer`/masquage PII, pseudonymisation identité. `src/components/suivi-ux-client.tsx` déclenche `demarrerSuiviUx`. Attributs `data-openreplay-*` présents dans UI. | Actif en prod **uniquement si** clé projet configurée ET consentement donné ; par défaut non actif. OK. |
| Purge webhooks / données temporaires | `src/scripts/purger-donnees-temporaires.ts` : purge `erreurs_application` (PURGE_LOGS_HEURES défaut 2160h), exports temp (24h), orphelins MinIO (720h si MINIO_ENDPOINT), `webhooks_stripe_traites` (`PURGE_WEBHOOKS_JOURS` défaut 180j) — suppression lignes entières. Audit_log explicitement non purgé (commentaire code). Demandes_amelioration non purgées. | Conforme. |
| Écart .env.example / env.ts | `.env.example` expose `SENTRY_TRACES_SAMPLE_RATE=1.0` + commentaire « 1.0 par défaut » ; `env.ts` valide 0..1 mais sans défaut ; code applique défaut 0.1. `docker-compose.demo.yml` force 1.0. `PURGE_WEBHOOKS_JOURS` utilisé par script (défaut 180) mais **absent** de `.env.example` et absent du schema `env.ts`. | Incohérence P2 (minimisation/contrat config). |
| Métriques adoption | `src/lib/metrics-adoption.ts` : agrégats only (WAU/MAU/stickiness/volumes), pas d'identifiant exposé, commentaire « À déclarer dans /confidentialite lors de l'activation de la section pilotage ». `confidentialite/page.tsx` ne mentionne pas explicitement cette mesure d'audience interne agrégée. | Écart transparence P2/P3 (LEARNING). |
| Audit log / demandes_amelioration | `audit_log` : aucune purge auto (code + confidentialité l'indiquent) — décision opérateur requise. `demandes_amelioration` : non purgé, déclaré « conservées le temps du traitement du retour ». | Statut clair mais décision opérateur ouverte. |

### 1.d Scripts / gouvernance

| Élément | Preuve | Verdict |
|---|---|---|
| rsi-loop.ts | `scripts/rsi-loop.ts` : append-only JSONL (`appendJsonl`), `PROTECTED_RSI_FILES` refuse écrasement `rsi-history.md/rsi-rules.md/rsi-pending-approvals.md`, `ensureFileWithHeader`, dédup règles/pending, UTF-8 explicite, args `--deep --once`. | Garde-fous conformes (incident RSI7b pris en compte). |
| eta-calcul.ts | `scripts/eta-calcul.ts` : miroir embarqué de la matrice (types, bases, nObs, confiance, aliases), source citée `docs/eta-matrice-calibration.md v1.0`. | Cohérent (miroir manuel, spot-check). |
| eta-matrice-calibration.md | `docs/eta-matrice-calibration.md` v1.0 (2027-01-02) présent, table base + coefficients + règle wall-clock=max×coeff+coordination. | Cohérent. |
| coord-polling.ts | `scripts/coord-polling.ts` : UTF-8 stdout/stderr forcé, file FIFO in-memory, retry/DLQ, pattern `setTimeout` récursif ref gardé (bug exit daemon corrigé 2027-01-01). | OK. |
| coord-automation.ts | `scripts/coord-automation.ts` : UTF-8 stdout/stderr forcé, daemons (polling 1s, status 5min, health 1min, rsi-loop 1h), `forcerUTC()` normalise ISO vers Z. | OK. |
| creer-admin / creer-editeur | `src/db/creer-administrateur.ts`, `src/db/creer-editeur.ts` existent (chemins réels ; prompt mentionne `scripts/creer-admin/editeur`). | OK (nommage réel différent du raccourci). |
| db:seed | `src/db/seed.ts` : grille paliers + comptes Brevo ; pas d'upsert visible (dette connue non idempotent). | Dette connue P2. |
| provisionner-client.sh | `scripts/provisionner-client.sh` : persistance mot de passe MinIO par client (`.clients/<sous-domaine>.env`, chmod 700/600), priorité env > fichier > génération ; vars optionnelles par défaut vide. | Idempotence MinIO traitée. |
| master-directives n°11-bis | Présent : réautorisation `opencode/iceman-free` human-in-the-loop, surveillance TO-1 maintenue, constats 429/sondes. | Cohérent. |
| coord-protocol §11.15 | §11.15 présent. **Mais** `docs/coord-protocol.md` est encodé UTF-16 LE BOM sur origin (octets `FF FE 23 00...`, taille 109344 ; vérifié via `git show` -> bytes). Rendu mojibake en vue UTF-8 (`R�gle`, `v�rifi�`). | **P1 gouvernance/encodage**. |
| rsi-rules RSI-TO | `docs/rsi-rules.md` contient RSI-TO + mise à jour 2027-01-02 (iceman réautorisé human-in-the-loop, TO-1 maintenu, matrice révisée). | Cohérent avec addendum. |

### 1.e Dettes connues tracées (statut audit)

| Dette | Statut observé | Priorité | Action |
|---|---|---:|---|
| COORDN-G deps PDF en working tree | Dette connue (directive : NE PAS toucher). Non touché. | P2 | Décision opérateur (conserver/rejeter/committer séparément). |
| Logo binaire absent | Dette connue (TODO code). | P3 | Fournir asset + intégration ciblée. |
| Ollama indisponible (bootstraps) | Confirmé rsi-rules (sonde 2027-01-02 : `ollama/qwen2.5-coder:14b-instruct-q3_K_M` model not found). | P2 | Réinstaller modèle ou corriger bootstrap fallback. |
| WSL2 différé | Décision opérateur. | P3 | Planifier quand poste prêt. |
| Clés Stripe pending | `.env.example`/compose vides ; attente opérateur. | P1 opérateur (business) | Fournir clés test/prod + webhook secret via canal sûr. |
| Emails feedback pending | Vars Brevo feedback vides par défaut. | P2 opérateur | Renseigner BREVO_CLE_API_TRANSACTIONNEL + destinataire/expéditeur validé. |
| V-MAQ-s contournements inline redondants | Dette tracée ; non touché. | P3 | Nettoyage ciblé UI après gel. |
| Mojibake console patterns (faux positifs ×5) | Dette tracée ; coord scripts forcent UTF-8 stdout/stderr. | P3 | Garder non-régression. |
| Migration-dryrun dernier run failed (ancien SHA) | Run 53142324573 failure sur `347a1ea4` (2027-01-01). Pas de run sur HEAD. | P2 | Relancer workflow_dispatch sur main HEAD, corriger cause racine. |

## 2. ANALYZE — score /100 et risques

### 2.1 Sous-scores

- **CI/CD — 17/20** : pipeline complet (lint/typecheck/test/build/e2e/docker), audit high, cache npm, Node 22, concurrency. (-1 actions non pin SHA, -1 pas de deploy/scan image, -1 dry-run échec ancien + intégration non sur HEAD).
- **Docker/infra — 18/20** : multi-stage propre, non-root, healthchecks, crons explicites, compose demo isolée + interpolation sûre, provisioner MinIO idempotent. (-1 images non pin digest, -1 monitoring compose absent/receivers null).
- **RGPD — 16/20** : consentement + exclusion pages sensibles + masquage, sanitisation Sentry, purges auto erreurs/webhooks, politique détaillée. (-2 incohérences config défaut traces/PURGE_WEBHOOKS_JOURS, -1 transparence métriques adoption, -1 décisions rétention opérateur ouvertes).
- **Scripts/gouvernance — 16/20** : RSI loop durci, ETA miroir, UTF-8 forcé daemons, GV-07/RSI-TO tracés. (-3 coord-protocol UTF-16 BOM sur origin, -1 seed non idempotent).
- **Dettes maîtrisées — 15/20** : dettes identifiées, non cachées. (-2 dry-run failure non clos, -1 deps PDF pending, -1 ollama fallback cassé, -1 actions opérateur nombreuses).

### 2.2 Risques (P0-P3)

| ID | Priorité | Risque | Preuve | Impact |
|---|---:|---|---|---|
| R-01 | P1 | `docs/coord-protocol.md` en UTF-16 LE BOM sur origin (FF FE) | byte-check `git show` -> B0=255 B1=254 ; rendu mojibake | Outillage/grep/agents peuvent mal lire une règle normative ; réinjection BOM déjà incidente (GV-07). |
| R-02 | P2 | Défaut `SENTRY_TRACES_SAMPLE_RATE` incohérent (code 0.1, .env.example 1.0, demo compose 1.0) | `src/lib/sentry-sanitize.ts` TAUX=0.1 ; `.env.example` =1.0 ; `docker-compose.demo.yml` =1.0 | Dérive minimisation RGPD / configuration trompeuse. |
| R-03 | P2 | `PURGE_WEBHOOKS_JOURS` absent de `.env.example` et `env.ts` | script lit env (défaut 180) ; grep .env.example/env.ts sans entrée | Contrat config incomplet ; opérateur ne voit pas le levier de rétention. |
| R-04 | P2 | Migration Dry-Run dernier run échec (ancien SHA 347a1ea4) | API Actions run 53142324573 conclusion failure | Signal rouge non clôturé ; confiance migration à reconfirmer sur HEAD. |
| R-05 | P2 | Métriques adoption non déclarées explicitement dans `/confidentialite` | `metrics-adoption.ts` commentaire « À déclarer... » ; page confidentialité sans section dédiée | Écart transparence (même si agrégé/minimisé). |
| R-06 | P2 | `db:seed` non idempotent (connu) | seed.ts insert grille/comptes ; dette tracée | Ré-exécution seed peut échouer/dupliquer selon contraintes. |
| R-07 | P2 | Fallback Ollama bootstrap cassé (model not found) | rsi-rules RSI-TO mise à jour 2027-01-02 | Résilience locale agents dégradée. |
| R-08 | P3 | Actions GitHub épinglées par tag majeur, pas SHA | ci/integration/migration-dryrun utilisent @v4/@v6 | Risque supply-chain théorique. |
| R-09 | P3 | Images Docker non épinglées par digest | `node:22-alpine`, `postgres:17-alpine` | Reproductibilité/supply-chain perfectible. |
| R-10 | P3 | `monitoring/docker-compose.monitoring.yml` absent (nom cité) ; alertmanager receivers null | ls-tree monitoring/* sans compose ; alertmanager.yml statique null | Attente opérateur possible ; pas de notif réelle sans génération config. |
| R-11 | P3 | Mojibake dans commentaires `docker-compose.demo.yml` | commentaires accentués corrompus (Intégrations/sûr/désactivé) | Bruit documentaire, pas d'impact runtime. |
| R-12 | P0 | Aucun P0 détecté | — | RAS (démo GO / légalité). |

## 3. FIX (docs) — propositions atomiques (1 ligne, attribuables)

> AUCUN correctif appliqué. Propositions à exécuter hors cet audit, sous GO opérateur.

| ID | Priorité | Cible | Proposition (1 ligne) | Attribution suggérée |
|---|---:|---|---|---|
| F-01 | P1 | `docs/coord-protocol.md` | Reconvertir en UTF-8 sans BOM via Node Buffer (préserver contenu §11.15/GV-*) puis re-vérifier bytes index+origin (GV-03/GV-04/GV-07). | COORD1 + agent docs/gouvernance |
| F-02 | P2 | `.env.example`, `src/lib/env.ts` | Aligner `SENTRY_TRACES_SAMPLE_RATE` : défaut documentaire 0.1 (ou expliciter "1.0 demo uniquement") + commentaire cohérent avec code. | agent biz-logic/config |
| F-03 | P2 | `.env.example`, `src/lib/env.ts`, `src/scripts/purger-donnees-temporaires.ts` | Ajouter `PURGE_WEBHOOKS_JOURS` (défaut 180) au contrat env + schema env optionnel entierPositif. | agent db-api/config |
| F-04 | P2 | CI / GitHub Actions | Relancer `migration-dryrun.yml` (workflow_dispatch) sur HEAD main et tracer résultat/causes dans rsi-history. | COORD1/opérateur CI |
| F-05 | P2 | `src/app/confidentialite/page.tsx` | Ajouter mention explicite "mesures d'usage internes agrégées (pilotage, sans identifiant exposé)" + base intérêt légitime minimisé. | agent ui-next/legal |
| F-06 | P2 | `src/db/seed.ts` | Rendre le seed idempotent (upsert/onConflict sur clés naturelles paliers/comptes Brevo). | agent db-api |
| F-07 | P2 | bootstrap/ops | Réinstaller le modèle Ollama fallback déclaré ou mettre à jour bootstraps + rsi-rules avec fallback réel. | opérateur + COORD1 |
| F-08 | P3 | workflows CI | Épingler actions critiques par SHA (checkout/setup-node/buildx/upload-artifact) avec commentaire version. | agent devops-sec |
| F-09 | P3 | Dockerfile/compose | Épingler images de base par digest (ou documenter politique de mise à jour). | agent devops-sec |
| F-10 | P3 | monitoring | Ajouter `monitoring/docker-compose.monitoring.yml` ou documenter le déploiement réel/attendu du stack monitoring. | agent devops-sec |

## 4. VERIFY / R19

- Vérification statique : lecture `git show origin/main:...` pour tous les fichiers cités ; byte-check BOM coord-protocol (FF FE). Pas d'exécution runtime/build/tests.
- Vérification CI via GitHub API : CI HEAD vert (run 53251179257, SHA 5aa0193e) ; integration success ancien SHA (feee6f3) ; migration-dryrun failure ancien SHA (347a1ea4).
- R19 (recherche en ligne / sources canoniques) : voir `docs/rsi-recherches/30-rsi14f3-process.md` (NIST SSDF 800-218, CISA CI/CD guidance, OWASP CI/CD cheat sheet, CIS Docker Benchmark, OWASP Docker cheat sheet, Docker docs, RGPD art.25, EDPB Guidelines 4/2019, CNIL privacy by design).

## 5. Checklist « prêt pour opérateur » (actions humaines)

- [ ] **Clés Stripe** : fournir `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` (test puis prod) + valider montant/devise renouvellement.
- [ ] **WSL2** : décider/planifier activation WSL2 (dette différée).
- [ ] **VPS drill** : exécuter drill restauration/sauvegarde + vérifier cron sauvegarde/restore sur VPS réel.
- [ ] **Grilles tarifaires** : valider valeurs paliers `tiers_lieu/auto_entrepreneur/comedy_clubs` (seed.ts = réplique association, « À VALIDER OPÉRATEUR »).
- [ ] **Node 22** : confirmer politique runtime Node 22 LTS pour tous les démons/environnements (cohérence Dockerfile/CI).
- [ ] **Décision deps PDF** : statuer sur dette COORDN-G (deps PDF en working tree) — ne pas toucher sans décision.
- [ ] **Emails feedback** : renseigner `BREVO_CLE_API_TRANSACTIONNEL`, `FEEDBACK_EMAIL_DESTINATAIRE`, `FEEDBACK_EMAIL_EXPEDITEUR` (adresse validée Brevo).
- [ ] **Rétention audit_log** : statuer durée/purge (actuellement aucune purge auto, déclaré en confidentialité).
- [ ] **Migration Dry-Run** : relancer workflow dispatch sur main HEAD et clôturer le dernier échec (run 53142324573).
- [ ] **OpenReplay** : confirmer si activation prod souhaitée (clé projet + consentement) ; sinon laisser non provisionné.
- [ ] **Sentry taux** : arbitrer défaut 0.1 (minimisation) vs 1.0 (observabilité) et aligner .env.example/compose/code.

## 6. Limites de cette passe

- Audit statique uniquement (pas d'exécution CI locale, pas de `docker compose config`, pas de connexion DB, pas de scan SAST/DAST).
- Pas de lecture de l'historique complet des runs Actions (seulement derniers runs par workflow).
- Les "correctifs proposed" sont documentaires ; aucune modification code/config hors les 2 fichiers docs autorisés.
- `docs/coord-protocol.md` n'a pas été modifié (observation seule, encodage BOM constaté).
