# Audit sécurité dépendances — MidasERP

- **Date** : 2027-01-01
- **Branche** : `main`
- **Auditeur** : agent `devops-sec` (session automatisée, opérateur absent)
- **Portée** : dépendances npm (prod + dev), supply-chain CI/CD
- **Commande exécutée** : `npm.cmd audit --json` (Windows/PowerShell)
- **Environnement** : Node `v26.15.1` / npm `11.21.3` (note : `package.json` déclare `engines.node: 22.x` — écart d'environnement, hors périmètre vulnérabilités)

---

## 1. Résumé exécutif

| Sévérité | Nombre |
|---|---:|
| Critical | 0 |
| High | 0 |
| Moderate | 13 |
| Low | 0 |
| **Total** | **13** |

**Verdict gate CI : PASS (aucune vulnérabilité high/critical).**

Preuve : la CI GitHub Actions exécute `npm audit --audit-level=high` avant lint/test/build (`.github/workflows/ci.yml`, étape `- run: npm audit --audit-level=high`). Avec 0 high/critical, le gate passe. L'exécution locale du 2027-01-01 confirme le même résultat (`metadata.vulnerabilities.high = 0`, `critical = 0`).

> Note de classification : l'avis GHSA-w4g8-mp59-hhc3 (`glob`, CVSS 3.7) est de sévérité « low » individuellement, mais npm agrège la sévérité du paquet `glob` en « moderate » à cause des deux autres avis moderate sur la même plage de versions. Le compteur metadata npm remonte donc `low: 0, moderate: 13`.

---

## 2. Inventaire des vulnérabilités (npm audit --json)

### 2.1 Vulnérabilités directes (dépendances déclarées dans `package.json`)

| Paquet (direct) | Version installée | Sévérité | Plage vulnérable | Via | Correctif auto (npm) | Type |
|---|---|---:|---|---|---|---|
| `drizzle-kit` | `0.31.11` | moderate | `0.19.0 - 1.0.0-beta.1-fd8bfcc` | `@esbuild-kit/esm-loader` | `npm audit fix --force` → `drizzle-kit@0.18.1` | **SemVer MAJOR (downgrade cassant)** — NON SÛR |
| `@sentry/nextjs` | `11.29.0` | moderate | `>=10.76.2` | `@sentry/bundler-plugins`, `@sentry/cloudflare`, `@sentry/node` | `npm audit fix --force` → `@sentry/nextjs@10.76.1` | **SemVer MAJOR (downgrade cassant)** — NON SÛR |
| `unleash-client` | `6.12.2` | moderate | `>=6.9.4` | `make-fetch-happen` | `npm audit fix --force` → `unleash-client@6.9.3` | **SemVer MAJOR (downgrade cassant)** — NON SÛR |

### 2.2 Vulnérabilités transitives

| Paquet | Version installée | Sévérité | Avis | CVSS | CWE | Plage vulnérable | Correctif |
|---|---|---:|---|---:|---|---|---|
| `esbuild` | `0.18.20` (sous `@esbuild-kit/core-utils`) | moderate | [GHSA-67mh-4wv8-2f99](https://github.com/advisories/GHSA-67mh-4wv8-2f99) — le serveur de dev esbuild peut répondre à des requêtes cross-origin | 5.3 | CWE-346 | `<=0.24.2` | Via `drizzle-kit` (downgrade major) |
| `@esbuild-kit/core-utils` | (transitif) | moderate | Hérite de `esbuild` | — | — | `*` | Via `drizzle-kit` (downgrade major) |
| `@esbuild-kit/esm-loader` | (transitif) | moderate | Hérite de `@esbuild-kit/core-utils` | — | — | `*` | Via `drizzle-kit` (downgrade major) |
| `glob` | `13.2.0` (sous `cacache`) / `14.1.0` (sous `@sentry/bundler-plugins`) | moderate | [GHSA-qxr8-q827-836c](https://github.com/advisories/GHSA-qxr8-q827-836c) — `ignore` sans limite `braceExpandMax` (DoS) | 0 (non renseigné) | CWE-400/405/770 | `>=13.0.5 <=14.0.5` | Via parents (major) |
| `glob` | idem | moderate | [GHSA-ph72-6qx5-m2gq](https://github.com/advisories/GHSA-ph72-6qx5-m2gq) — `includeChildMatches:false` fuite des enfants / supprime des siblings | 0 (non renseigné) | CWE-707 | `>=10.4.0 <=15.0.4` | Via parents (major) |
| `glob` | idem | low (agrégé moderate) | [GHSA-w4g8-mp59-hhc3](https://github.com/advisories/GHSA-w4g8-mp59-hhc3) — contournement `childrenIgnored()` (Literal Path Prefixes) | 3.7 | CWE-863 | `>=9.2.0 <15.0.14` | Via parents (major) |
| `minimatch` | `10.2.6` (sous `cacache`) | moderate | [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249) — DoS via amplification `globparts` | 0 (non renseigné) | CWE-405 | `>=7.0.0 <11.0.1` | Via parents (major) |
| `minimatch` | `10.2.6` | moderate | [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4) — `minimatch.escape()` matche plus/moins que l'entrée littérale | 5.4 | CWE-116 | `>=7.4.0 <=11.0.7` | Via parents (major) |
| `@sentry/bundler-plugins` | (transitif) | moderate | Hérite de `glob` | — | — | `*` | Via `@sentry/nextjs` |
| `@sentry/cloudflare` | (transitif) | moderate | Hérite de `@sentry/bundler-plugins` | — | — | `>=11.22.0` | Via `@sentry/nextjs` |
| `@sentry/node` | (transitif) | moderate | Hérite de `@sentry/bundler-plugins` | — | — | `>=11.0.0-alpha.0` | Via `@sentry/nextjs` |
| `cacache` | (transitif) | moderate | Hérite de `glob` | — | — | `>=20.0.0` | Via `unleash-client` (downgrade major) |
| `make-fetch-happen` | (transitif) | moderate | Hérite de `cacache` | — | — | `>=15.0.0` | Via `unleash-client` (downgrade major) |

**Total npm audit : 13 vulnérabilités (0 low / 13 moderate / 0 high / 0 critical) sur 638 dépendances auditées (prod 224, dev 260, optional 250, peer 34).**

---

## 3. Analyse détaillée

### 3.1 Correctifs `npm audit fix` (non-breaking) — NON APPLICABLES

- **`npm audit fix --dry-run` (sans `--force`)** : exécuté le 2027-01-01. Aucune des 13 vulnérabilités n'est corrigée par un fix semver-compatible.
- Le dry-run propose des mises à jour de packages (ex. `@sentry/*` 11.29.0 → 11.30.0, `minimatch` 11.0.28 → 11.0.33) **sans résoudre les avis signalés** (les plages vulnérables restent couvertes ou la chaîne transitive reste identique), et inclut des ajouts/suppressions de paquets non liés à l'audit (ex. ajout `@vitest/coverage-v8`, `@babel/*`, suppression `prettier`) — signe d'un état de lockfile/résolution non strictement limité au correctif de vulnérabilité.
- **Décision** : **aucun `npm audit fix` appliqué**. Appliquer ces changements sans lien causal clair avec les advisories violerait le principe de moindre changement et la contrainte « fix sûrs uniquement ».

### 3.2 Correctifs `npm audit fix --force` (breaking) — REJETÉS

| Proposition npm | Pourquoi c'est dangereux | Action |
|---|---|---|
| `drizzle-kit@0.18.1` (downgrade depuis `0.31.11`) | Régression majeure (perte de fonctionnalités drizzle-kit 0.31.x, incompatibilités schéma/migrations potentiellement graves). Le projet utilise `drizzle-kit ^0.31.11` avec drizzle-orm `^0.45.4`. | **REJETÉ** |
| `@sentry/nextjs@10.76.1` (downgrade depuis `11.29.0`) | Downgrade de version majeure Sentry SDK (API/config Next.js 16 potentiellement incompatibles). | **REJETÉ** |
| `unleash-client@6.9.3` (downgrade depuis `6.12.2`) | Downgrade mineur mais proposé en mode `--force` par npm (résolution transitive) ; inutile car la vuln est transitive (`make-fetch-happen`/`cacache`/`glob`) et le risque runtime est faible. | **REJETÉ** |

### 3.3 Analyse de risque réelle (contextualisée MidasERP)

| Vulnérabilité | Exposition réelle MidasERP | Risque résiduel |
|---|---|---|
| **esbuild <=0.24.2 (GHSA-67mh-4wv8-2f99)** | `esbuild@0.18.20` est une dépendance transitive de `drizzle-kit` (outil dev/migration, **devDependency**). Pas exécuté en production, pas de serveur de dev esbuild exposé en prod. | **Faible** (dev-only). Ne bloque pas la prod. |
| **glob/minimatch (DoS/patterns)** | Dépendances transitives de `cacache` (chaîne `unleash-client`) et de `@sentry/bundler-plugins` (chaîne build Sentry). `glob`/`minimatch` ne traitent pas d'entrées utilisateur non fiables en runtime applicatif ; surface principalement build/outil. | **Faible à modéré** (build-time / outil). Pas d'entrée utilisateur directe. |
| **Chaîne @sentry/*** | Vulnérabilité héritée via `glob` dans les bundler plugins Sentry (build). Pas d'exploitabilité runtime applicative directe identifiée. | **Faible** (build-time). |

**Aucune vulnérabilité exploitable à distance en runtime de production identifiée.** Les 13 findings sont des dépendances transitives dev/build avec surface d'attaque non exposée au trafic utilisateur.

### 3.4 Dépendances obsolètes / maintenance (signalement)

D'après `npm outdated --json` (2027-01-01) :

| Paquet | Current | Wanted | Latest | Signal |
|---|---|---|---|---|
| `@aws-sdk/client-s3` | 3.1197.0 | 3.1200.0 | 3.1200.0 | Mise à jour patch/minor disponible (souhaitée) |
| `@sentry/nextjs` | 11.29.0 | 11.30.0 | 11.30.0 | Mise à jour minor disponible (souhaitée) |
| `typescript-eslint` | 8.77.0 | 8.79.0 | 8.79.0 | Mise à jour minor disponible (souhaitée) |
| `tsx` | 4.23.16 | 4.23.18 | 4.23.18 | Patch disponible |
| `postgres` | 3.4.11 | 3.4.12 | 3.4.12 | Patch disponible |
| `@eslint/js` | 9.39.5 | 9.39.5 | 10.0.1 | **Major disponible** (ESLint 10) — migration à planifier |
| `eslint` | 9.39.5 | 9.39.5 | 10.17.0 | **Major disponible** (ESLint 10) — migration à planifier |
| `@types/node` | 22.20.8 | 22.20.8 | 26.6.12 | Major disponible mais **aligné sur `engines.node: 22.x`** — ne pas bump sans décision |
| `react` / `react-dom` | 19.0.0 | 19.0.0 | 19.3.1 | Minor/patch disponible — à évaluer avec Next.js 16.5.3 |
| `typescript` | 5.9.3 | 5.9.3 | 7.1.2 | Saut majeur (TS 7) — **ne pas appliquer** sans migration dédiée |
| `zod` | (non listé outdated, `^4.6.7`) | — | — | À surveiller (v4 récente) |
| `next` | `16.5.3` (pinned exact) | — | — | Version épinglée exactement — bonne pratique ; surveiller advisories Next.js |

**Dépréciation/maintenance notable** : `@esbuild-kit/core-utils` / `@esbuild-kit/esm-loader` (chaîne drizzle-kit) sont des paquets peu actifs ; le risque est porté par `drizzle-kit`. À surveiller côté upstream drizzle-kit (migration vers esbuild récent / tsx natif).

---

## 4. Recommandations supply-chain

### 4.1 Dependabot (PR automatiques, hebdomadaire) — PRIORITÉ P1

Créer `.github/dependabot.yml` :

```yaml
version: 2
updates:
  - package-ecosystem: "npm"
    directory: "/"
    schedule:
      interval: "weekly"
      day: "monday"
      time: "06:00"
      timezone: "Europe/Paris"
    open-pull-requests-limit: 10
    groups:
      dev-safe:
        dependency-type: "development"
        update-types: ["minor", "patch"]
      prod-safe:
        dependency-type: "production"
        update-types: ["patch"]
    labels: ["dependencies", "security"]
    commit-message:
      prefix: "chore(deps)"
    ignore:
      # Migrations majeures à planifier manuellement
      - dependency-name: "eslint"
        update-types: ["version-update:semver-major"]
      - dependency-name: "@eslint/js"
        update-types: ["version-update:semver-major"]
      - dependency-name: "typescript"
        update-types: ["version-update:semver-major"]
      - dependency-name: "@types/node"
        update-types: ["version-update:semver-major"]
      - dependency-name: "react"
        update-types: ["version-update:semver-major"]
      - dependency-name: "react-dom"
        update-types: ["version-update:semver-major"]
      - dependency-name: "next"
        update-types: ["version-update:semver-major"]

  - package-ecosystem: "github-actions"
    directory: "/"
    schedule:
      interval: "weekly"
      day: "monday"
    labels: ["dependencies", "ci"]
    commit-message:
      prefix: "chore(ci)"
```

**Notes** : regrouper les bumps dev minor/patch pour limiter le bruit ; garder les majors (eslint 10, TS 7, React/Next major, @types/node) en revue manuelle.

### 4.2 Workflow audit schedulé hebdomadaire — PRIORITÉ P1

Créer `.github/workflows/security-audit.yml` :

```yaml
name: Security audit (scheduled)

on:
  schedule:
    - cron: "0 5 * * 1" # Lundi 05:00 UTC
  workflow_dispatch:

permissions:
  contents: read
  issues: write

jobs:
  npm-audit:
    name: npm audit
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - uses: actions/setup-node@v5
        with:
          node-version: "22"
          cache: npm
      - run: npm ci
      - name: Audit (rapport complet)
        run: npm audit --json > audit-report.json || true
      - name: Gate high/critical
        run: npm audit --audit-level=high
      - name: Upload audit report
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: npm-audit-report
          path: audit-report.json
          retention-days: 30
```

**Complément** : conserver le gate `--audit-level=high` dans la CI PR (`ci.yml`, déjà en place) + ajouter ce workflow planifié pour la dérive temporelle (nouvelles CVE sur deps inchangées).

### 4.3 Intégration SCA continue (Socket.dev / Snyk) — PRIORITÉ P2

| Outil | Rôle | Recommandation MidasERP |
|---|---|---|
| **Socket.dev** | Détection supply-chain (typosquatting, install scripts malveillants, protestware) — complémentaire à npm audit | Installer l'app GitHub Socket.dev sur le repo. Bloquer les alertes « critical » (network/filesystem/install scripts suspects). Faible bruit, forte valeur sur supply-chain. |
| **Snyk** | SCA + vuln DB enrichie + PR auto-fix + licence | Alternative/complément. Plan gratuit suffisant pour 1 repo. Configurer `snyk test --severity-threshold=high` en CI. Utile si besoin de dashboard centralisé. |
| **GitHub Dependabot alerts + security updates** | Natif GitHub, zéro infra | **Activer immédiatement** dans Settings → Code security and analysis : Dependabot alerts, Dependabot security updates, Dependency graph, Secret scanning. |

Recommandation pragmatique : **activer d'abord les fonctionnalités natives GitHub** (coût 0, immédiat), puis ajouter **Socket.dev** (supply-chain) ; Snyk seulement si un dashboard consolidé multi-projets est requis.

### 4.4 Vérification licences — PRIORITÉ P2

- Ajouter `license-checker` (devDependency) et un script npm :
  - `"check:licenses": "license-checker --production --summary --failOn \"GPL-3.0;AGPL-3.0;SSPL-1.0;UNKNOWN\""`
- Politique proposée : autoriser MIT, ISC, Apache-2.0, BSD-2/3-Clause, CC0, Unlicense ; bloquer GPL/AGPL/SSPL/UNKNOWN en prod.
- Exécuter une fois avant la prochaine release pour établir la baseline, puis ajouter en CI (warning puis gate).

### 4.5 Hygiène lockfile / install — PRIORITÉ P2

- Conserver `npm ci` en CI (déjà en place) — garantit l'install depuis le lockfile.
- Ajouter un contrôle d'intégrité lockfile : `npm ls --all --package-lock-only` (optionnel) ou `lockfile-lint` pour détecter les résolutions vers des registres non officiels.
- Envisager `npm audit signatures` (vérification des signatures de provenance Sigstore) en CI :

```yaml
- name: Verify package provenance signatures
  run: npm audit signatures
```

- `.npmrc` recommandé (repo) : `save-exact=false`, `audit=true`, `fund=false`, `engine-strict=false` (ou `true` selon politique node) — à valider avec l'équipe.

### 4.6 SBOM (Software Bill of Materials) — PRIORITÉ P3

- Générer une SBOM CycloneDX à chaque release : `npx @cyclonedx/cyclonedx-npm --output-file sbom.json`.
- Publier en artefact de release CI. Utile pour traçabilité client/registre (contexte multi-tenant MidasERP).

---

## 5. Actions appliquées

| Action | Résultat |
|---|---|
| `npm audit --json` exécuté | Rapport capturé (13 moderate, 0 high, 0 critical) |
| `npm audit fix --dry-run` évalué | Aucune correction sûre des 13 advisories ; changements proposés non causaux → **non appliqué** |
| `npm audit fix` / `--force` | **NON exécuté** (tous les correctifs disponibles sont des downgrades/majors cassants) |
| Modifications `package.json` / `package-lock.json` | **Aucune** |
| QA 5/5 post-fix | **N/A** (aucun fix appliqué) |

---

## 6. Verdict final

| Catégorie | Verdict | Détail |
|---|---|---|
| Vulnérabilités critical | ✅ **OK** | 0 |
| Vulnérabilités high | ✅ **OK** | 0 (gate CI `--audit-level=high` PASS) |
| Vulnérabilités moderate | ⚠️ **RISQUE ACCEPTÉ (temporaire)** | 13, toutes transitives/dev-build, aucune exploitable en runtime prod identifié. Correctifs auto = breaking downgrade uniquement. |
| Vulnérabilités low | ✅ **OK** | 0 (1 avis low agrégé en moderate) |
| Dépendances directes vulnérables (surface dev) | ⚠️ **À SUIVRE** | `drizzle-kit@0.31.11` (chaîne esbuild dev-only) |
| Dépendances directes vulnérables (surface build) | ⚠️ **À SUIVRE** | `@sentry/nextjs@11.29.0` (chaîne glob bundler plugins) |
| Dépendances directes vulnérables (surface transitive) | ⚠️ **À SUIVRE** | `unleash-client@6.12.2` (chaîne cacache/glob/minimatch) |
| Supply-chain (Dependabot) | ❌ **MANQUANT** | Pas de `.github/dependabot.yml` |
| Audit schedulé | ❌ **MANQUANT** | Pas de workflow audit hebdomadaire (gate PR présent) |
| SCA/Supply-chain avancé | ❌ **MANQUANT** | Pas de Socket.dev/Snyk, pas de `npm audit signatures` |
| Licence check | ❌ **MANQUANT** | Pas de contrôle de licences |
| SBOM | ❌ **MANQUANT** | Pas de génération SBOM release |

**Verdict global : ACCEPTABLE POUR LA PROD (sous réserve)** — aucun high/critical, aucun exploit runtime prod évident, gate CI en place. Dette supply-chain à traiter (Dependabot + audit schedulé + alertes GitHub natives) en priorité P1.

---

## 7. Plan d'action daté

| ID | Priorité | Action | Échéance cible | Responsable | Critère de clôture |
|---|---|---|---|---|---|
| SEC-DEP-001 | **P1** | Activer GitHub native security : Dependency graph, Dependabot alerts, Dependabot security updates, Secret scanning | 2027-01-03 | Ops/Repo admin | Captures settings ou confirmation admin |
| SEC-DEP-002 | **P1** | Ajouter `.github/dependabot.yml` (npm weekly + github-actions weekly, groupes safe) | 2027-01-05 | DevOps | Fichier mergé sur `main`, 1ère PR Dependabot reçue |
| SEC-DEP-003 | **P1** | Ajouter workflow `.github/workflows/security-audit.yml` (cron hebdo + `workflow_dispatch` + artefact JSON) | 2027-01-05 | DevOps | Workflow visible dans Actions, 1 run manuel vert |
| SEC-DEP-004 | **P1** | Mettre à jour `@sentry/nextjs` vers `11.30.0` (minor, "wanted") puis relancer `npm audit` + QA 5/5 (`lint/test/typecheck/build`) | 2027-01-08 | Dev | PR dédiée, QA verte, audit ne régresse pas |
| SEC-DEP-005 | **P2** | Bumper les patch/minor sûrs : `@aws-sdk/client-s3` 3.1200.0, `typescript-eslint` 8.79.0, `tsx` 4.23.18, `postgres` 3.4.12 | 2027-01-10 | Dev | PR groupée, QA 5/5 verte |
| SEC-DEP-006 | **P2** | Suivre la résolution upstream `drizzle-kit` pour la chaîne `@esbuild-kit`/`esbuild` (dev-only). Réévaluer à chaque release drizzle-kit. | 2027-01-15 puis revue mensuelle | Dev | Avis GHSA-67mh-4wv8-2f99 absent du `npm audit` ou risque accepté documenté |
| SEC-DEP-007 | **P2** | Suivre la résolution upstream `unleash-client`/`make-fetch-happen`/`cacache` pour `glob`/`minimatch` | 2027-01-15 puis revue mensuelle | Dev | Chaîne transitive nettoyée |
| SEC-DEP-008 | **P2** | Ajouter `npm audit signatures` en CI (vérification provenance Sigstore) | 2027-01-10 | DevOps | Step CI vert sur `main` |
| SEC-DEP-009 | **P2** | Intégrer Socket.dev (GitHub App) pour détection supply-chain (install scripts, typosquatting) | 2027-01-15 | Ops/Repo admin | App installée, politique alertes définie |
| SEC-DEP-010 | **P2** | Ajouter contrôle licences (`license-checker` ou `licensee`) en CI avec politique allowlist | 2027-01-20 | DevOps | Script `check:licenses` + baseline documentée |
| SEC-DEP-011 | **P3** | Générer SBOM CycloneDX en artefact de release | 2027-02-01 | DevOps | `sbom.json` produit en CI release |
| SEC-DEP-012 | **P3** | Planifier migration ESLint 10 (`eslint` + `@eslint/js`) — major, hors sécurité | 2027-02-15 | Dev | PR migration dédiée, lint vert |

---

## 8. Reproductibilité

```powershell
# Audit complet JSON
npm.cmd audit --json

# Gate CI (doit passer)
npm.cmd audit --audit-level=high

# Dry-run fix non-breaking (observation uniquement)
npm.cmd audit fix --dry-run

# Dépendances obsolètes
npm.cmd outdated --json

# Arbre vulnérable ciblé
npm.cmd ls @sentry/nextjs drizzle-kit unleash-client --depth=0
```

---

## 9. Contraintes & notes

- **Aucun correctif appliqué** dans cette session (tous breaking/downgrade ou non causaux).
- **Aucun fichier modifié hors ce rapport** (contrainte mission respectée).
- Les recommandations fichiers (`.github/dependabot.yml`, workflow audit, scripts licence) sont fournies comme spécifications prêtes à appliquer dans une PR dédiée (avec QA 5/5) — elles ne sont pas créées ici pour respecter le périmètre « écrire UNIQUEMENT `docs/audit-securite-dependances.md` ».
- Référence croisée : `AGENTS.md` (CI = `lint → test → build` + `npm audit --audit-level=high`), `.github/workflows/ci.yml`.

*Rapport généré le 2027-01-01 — devops-sec / MidasERP.*
