# 03 — CI/CD Next.js / Docker / npm audit

## 1. Sources

- Cause n°1 d'échec CI Next.js : gate `npm audit --audit-level=high` (GHSA Next.js récurrents — ex. GHSA-2464-fhr4-w9xw, GHSA-p3m5-59mp-jv5r, GHSA-673q-mjm6-r5xr via issue aqlyra-rag-ai #17)
- Hygiène CI (techbloat.com + quarterly.dev + jxman security page)
- Surveillance continue : Dependabot, workflow audit schedulé, Socket.dev, Snyk
- Patterns fix : `npm audit --json` → plan updates machine-readable → PR sécurité séparée → re-test builds/routes affectées

## 2. Findings clés

- **npm audit --audit-level=high** : cause n°1 d'échec CI Next.js. GHSA Next.js récurrents (ex. GHSA-2464-fhr4-w9xw, GHSA-p3m5-59mp-jv5r, GHSA-673q-mjm6-r5xr). Processus : audit → update Next.js version patchée + lockfile régénéré → QA complète (typecheck/build/régression) → `npm audit fix` (compatibles) → `--force` seulement après review → re-audit → **documenter les exceptions (jamais les ignorer en silence)**.
- **Hygiène CI** : `npm ci` (lockfile), bonne version Node, `npm run build` en CI avec échec sur erreur, artefacts seulement après build réussi, tags release avec git SHA + deployment metadata.
- **Surveillance continue** : Dependabot (PR auto), workflow audit schedulé (cron hebdo, fail on high), Socket.dev (supply-chain), Snyk ; plan incident 1h/24h/1sem (évaluer prod, patches, tests, deploy, vérifier, documenter, RCA).
- **Patterns fix** : `npm audit --json` → plan de updates machine-readable → PR sécurité séparée → re-test builds/routes affectées.

## 3. Application à MidasERP

### Pipeline QA existant : `scripts/run-qa.mjs` (ordre CI)
1. **Intégrité fichiers** (NUL + marqueurs conflit, fichiers trackés) — lignes 267-342
2. **Lint** (`npm run lint` → eslint flat) — ligne 379
3. **Check:env** (alignement .env/.env.example, avertissements non bloquants) — lignes 380-385
4. **Typecheck** (`tsc --noEmit`) — ligne 386
5. **Tests** (`vitest run`) — ligne 387
6. **Build** (`next build`) — ligne 388

### Configuration CI implicite (AGENTS.md)
- `npm run lint` → `npm test` → `npm run build` (ordre CI)
- `npm audit --audit-level=high` **avant lint** (CI exécute aussi)
- `npm run qa` = `lint → check:env → typecheck → test → build` + intégrité fichiers
- `npm run build` typecheck aussi le projet
- Build et test n'ont besoin ni de base ni de `.env` (env lues paresseusement)

### Docker multi-target : `Dockerfile` (5 stages)
- `deps` (node:22-alpine, `npm ci`) — ligne 1-4
- `builder` (ARGs Next.js publics, `npm run build`) — lignes 6-30
- `migrator` (drizzle-kit migrate) — lignes 32-38
- `cron` (crond busybox, 8 jobs : traduction 3h/3h15, purge dim 4h, webhooks min, relances 5h, tickets 5h30) — lignes 40-60
- `sauvegarde` (postgresql17-client, age, aws-cli, pg_dump chiffré 2h) — lignes 62-73
- `runner` (standalone, user nextjs:nodejs, volumes uploads/stockage/wasm) — lignes 75-92

###.npm audit état actuel
- `package.json` : `engines.node = "22.x"` (ligne 7), Next.js `16.5.3` (ligne 50)
- `@vitest/coverage-v8` présent en devDependencies (ligne 71) — mais couverture non mesurée (rsi-history: `source: "not-measured"`)
- `npm audit --audit-level=high` : **gate CI configuré mais agent CI en cours de diagnostic** (AGENTS.md)

### Gaps identifiés vs recherche
| Pratique recherche | État MidasERP | Gap |
|-------------------|---------------|-----|
| `npm audit --audit-level=high` gate CI | Configuré, agent CI diagnostic en cours | **À valider** |
| Workflow audit schedulé (cron hebdo) | **Absent** | **MANQUANT** |
| Dependabot / Socket.dev / Snyk | **Non configurés** | **MANQUANT** |
| Plan incident 1h/24h/1sem | Partiel via on-call/alerting-runbook | **PARTIEL** |
| `npm audit --json` → PR sécurité séparée | **Non automatisé** | **MANQUANT** |
| Tags release git SHA + metadata | **Non documenté** | **MANQUANT** |
| Artefacts seulement après build réussi | Implicite dans run-qa.mjs (étape 6) | **OK** |
| Node version pin (engines + Dockerfile) | `engines: 22.x` + `FROM node:22-alpine` ✓ | **OK** |

### Problème Node v26 local vs v22 prod
- `scripts/rsi-loop.ts:248-270` détecte `local=v26.15.1` vs `engines=` (vide !) vs `docker=node:22` → `mitigated=false`
- `package.json:7` a `"node": "22.x"` mais `engines.node` semble non lu correctement
- Calibration RSI (lignes 1037-1056) : règle `node_mismatch_informational` appliquée seulement si `enginesPin.startsWith("22")` ET `dockerNode === "node:22"`
- **Action requise** : corriger `package.json` engines + ajouter workflow audit schedulé

### Preuves d'ancrage repo
- `scripts/run-qa.mjs:1-401` — pipeline QA complet 6 étapes
- `Dockerfile:1-92` — 5 targets multi-stage
- `package.json:1-83` — scripts, engines, deps, devDeps
- `AGENTS.md` — commandes, ordre CI, audit gate
- `scripts/rsi-loop.ts:248-270,1037-1056` — détection Node mismatch + calibration
- `docs/rsi-history.md` entrées 34-36 — scores livrabilité avec pénalité Node mismatch

## 4. Critères/Actions recommandés pour les RSI futures

1. **Valider le gate `npm audit --audit-level=high` en CI** : exécuter localement `npm audit --audit-level=high` → corriger toutes high/critical → documenter exceptions dans `docs/audit-exceptions.md` (format : CVE, justification, date revue, propriétaire)
2. **Ajouter workflow audit schedulé** : `.github/workflows/audit.yml` cron hebdo (ex. lundi 6h), `fail on high`, notification Slack/email
3. **Configurer Dependabot** : `.github/dependabot.yml` (npm, weekly, labels security/dependencies, auto-merge patch si tests pass)
4. **Automatiser `npm audit --json` → PR** : script `scripts/audit-to-pr.mjs` parse JSON, génère PR groupée par sévérité, lance QA sur branches affectées
5. **Corriger `engines.node` dans package.json** : `"node": ">=22.0.0 <23.0.0"` (explicite) + vérifier lecture par `rsi-loop.ts`
6. **Tags release structurés** : `git tag -a v<version>-<git-sha-short> -m "Release <version> — <date> — <sha>"` + `npm version patch/minor/major` intégré
7. **Plan incident supply-chain** : documenter procédure 1h/24h/1sem dans `docs/runbooks/supply-chain-incident.md` (évaluer CVE, patch, test, deploy, RCA)
8. **Intégrer Socket.dev/Snyk** : évaluer coût/bénéfice, ajouter en étape CI optionnelle (non bloquante au début)
9. **Mesurer la couverture** : activer `coverage: true` dans `vitest.config.ts`, seuil minimal (ex. lines > 60%) dans `run-qa.mjs` comme avertissement non bloquant