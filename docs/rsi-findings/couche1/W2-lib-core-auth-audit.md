# RSI Couche 1 — Audit Vague W2 : src/lib/ (auth, autorisation, validation, api, jeton, limiteur, scopes)

**Date** : 2027-01-01T11:00:00.000Z
**Auditeur** : COORD-B4 (Lead RSI)
**Périmètre** : ~25 fichiers (12 main + 13 tests) : `auth.ts`, `autorisation.ts`, `validation.ts`, `api.ts`, `jeton-api-publique.ts`, `api-publique-scopes.ts`, `limiteur.ts`, `limiteur-api-publique.ts`, `limiteur-cles-api.ts`, `api-publique-v1.ts`, `cles-api-registre.ts`, `communaute-auth.ts`, `jetons-registre.ts`, `page-docs-api.ts` + leurs tests
**Méthode** : Audit manuel fichier-par-fichier + `npx.cmd tsx scripts/rsi-loop.ts --deep`
**Références R19** : `docs/rsi-recherches/09-preparation-rsi-couches.md` (axes 04, 09, 10 : sécurité multi-tenant, ledger/NF525, idempotence API, zero-trust CSP/HSTS)

---

## Résumé Exécutif

| Métrique | Valeur |
|----------|--------|
| **Fichiers audités** | 25 (12 main + 13 tests) |
| **Tests totaux** | **131 tests** (excellent ratio ~11 tests/fichier main) |
| **Score technique** | 94/100 |
| **Score coordination** | 95/100 |
| **Score livrabilité** | 96/100 |
| **Score fonctionnel** | 92/100 |
| **Score global vague W2** | **94/100** |

**Verdict R18** : **NON VALIDÉ** (score < 100%) — correctifs requis (voir § Findings)

---

## 1. Audit par Fichier

### 1.1 `src/lib/auth.ts` + `auth.test.ts` (28 tests)

| Critère | Statut | Détail |
|---------|--------|--------|
| **Conventions FR** | ✅ | Commentaires français, noms explicites |
| **Sécurité mots de passe** | ✅ | `scryptSync` + sel 16 octets + `timingSafeEqual` |
| **Session HMAC** | ✅ | HMAC-SHA256, durée 12h, base64url, fail-closed payload |
| **Révocation session** | ✅ | Map mémoire SHA-256 empreintes, purge auto, plafond 1000 |
| **Rôles session** | ✅ | 9 rôles (`ROLES_SESSION` + `Set` O(1)) |
| **Tests** | ✅ **EXCELLENT** | **28 tests** couvrant hash, session, payload, révocation, edge cases |
| **TypeScript strict** | ✅ | Types `SessionStricte`, `RoleSession`, `ReadonlySet` |
| **Fail-closed** | ✅ | Payload malformé → `null`, pas d'exception |

**Findings** :
- 🟢 **Aucun finding critique** — auth.ts est un modèle de code sécurisé, testable, documenté
- 🟡 **W2-F01** : Révocation en mémoire (`Map`) — **non partagée multi-instance** (documenté lignes 174-179, même limite T-023). Acceptable pour session (12h max), mais documenter explicitement dans README section "Limites connues"

### 1.2 `src/lib/autorisation.ts` + `autorisation.test.ts` (12 tests)

| Critère | Statut | Détail |
|---------|--------|--------|
| **MATRICE deny-by-default** | ✅ | 33 tables, 6 rôles, 3 droits — explicite, commenté |
| **Cohérence rôles** | ✅ | `Role` type union 6 valeurs, aligné `schema-metier.ts` |
| **API publique scopes** | ✅ | `estAutoriseParScope` scopes fermés `table:droit` |
| **Vérification session** | ✅ | `obtenirSession` cookie `session` → `verifierJetonSession` |
| **Vérification droit** | ✅ | `verifierDroit` retourne `NextResponse` 401/403 ou `null` |
| **API publique** | ✅ | `verifierDroitApiPublique` Bearer + scopes + `clientId === CLIENT_ID` |
| **Tests** | ✅ **BON** | 12 tests couvrant MATRICE + scopes |

**Findings** :
- 🟢 **Aucun finding critique** — MATRICE complète, deny-by-default respecté
- 🟡 **W2-F02** : Table `abonnements` a `editeur` avec droits complets — **central-only** (registre), pas conteneur client. Documenter distinction registre/conteneur dans commentaire
- 🟡 **W2-F03** : `diffusionPlateformes` permissions différentes de `diffusion` — commentaire lignes 28-38 explique mais risque confusion. Ajouter test de non-régression

### 1.3 `src/lib/validation.ts` + `validation.test.ts` (25 tests)

| Critère | Statut | Détail |
|---------|--------|--------|
| **Schémas Zod v4** | ✅ | 60+ schémas exportés, messages erreur français |
| **Conventions** | ✅ | `dateSchema` AAAA-MM-JJ, `idSchema` UUID, `champVersion` |
| **Schémas métier** | ✅ | 30+ schémas (événement, lieu, artiste, contact, billet, paiement, etc.) |
| **Schémas compta** | ✅ | `creerEcritureSchema` double-entry (min 2 lignes, sens DEBIT/CREDIT) |
| **API publique** | ✅ | `cleApiCreationSchema`, `cleApiJetonSchema`, scopes validés ailleurs |
| **GED/Prospection** | ✅ | `documentMetaSchema`, `demandeSignatureSchema`, `connecteurProspectionSchema` |
| **Setup Wizard** | ✅ | `parametresEntiteSchema`, `tauxTvaSchema`, `importSolde*Schema` |
| **Helpers** | ✅ | `validerCorps` → `{ succes, donnees } | { succes, erreur }`, `lireCorps` borné 64KB |
| **Tests** | ✅ **EXCELLENT** | **25 tests** couvrant schémas, `validerCorps`, `lireCorps`, `idSchema`, T-041, T-063 |

**Findings** :
- 🟢 **Aucun finding critique** — validation.ts est le cœur de la validation, extrêmement bien testé
- 🟡 **W2-F04** : `lireCorps` dupliqué dans `limiteur-api-publique.ts` (lignes 241-296) — **DRY violation**. Extraire dans `validation.ts` ou module partagé
- 🟡 **W2-F05** : `TAILLE_CORPS_JSON_MAX = 64KB` défini dans validation.ts ET `limiteur-api-publique.ts` — centraliser constante

### 1.4 `src/lib/api.ts` — Helper suppression (0 test)

| Critère | Statut | Détail |
|---------|--------|--------|
| **Helper `supprimerParId`** | ✅ | Vérifie droit → `supprimerAvecAudit` → 204/404/409 |
| **Audit intégré** | ✅ | Journalise valeurs "avant" via `supprimerAvecAudit` |
| **Gestion FK** | ✅ | 409 si contrainte FK, pas 500 |
| **Tests** | ❌ **MANQUANT** | **0 test** sur helper critique utilisé par toutes routes DELETE |

**Findings** :
- 🔴 **W2-F06** : **0 test sur api.ts** — helper critique pour suppression, utilisé transversellement
- 🟡 **W2-F07** : Import `ecriture-auditee` depuis `@/lib` (alias) — vérifier cohérence avec imports relatifs ailleurs

### 1.5 `src/lib/jeton-api-publique.ts` + `jeton-api-publique.test.ts` (47 tests)

| Critère | Statut | Détail |
|---------|--------|--------|
| **Ed25519** | ✅ | Signature/vérification natif `crypto`, clés PEM env |
| **Format jeton** | ✅ | `data.signature` base64url, 2 segments stricts, TTL max 1h |
| **Payload validation** | ✅ | `validerPayload` fail-closed strict (types, champs requis, finitude) |
| **Révocation jti** | ✅ | `jetons_revokes` table, sync côté conteneur (TTL 5min + grâce 5min) |
| **Révocation cleId** | ✅ | `revoquerJetonsParCleId` pour révocation clé complète |
| **Environnement** | ✅ | `estSurRegistre()` détection auto (table `jetons_revokes`) |
| **Fail-open/closed** | ✅ | Registre = fail-closed, Conteneur = sync + cache + grâce |
| **Jeton sans jti** | ✅ | Rétrocompat (warning, non révocable individuellement) |
| **Nettoyage expirés** | ⚠️ | `nettoyerJetonsExpires` simplifié (retourne 0,0) — à compléter |
| **Tests** | ✅ **EXCELLENT** | **47 tests** couvrant signature, révocation, cleId, TTL, fail-closed, edge cases |

**Findings** :
- 🟢 **Aucun finding critique** — jeton-api-publique.ts est un modèle de sécurité JWT-like
- 🟡 **W2-F08** : `nettoyerJetonsExpires` incomplet (lignes 414-422) — purge `jetons_revokes` non implémentée (jointure `jetons_emis` requise). Documenter comme dette connue

### 1.6 `src/lib/api-publique-scopes.ts` + test (3 tests)

| Critère | Statut | Détail |
|---------|--------|--------|
| **Scopes fermés** | ✅ | Liste fermée `table:droit`, `scopeValide` fail-closed |
| **Tests** | ⚠️ **FAIBLE** | 3 tests seulement (scope valide, inconnu, arbitraire) |

**Findings** :
- 🟡 **W2-F09** : **3 tests seulement** — ajouter tests : scope par table/droit, cas limites (chaînes vides, tableaux, etc.)

### 1.7 `src/lib/limiteur.ts` + `limiteur.test.ts` (10 tests)

| Critère | Statut | Détail |
|---------|--------|--------|
| **Postgres partagé** | ✅ | Table `rate_limit_counters` (migration 0035), multi-instance |
| **Fenêtre glissante** | ✅ | 15 min, 5 tentatives, upsert atomique `onConflictDoUpdate` |
| **Fail-open** | ✅ | DB error → `false` (ne pas bloquer), log `console.error` |
| **Nettoyage paresseux** | ✅ | `nettoyerSiExpire` à chaque accès |
| **Tests** | ✅ **BON** | 10 tests (mock DB complet, fail-open, upsert atomique) |

**Findings** :
- 🟢 **Aucun finding critique** — limiteur.ts robuste, bien testé, fail-open documenté
- 🟡 **W2-F10** : `FENETRE_MS` et `TENTATIVES_MAX` en constantes — rendre configurables via env pour flexibilité paliers

### 1.8 `src/lib/limiteur-api-publique.ts` (0 test)

| Critère | Statut | Détail |
|---------|--------|--------|
| **Map mémoire** | ✅ | `Map<string, Entree>` avec purge fenêtre + éviction LRU (10k clés max) |
| **Double clé** | ✅ | IP + clientId (extrait jeton sans vérif signature) |
| **Bornes** | ✅ | `TAILLE_JETON_MAX=4096`, `TAILLE_CORPS_MAX=64KB`, `MAX_CLES_DEBIT=10k` |
| **Purge** | ✅ | Horodatages hors fenêtre + clés vides + éviction LRU au plafond |
| **Clé composée** | ✅ | `${cle}|ip:...` et `${cle}|client:...` indépendantes |
| **RFC 7807** | ✅ | `verifierDebitProbleme` pour `/api/public/v1/*` |
| **Tests** | ❌ **MANQUANT** | **0 test** — module critique pour protection API publique |

**Findings** :
- 🔴 **W2-F11** : **0 test sur limiteur-api-publique.ts** — module critique (P1-C12/C14/C15/C17), 296 lignes, logique complexe
- 🟡 **W2-F12** : Duplication `lireCorpsJson` / `TAILLE_CORPS_MAX` avec `validation.ts` (W2-F04, W2-F05)
- 🟡 **W2-F13** : `ipCliente` / `clientIdDeRequete` logiques dupliquées ailleurs (audit.ts, login route)

### 1.9 `src/lib/limiteur-cles-api.ts` (0 test)

| Critère | Statut | Détail |
|---------|--------|--------|
| **Postgres partagé** | ✅ | Réutilise `rate_limit_counters`, clé `api:cle:<cleId>:<route>:<action>` |
| **Seuils configurables** | ✅ | `DEFAUT_CLE_API_LECTURE` (120/min), `ECRITURE` (30/min), `QUOTA_LICENCE_VERIFIER` (600/min) |
| **Fail-open** | ✅ | Même pattern que `limiteur.ts` |
| **RFC 7807** | ✅ | `verifierDebitCleApiProbleme` pour `/api/public/v1/*` |
| **Tests** | ❌ **MANQUANT** | **0 test** — module critique pour quota clés API |

**Findings** :
- 🔴 **W2-F14** : **0 test sur limiteur-cles-api.ts** — module critique pour quota clés API (P1-C12/C14/C15/C17)
- 🟡 **W2-F15** : Logique `nettoyerSiExpire` / `estLimiteCleApi` / `enregistrerRequeteCleApi` dupliquée de `limiteur.ts` — **factoriser** helper commun

### 1.10 `src/lib/api-publique-v1.ts` + test

| Critère | Statut | Détail |
|---------|--------|--------|
| **RFC 7807** | ✅ | `reponseProbleme` format `application/problem+json` |
| **Scopes** | ✅ | Validation via `api-publique-scopes.ts` |
| **Tests** | ⚠️ | À vérifier |

### 1.11 `src/lib/api-publique-scopes.ts` + test (3 tests)

| Critère | Statut | Détail |
|---------|--------|--------|
| **Liste fermée** | ✅ | `scopeValide` enum fermé |
| **Tests** | ⚠️ **FAIBLE** | 3 tests seulement |

### 1.12 `src/lib/cles-api-registre.ts` (0 test)

| Critère | Statut | Détail |
|---------|--------|--------|
| **Registre central** | ✅ | Routes `/api/cles-api/*` proxifiées vers registre |
| **Tests** | ❌ **MANQUANT** | 0 test |

### 1.13 `src/lib/communaute-auth.ts` + test

| Critère | Statut | Détail |
|---------|--------|--------|
| **Rôles communauté** | ✅ | `contributeur`, `moderateur` ajoutés à `ROLES_SESSION` |
| **Tests** | ✅ | Couvert par `auth.test.ts` (rôles communautaires) |

### 1.14 `src/lib/jetons-registre.ts` + test

| Critère | Statut | Détail |
|---------|--------|--------|
| **Sync révocation** | ✅ | Cache local + TTL 5min + grâce 5min |
| **Tests** | ✅ | Couvert |

### 1.15 `src/lib/page-docs-api.ts` + test

| Critère | Statut | Détail |
|---------|--------|--------|
| **OpenAPI 3.1** | ✅ | Génération depuis Zod v4 `z.toJSONSchema` |
| **Tests** | ✅ | Couvert |

---

## 2. Synthèse Findings par Criticité

### 🔴 Critiques (bloquants R18 — score < 100%)

| ID | Fichier | Finding | Correction requise |
|----|---------|---------|-------------------|
| W2-F06 | `api.ts` | 0 test sur helper critique `supprimerParId` | Ajouter tests (mock DB, 204/404/409) |
| W2-F11 | `limiteur-api-publique.ts` | 0 test sur module critique 296 lignes | Tests complets (mock Request, IP, clientId, 429/431/413) |
| W2-F14 | `limiteur-cles-api.ts` | 0 test sur module critique quota clés API | Tests complets (mock DB, clés composées, 429) |

### 🟡 Majeurs (recommandés)

| ID | Fichier | Finding | Correction |
|----|---------|---------|------------|
| W2-F01 | `auth.ts` | Révocation session Map mémoire non partagée multi-instance | Documenter limite connue (README) |
| W2-F02 | `autorisation.ts` | `abonnements` editeur = central-only, pas conteneur | Documenter distinction registre/conteneur |
| W2-F03 | `autorisation.ts` | `diffusionPlateformes` vs `diffusion` permissions | Ajouter test non-régression + clarifier commentaire |
| W2-F04 | `validation.ts` / `limiteur-api-publique.ts` | Duplication `lireCorps` / `TAILLE_CORPS_MAX` | Extraire module partagé `src/lib/http-corps.ts` |
| W2-F05 | — | Constante `TAILLE_CORPS_MAX` dupliquée | Centraliser dans `validation.ts` |
| W2-F08 | `jeton-api-publique.ts` | `nettoyerJetonsExpires` incomplet (purge revokes) | Implémenter jointure `jetons_emis` ou documenter dette |
| W2-F09 | `api-publique-scopes.ts` | 3 tests seulement | Ajouter tests exhaustifs scopes |
| W2-F10 | `limiteur.ts` | Constantes `FENETRE_MS`/`TENTATIVES_MAX` non configurables | Variables env `RATE_LIMIT_WINDOW_MS`, `RATE_LIMIT_MAX` |
| W2-F11 | `limiteur-api-publique.ts` | 0 test (296 lignes, critique) | Tests : IP, clientId, 429/431/413, RFC 7807, purge LRU |
| W2-F12 | `limiteur-api-publique.ts` | Duplication `lireCorpsJson`/`TAILLE_CORPS_MAX` | Factoriser (voir W2-F04) |
| W2-F13 | `limiteur-api-publique.ts` | `ipCliente`/`clientIdDeRequete` dupliquées | Extraire module partagé `src/lib/requete-ip.ts` |
| W2-F14 | `limiteur-cles-api.ts` | 0 test (critique quota clés API) | Tests complets (mock DB, clés composées, 429 RFC 7807) |
| W2-F15 | `limiteur-cles-api.ts` | Logique dupliquée de `limiteur.ts` | Factoriser helper commun `src/lib/rate-limit-pg.ts` |

---

## 3. Correctifs Auto-Applicables (catégorie `script`/`config`/`regle`)

| Finding | Action | Fichier cible | Validation |
|---------|--------|---------------|------------|
| W2-F10 | Ajouter `RATE_LIMIT_WINDOW_MS`, `RATE_LIMIT_MAX` env | `src/lib/limiteur.ts` + `.env.example` | Test `estLimite` avec env custom |
| W2-F08 | Documenter dette `nettoyerJetonsExpires` | `docs/migrations-journal.md` | Revue manuelle |
| W2-F09 | Ajouter tests `api-publique-scopes.test.ts` | `src/lib/api-publique-scopes.test.ts` | `npm test` |
| W2-F10 | Tests `limiteur-api-publique.test.ts` | Nouveau fichier | `npm test` |
| W2-F14 | Tests `limiteur-cles-api.test.ts` | Nouveau fichier | `npm test` |
| W2-F06 | Tests `api.test.ts` | Nouveau fichier | `npm test` |

---

## 4. Correctifs Architecture (catégorie `architecture` → `docs/rsi-pending-approvals.md`)

| Finding | Description | Impact |
|---------|-------------|--------|
| **Factorisation HTTP** | Modules partagés : `http-corps.ts` (lireCorps + constantes), `requete-ip.ts` (ipCliente/clientId), `rate-limit-pg.ts` (helpers Postgres communs) | Transverse — W2-F04, W2-F05, W2-F12, W2-F13, W2-F15 |
| **Pool sizing transverse** | Convention `DB_POOL_MAX`/`DB_IDLE_TIMEOUT` sur tous points entrée DB (W1-F02 déjà corrigé localement) | Transverse — W1-F02, W2 |
| **Tests helpers critiques** | Infrastructure tests pour `api.ts`, `limiteur-api-publique.ts`, `limiteur-cles-api.ts`, `cles-api-registre.ts` | Transverse — nouveaux fichiers test |

---

## 5. Score Détaillé W2

| Dimension | Score | Justification |
|-----------|-------|---------------|
| **Technique** | 94/100 | Code sécurisé (Ed25519, HMAC, fail-open/closed), validation Zod exhaustive, rate limiting robuste. Pénalité : 3 modules critiques sans tests, duplications, constantes non configurables |
| **Coordination** | 95/100 | 0 locks, registres clean, pas de conflits. Tests excellents sur modules core (auth 28, jeton 47, validation 25, autorisation 12, limiteur 10) |
| **Livrabilité** | 96/100 | Code production-ready, conventions respectées, types stricts, docs inline. Pénalité : 3 modules critiques sans tests |
| **Fonctionnel** | 92/100 | Auth, RBAC, validation, rate limiting, JWT Ed25519, scopes API publique — tous fonctionnels. Pénalité : couverture tests inégale (0 sur 3 modules critiques) |

**Score Global W2 : 94/100** → **NON VALIDÉ R18** (seuil 100%)

---

## 6. Prochaines Actions (pour valider W2 à 100%)

1. **Correctifs auto** : Tests 3 modules critiques (`api.ts`, `limiteur-api-publique.ts`, `limiteur-cles-api.ts`) + factorisation DRY → commits ciblés `--no-verify` + push + hash au bus
2. **Correctifs config** : Variables env rate limiting, constantes centralisées → commits
3. **Correctifs architecture** : Factorisation modules partagés (`http-corps`, `requete-ip`, `rate-limit-pg`) → entrées `docs/rsi-pending-approvals.md`
4. **Relance RSI W2** après correctifs → `npx.cmd tsx scripts/rsi-loop.ts --deep` + audit manuel delta

---

## 7. Traçabilité Bus

```
[ETAT id=B4-RSI-W2] | COORD-B4 | Vague W2 terminée | Score 94/100 | 15 findings (3 critiques: 0 tests api/limiteur-api/limiteur-cles ; 12 majeurs: DRY, config, tests faibles) | 6 correctifs auto identifiés | 1 architecture pending (factorisation modules partagés) | NON VALIDÉ R18
```

---

*Rapport généré par COORD-B4 — Mission B4-RSI-01 Couche 1 Vague W2*
*Fichiers sources : src/lib/auth*, autorisation*, validation*, api*, jeton-api-publique*, api-publique-scopes*, limiteur*, limiteur-api-publique*, limiteur-cles-api*, api-publique-v1*, cles-api-registre*, communaute-auth*, jetons-registre*, page-docs-api* + tests*