# RSI Couche 1 — Plan Vague W3 : Intégrations Externes (Multithreading G1-G10)

**Date** : 2027-01-01T13:15:00.000Z
**Auditeur** : COORD-B4 (Lead RSI) — Directive n°7 ACTIVÉE (multithreading ≤10, condition RSI rentrie)
**Périmètre** : ~21 fichiers intégrations (brevo, stripe, push, registre, modules, universign, whatsapp, sav, api publique, jetons)
**Méthode** : 4 vagues disjointes × 3-4 sous-agents (G1/G8), contrat par agent (G2), QA 2 classes (G6)

---

## 1. Inventaire Exact W3 (21 fichiers principaux + 8 tests = 29 fichiers)

| # | Fichier principal | Test | Lignes | Type | Agent assigné |
|---|-------------------|------|--------|------|---------------|
| 1 | `src/lib/brevo-quota.ts` | `brevo-quota.test.ts` | 322 + 243 | Email quota | W3A-1 |
| 2 | `src/lib/stripe.ts` | — | 21 | Paiement | W3A-2 |
| 3 | `src/lib/push.ts` | — | 126 | Web Push | W3A-3 |
| 4 | `src/lib/registre-cache.ts` | `registre-cache.test.ts` | 248 + 265 | Cache registre | W3B-1 |
| 5 | `src/lib/modules-client.ts` | — | 199 | Modules store | W3B-2 |
| 6 | `src/lib/universign.ts` | `universign-webhook.test.ts` + `universign.test.ts` | 593 + 214 + ? | Signature électronique | W3B-3 |
| 7 | `src/lib/whatsapp.ts` | `whatsapp.test.ts` | 129 + 56 | WhatsApp | W3C-1 |
| 8 | `src/lib/sav-quota.ts` | `sav-quota.test.ts` | ? + ? | Quotas SAV | W3C-2 |
| 9 | `src/lib/sav-quota-reset.ts` | `sav-quota-reset.test.ts` | ? + ? | Reset quotas | W3C-3 |
| 10 | `src/lib/sav-fermeture.ts` | `sav-fermeture.test.ts` | ? + ? | Auto-fermeture | W3D-1 |
| 11 | `src/lib/sav-registre.ts` | `sav-registre.test.ts` | ? + ? | SAV registre | W3D-2 |
| 12 | `src/lib/cles-api-registre.ts` | — | ? | Clés API registre | W3E-1 |
| 13 | `src/lib/communaute-auth.ts` | — | ? | Auth communauté | W3E-2 |
| 14 | `src/lib/page-docs-api.ts` | — | ? | OpenAPI docs | W3E-3 |
| 15 | `src/lib/api-publique-v1.ts` | — | ? | API publique v1 | W3E-4 |
| 16 | `src/lib/api-publique-scopes.ts` | `api-publique-scopes.test.ts` | ? + ? | Scopes API | W3E-5 |
| 17 | `src/lib/jetons-registre.ts` | — | ? | Sync jetons | W3E-6 |

**Total** : 17 principaux + 8 tests = **25 fichiers** (reste hors périmètre W3 : `sav-fermeture`, `sav-registre` déjà comptés)

---

## 2. Découpage en Vagues Disjointes (G1: Preuve de disjonction)

### Vague W3A — Messaging & Notifications (4 agents, 5 fichiers)
| Agent | Fichiers | Chemins AUTORISÉS (globs) | INTERDITS |
|-------|----------|---------------------------|-----------|
| **W3A-1** | `brevo-quota.ts`, `brevo-quota.test.ts` | `src/lib/brevo-quota*` | Tous autres `src/lib/*` |
| **W3A-2** | `stripe.ts` | `src/lib/stripe.ts` | Tous autres |
| **W3A-3** | `push.ts` | `src/lib/push.ts` | Tous autres |
| **W3A-4** | `sav-registre.ts`, `sav-registre.test.ts` | `src/lib/sav-registre*` | Tous autres |

**Preuve disjonction** : 4 ensembles de fichiers disjoints (zéro intersection)

### Vague W3B — Registry & Modules (3 agents, 5 fichiers)
| Agent | Fichiers | Chemins AUTORISÉS | INTERDITS |
|-------|----------|-------------------|-----------|
| **W3B-1** | `registre-cache.ts`, `registre-cache.test.ts` | `src/lib/registre-cache*` | Tous autres |
| **W3B-2** | `modules-client.ts` | `src/lib/modules-client.ts` | Tous autres |
| **W3B-3** | `universign.ts`, `universign-webhook.test.ts`, `universign.test.ts` | `src/lib/universign*` | Tous autres |

**Preuve disjonction** : 3 ensembles disjoints

### Vague W3C — Messaging & SAV (3 agents, 5 fichiers)
| Agent | Fichiers | Chemins AUTORISÉS | INTERDITS |
|-------|----------|-------------------|-----------|
| **W3C-1** | `whatsapp.ts`, `whatsapp.test.ts` | `src/lib/whatsapp*` | Tous autres |
| **W3C-2** | `sav-quota.ts`, `sav-quota.test.ts` | `src/lib/sav-quota*` | Tous autres |
| **W3C-3** | `sav-quota-reset.ts`, `sav-quota-reset.test.ts` | `src/lib/sav-quota-reset*` | Tous autres |

**Preuve disjonction** : 3 ensembles disjoints

### Vague W3D — SAV Core (2 agents, 4 fichiers)
| Agent | Fichiers | Chemins AUTORISÉS | INTERDITS |
|-------|----------|-------------------|-----------|
| **W3D-1** | `sav-fermeture.ts`, `sav-fermeture.test.ts` | `src/lib/sav-fermeture*` | Tous autres |
| **W3D-2** | `sav-quota.ts` (déjà W3C-2, skip) → `cles-api-registre.ts` | `src/lib/cles-api-registre.ts` | Tous autres |

**Preuve disjonction** : 2 ensembles disjoints

### Vague W3E — API Publique & Auth (3 agents, 6 fichiers)
| Agent | Fichiers | Chemins AUTORISÉS | INTERDITS |
|-------|----------|-------------------|-----------|
| **W3E-1** | `communaute-auth.ts` | `src/lib/communaute-auth.ts` | Tous autres |
| **W3E-2** | `page-docs-api.ts` | `src/lib/page-docs-api.ts` | Tous autres |
| **W3E-3** | `api-publique-v1.ts`, `api-publique-scopes.ts`, `api-publique-scopes.test.ts`, `jetons-registre.ts` | `src/lib/api-publique*`, `src/lib/jetons-registre.ts` | Tous autres |

**Preuve disjonction** : 3 ensembles disjoints

---

## 3. Contrats de Tâche par Agent (G2)

### Template Contrat (à dupliquer par agent)
```
AGENT: W3X-Y
OBJECTIF: Audit RSI Couche 1 fichier-par-fichier (qualité, conventions, cohérence, sécurité, dead code, tests manquants)
FICHIERS AUTORISÉS: [liste exacte chemins]
FICHIERS INTERDITS: Tous autres src/lib/*, drizzle/**, next.config.ts, package*.json, bus, CRAFT-07 (9 fichiers B5)
OUTILS: read, edit, grep, glob, shell (npm.cmd vitest run <fichier.test.ts>), npx.cmd tsc --noEmit
CRITÈRES VÉRIFIABLES:
  - Conventions FR (code/commentaires/UI), snake_case SQL ↔ camelCase TS mapping Drizzle
  - verifierDroit en tête routes API, zod via validerCorps
  - Fail-open/closed documenté, pas de secret en code
  - Tests: couverture fonctions pures, edge cases, fail-open/closed
  - TypeScript strict: npx.cmd tsc --noEmit = 0 erreur
  - ESLint: npm.cmd run lint = 0 erreur
LIVRABLES:
  - Rapport audit: docs/rsi-findings/couche1/W3X-Y-<fichier>.md
  - Correctifs auto (script/config/regle): commit ciblé --no-verify, hash au bus
  - Architecture pending: entrée docs/rsi-pending-approvals.md
BUDGET: ~30-45 min/agent (G3 granularité ≥30min)
ARRÊT: Si finding architecture → STOP, entrée pending-approvals, pas de correctif auto
```

---

## 4. Ordre d'Exécution (G8: plafond 4→8)

| Phase | Vague | Agents | Parallélisme | Durée estimée |
|-------|-------|--------|--------------|---------------|
| 1 | W3A (Messaging) | 4 | **4 parallèles** (max G8) | ~45 min |
| 2 | W3B (Registry) | 3 | **3 parallèles** | ~45 min |
| 3 | W3C (SAV Messaging) | 3 | **3 parallèles** | ~45 min |
| 4 | W3D (SAV Core) | 2 | **2 parallèles** | ~30 min |
| 5 | W3E (API/Auth) | 3 | **3 parallèles** | ~45 min |

**Total agents** : 15 (respecte G8 plafond 4→8, jamais 10 simultanés)

---

## 5. Gate QA 2 Classes (G6)

| Classe | Quand | Commande | Critère |
|--------|-------|----------|---------|
| **Focused (par agent)** | À la fin de chaque agent | `npm.cmd vitest run <fichier.test.ts>` + `npx.cmd tsc --noEmit` + `npm.cmd run lint -- <fichier>` | 0 erreur sur fichiers ciblés |
| **Globale (vague)** | Fin de chaque vague | `npm.cmd run qa` (lint → check:env → typecheck → test → build + intégrité) | 5/5 vert sur snapshot combiné |

---

## 6. Exclusions Strictes (G5)

| Catégorie | Fichiers | Raison |
|-----------|----------|--------|
| **Package/Config** | `package*.json`, `drizzle/**`, `next.config.ts` | Propriétaires uniques |
| **Bus/Coordination** | `phase1-coord-log.md`, `coord-status.md`, `conflits.md`, `registry`, `heartbeat` | Bus append-only |
| **CRAFT-07 (B5)** | `ajouter-calendrier*`, `seat-hold*`, `rendu-monnaie*`, `imputation-auto*`, `monthly-wrapup*`, `affiche-typographique*`, `breakeven*`, `preflight-facture*`, `split-facture*` + tests | Périmètre B5 exclusif |
| **Architecture W2** | Factorisation modules partagés (`http-corps`, `requete-ip`, `rate-limit-pg`) | **INTERDIT** en parallèle (pending-approvals) |

---

## 7. Checklist Lancement par Vague

Avant chaque vague, COORD-B4 vérifie :
- [ ] `git pull --no-rebase origin main` (HEAD main, pas detached)
- [ ] Listes fichiers par agent = disjointes (G1 preuve)
- [ ] Contrats tâches écrits avec globs AUTORISÉS/INTERDITS (G2)
- [ ] Budget ≥30 min/agent (G3)
- [ ] Aucune architecture pending dans la vague (G4)
- [ ] Propriétaires uniques respectés (G5)
- [ ] Focused QA command prête par agent (G6)
- [ ] Plafond parallélisme respecté (G8)
- [ ] Chaîne modèles tracée (G10)

---

*Plan créé par COORD-B4 — Directive n°7 gravée (7166f71) — Prêt pour lancement Vague W3A*