# 07 — Critères RSI Étendus (Synthèse Transverse)

## 1. Sources (Consolidées des axes 1, 2, 4)

- Axe 1 : ICLR 2026, RSI-Compass, WaytoAGI, Enterprise RSI, RSI-Index, RSI-Forge, RSI Bench
- Axe 2 : Google SRE, Sefism, Launch Ready Code, Creuto, IMT Solutions, Ganesh Shah, Infinisynapse
- Axe 4 : OWASP Multi-Tenant, devshire.ai, aetherio.tech, designrevision, sortnex, direlli

## 2. 8 Critères Consolidés pour le Moteur RSI

### 1. Vérification INDÉPENDANTE (Multi-juge) — Axe 1
**Principe** : Tout score RSI haut doit être re-vérifiable par un second agent (pas le moteur seul).
**Source** : Enterprise RSI (couche évaluation indépendante), RSI-Compass (multi-judge policy auditing), RSI-Forge (Reviewer agent).
**Application MidasERP** : Moteur `rsi-loop.ts` unique, auto-évalué. Pas de second juge.
**Implémentation proposée** : Phase `VERIFY` → appeler agent `qa-tests` ou `explore` en read-only pour valider scores + preuves. Résultat : `independent_verification: { validator: "qa-tests", score_delta: number, verdict: "confirm" | "adjust" | "reject" }` ajouté à `historyEntry`.

### 2. Held-out / Non-régression Stricte — Axe 1
**Principe** : Un « FIX » ne doit jamais régresser la QA. Un changement par round, gardé seulement si le score held-out s'améliore.
**Source** : WaytoAGI (« un changement par round, testé, gardé si held-out améliore »), RSI-Index (grading isolé), RSI Bench (« évaluer si vraiment amélioré »).
**Application MidasERP** : `fix()` applique multiples correctifs auto (lignes 870-902). Scores comparés mais pas de dataset held-out formel. QA complète (`run-qa.mjs`) exécutée séparément.
**Implémentation proposée** :
- Définir `HELD_OUT_METRICS = [build_time, test_flaky_rate, backup_restore_time, rollback_time, audit_high_count]`
- Mesurer AVANT/APRÈS chaque FIX sur snapshot gelé
- Rejeter FIX si `any(held_out_metric_worse)` ou `qa_full_fails`
- Un seul FIX auto-applicable par cycle RSI (modifier `fix()` pour retourner 1 seul `applied`)

### 3. Grading Isolé (Snapshot Gelé) — Axe 1 (RSI-Index)
**Principe** : Lecture sur snapshot gelé — 9/10 échecs audit avaient accès aux réponses de référence sans isolation.
**Source** : RSI-Index (submissions gelées conteneur séparé, index normalisé [0,1] → 0-100, logs = preuve séparée des scores).
**Application MidasERP** : Snapshot atomique OBSERVE ✓ (lignes 221-245 `rsi-loop.ts`) mais **même process**, pas conteneur séparé.
**Implémentation proposée** : Phase `VERIFY` → `docker run --rm -v $(pwd):/repo:ro midaserp-rsi-grader /repo/scripts/rsi-loop.ts --verify-only --snapshot <git-sha>` — image `midaserp-rsi-grader` = runner + scripts seulement, pas de node_modules source.

### 4. Anti Reward-Hacking (Exclusions Documentées + Auditable) — Axes 1+2
**Principe** : Toute exclusion de score/métrique doit être documentée + auditable (champ `calibration`), jamais de suppression silencieuse de patterns.
**Source** : RSI-Forge (risks shortcut/reward hacking), RSI-Index (logs expériences = preuve séparée), Launch Ready Code (score /100 transparent).
**Application MidasERP** : Champ `calibration` dans `VERIFY` (lignes 1037-1056) — 2 règles (`node_mismatch_informational`, `rsi_files_excluded_from_dirty_tree`). **Mais** : pas de champ systématique pour exclusions de patterns (ex. fail-open cluster ignoré dans score fonctionnalité si < seuil).
**Implémentation proposée** : Étendre `calibration` à array d'objets `{ id, description, applied, justification, pattern_excluded?, metric_adjusted? }`. Tout pattern détecté en ANALYZE mais non pénalisé dans SCORES → entrée calibration obligatoire. Auditabilité : `grep calibration docs/rsi-history.md | jq .`

### 5. Preuve Négative Requise (Tests Negative-Path) — Axes 2+4
**Principe** : Tests negative-path (cross-tenant, fail-open, révocation) exigés dans les preuves RSI.
**Source** : OWASP/devshire.ai (NEGATIVE-PATH TESTS obligatoires pour RLS), Infinisynapse (dégradation gracieuse documentée), Ganesh Shah (race conditions, transaction boundaries).
**Application MidasERP** : Tests unitaires uniquement (101 fichiers, 948 tests), **pas de tests cross-tenant**, **pas de tests fail-open régression**, **pas de tests révocation accès**.
**Implémentation proposée** : Suite `src/**/*.negative-path.test.ts` (nouvelle convention) — exécuter en `--deep` mode RSI. Exemples :
- Cross-tenant : `GET /api/clients/<autre-id>` avec token client A → 403
- Fail-open : simulation registre indisponible → cache/fallback behavior + alerte
- Révocation : `POST /api/cles-api/revoquer` → `jetons_revokes` peuplé → appel API publique avec jeton révoqué → 401
- Preuve RSI : `negative_path_tests: { executed: true, passed: N, failed: 0, new_patterns_covered: [...] }` dans `deep_inventory`

### 6. Score Production-Readiness /100 (4×25) comme Vue Complémentaire — Axe 2
**Principe** : Score /100 = 4 dimensions × 25 (sécurité, fiabilité, performance, monitoring) — vue complémentaire des 4 dimensions RSI actuelles.
**Source** : Launch Ready Code (moyenne apps ~44/100, <60 = pas launch-ready), Creuto (load tests, backup restauré, rollback chronométré).
**Application MidasERP** : 4 dimensions RSI = technique, coordination, livrabilité, fonctionnalité code. **Pas de score production-readiness**.
**Implémentation proposée** : Ajouter dans `computeScores()` (rsi-loop.ts:1099) :
```typescript
productionReadiness: {
  security: { score: number; checks: [...] },      // 25 pts max
  reliability: { score: number; checks: [...] },   // 25 pts max
  performance: { score: number; checks: [...] },   // 25 pts max
  monitoring: { score: number; checks: [...] }     // 25 pts max
}
```
Mapping depuis checklists existantes : `phase-5-deployment-checklist.md` sections 1,4,3,10 → scores normalisés 0-25.

### 7. « Backup Jamais Restauré Ne Compte Pas » — Axe 2 (Sefism)
**Principe** : Les runbooks non EXÉCUTÉS ne comptent pas comme preuve. Preuve = exécution réelle + métriques (durée, données récupérées, écarts).
**Source** : Sefism (« Un backup jamais restauré compte-t-il ? NON »), Creuto (backup restauré testé), Infinisynapse (test restauration chronométré).
**Application MidasERP** : `docs/runbooks/backup-restore.md` §2 « test mensuel OBLIGATOIRE » — **écrit mais jamais exécuté**. `phase-5-deployment-checklist.md:B-05` « Test restauration complet effectué < 30 j » → ☐.
**Implémentation proposée** :
- RSI `VERIFY` deep : vérifier `last_backup_restore_test` timestamp dans `docs/runbooks/backup-restore-log.md`
- Si `> 30 jours` → `livrabilite.score -= 15`, `calibration.push({ id: "backup_restore_stale", ... })`
- Preuve requise : entrée log avec `duration_seconds`, `data_recovered_bytes`, `discrepancies`, `operator_signature`

### 8. Traçabilité Récompense→Preuve→Commit par FIX — Axes 1+6
**Principe** : Chaîne complète : pattern détecté → FIX proposé → preuve (test, métrique) → commit → score delta mesuré.
**Source** : RSI-Index (logs expériences = preuve séparée), Enterprise RSI (tracking expériences reproductible), R21 (dimension temporelle tâches).
**Application MidasERP** : `rsi-history.md` a `applied[]` + `scores` + `timestamp` mais **pas de lien direct FIX→commit→preuve**. `applied` = strings génériques.
**Implémentation proposée** : Structure `applied` enrichie :
```json
{
  "fix_id": "FIX-20270101-001",
  "pattern": "fail_open_cluster",
  "action": "added_regression_test",
  "files_changed": ["src/lib/limiteur.test.ts"],
  "commit_sha": "abc1234",
  "proof": { "test_added": true, "test_name": "fail-open regression", "held_out_delta": 0 },
  "score_before": { "fonctionnaliteCode": 72 },
  "score_after": { "fonctionnaliteCode": 78 },
  "validator": "qa-tests"
}
```

## 3. Mapping Proposé vers `scripts/rsi-loop.ts` (Sans Modifier le Code)

### Nouvelles interfaces à ajouter (conceptuelles)
```typescript
// Dans rsi-loop.ts exports
export interface IndependentVerification {
  validator: "qa-tests" | "explore" | "architect";
  scoreDelta: Record<keyof Scores, number>;
  verdict: "confirm" | "adjust" | "reject";
  notes: string;
}

export interface HeldOutMetrics {
  buildTimeMs: number;
  testFlakyRate: number;
  backupRestoreTimeSec: number;
  rollbackTimeSec: number;
  auditHighCount: number;
  measuredAt: string;
  snapshotSha: string;
}

export interface NegativePathProof {
  executed: boolean;
  passed: number;
  failed: number;
  newPatternsCovered: string[];
  details: Array<{ test: string; expected: string; actual: string }>;
}

export interface ProductionReadinessScore {
  security: { score: number; max: 25; checks: string[] };
  reliability: { score: number; max: 25; checks: string[] };
  performance: { score: number; max: 25; checks: string[] };
  monitoring: { score: number; max: 25; checks: string[] };
  total: number; // /100
}

export interface BackupRestoreProof {
  executedAt: string;
  durationSeconds: number;
  dataRecoveredBytes: number;
  discrepancies: string[];
  operatorSignature: string;
  logPath: string;
}

export interface FixTraceability {
  fixId: string;
  pattern: string;
  action: string;
  filesChanged: string[];
  commitSha: string;
  proof: Record<string, unknown>;
  scoreBefore: Partial<Scores>;
  scoreAfter: Partial<Scores>;
  validator: string;
}
```

### Modifications `RsiReport.data` (VERIFY phase)
```typescript
data: {
  // ... existant
  independent_verification: IndependentVerification | null;
  held_out_metrics: HeldOutMetrics | null;
  negative_path_proof: NegativePathProof | null;
  production_readiness: ProductionReadinessScore | null;
  backup_restore_proof: BackupRestoreProof | null;
  fix_traceability: FixTraceability[];
  calibration: CalibrationEntry[]; // étendu
}
```

### Nouvelles étapes dans phases
| Phase | Ajout |
|-------|-------|
| OBSERVE (deep) | Collecter `held_out_metrics` sur snapshot HEAD ; lire `backup-restore-log.md` |
| ANALYZE | Détecter patterns « exclusion sans calibration », « proof négative manquante » |
| FIX | **Un seul** correctif auto-applicable ; générer `fix_traceability` entry |
| VERIFY | Appeler validateur indépendant ; exécuter negative-path tests ; calculer production_readiness ; vérifier backup restore proof ; écrire tout dans history |

## 4. Incohérences Découvertes entre Recherche et État Actuel Repo (Points d'Attention COORD1)

| # | Incohérence | Source Recherche | État Repo | Impact |
|---|-------------|------------------|-----------|--------|
| 1 | **Pas de second juge RSI** | Enterprise RSI, RSI-Compass, RSI-Forge | Moteur unique auto-évalué | Score RSI non auditable indépendamment |
| 2 | **Pas de held-out formel** | WaytoAGI, RSI-Index, RSI Bench | Scores comparés mais pas dataset held-out | Risque reward-hacking / régression silencieuse |
| 3 | **Grading même process** | RSI-Index (9/10 échecs sans isolation) | Snapshot atomique mais même processus | Contamination possible |
| 4 | **Tests negative-path absents** | OWASP (obligatoire), Infinisynapse | Tests unitaires seulement (pas cross-tenant, fail-open, révocation) | Failles isolation non détectées |
| 5 | **Backup restore jamais testé** | Sefism, Creuto, Infinisynapse | Runbook écrit « test mensuel obligatoire » — **jamais exécuté** | DRP non validé, RPO/RTO théoriques |
| 6 | **Rollback jamais chronométré** | Creuto, Infinisynapse | Documenté < 5 min — **jamais testé conditions réelles** | MTTR inconnu |
| 7 | **Load tests absents** | Creuto, Google SRE, Launch Ready Code | Tests unitaires uniquement (948 tests) | Performance production inconnue |
| 8 | **Status page absente** | Creuto, Infinisynapse | **Inexistante** | Communication incident dégradée |
| 9 | **Proration Stripe native non utilisée** | Designrevision (« là que la plupart cassent ») | Prorata maison TODO route.ts:115 | Risque facturation incorrecte |
| 10 | **Dunning / Customer Portal / Reconciliation absents** | Vertexstack, Consumoteca, Stripe best practices | Webhooks de base seulement | Churn involontaire 5-10% revenu, support tickets évitables |
| 11 | **RLS Postgres absent sur registre** | OWASP, devshire.ai (2e couche obligatoire) | Isolation applicative seulement (MATRICE) | BOLA vector n°1 fuites SaaS |
| 12 | **Secrets central-only pas dans compose** | aetherio.tech (gestionnaire centralisé) | Lacune connue README — injectés hors compose | Rotation/traçabilité secrets manuelle |
| 13 | **Estimation tâches non formalisée** | R21 (dimension temporelle), PERT, analogique | Rétro-estimation seulement via git log | Planning non fiable, ETA cumulées absentes |
| 14 | **Score production-readliness /100 absent** | Launch Ready Code (4×25) | 4 dimensions RSI différentes | Pas de benchmark launch-ready vs industrie |
| 15 | **Fix traceability incomplète** | RSI-Index, Enterprise RSI, R21 | `applied[]` strings génériques, pas lien commit→preuve | Auditabilité limitée, calibration opaque |

## 5. Priorisation Recommandée pour Prochaines RSI

| Priorité | Critère | Action Immédiate |
|----------|---------|------------------|
| **P0** | Backup restore testé | Exécuter `docker compose run --rm sauvegarde` + restauration clone staging cette semaine |
| **P0** | Tests negative-path cross-tenant | Créer `src/lib/autorisation.negative-path.test.ts` (3 tests minimum) |
| **P1** | Second juge RSI | Implémenter appel `qa-tests` en phase VERIFY (read-only) |
| **P1** | Held-out metrics + rollback test | Définir 5 métriques held-out + tester rollback < 5 min |
| **P1** | Proration Stripe native | Remplacer TODO route.ts:115 par `subscription.update({ proration_behavior: "create_prorations" })` |
| **P2** | Dunning + Portal + Reconciliation | 3 tâches backlog (T-024, T-100, T-061) — spécifier puis implémenter |
| **P2** | RLS Postgres registre | Migration additive + politiques sur 6 tables critiques |
| **P2** | Load tests + Status page | k6 script routes critiques + page `/status` statique |
| **P3** | Estimation formelle coord-tasks | Créer `docs/coord-tasks.md` + rétro-peupler depuis git/rsi-history |
| **P3** | Score production-readiness /100 | Ajouter dimension dans `computeScores()` + mapping checklist phase-5 |
| **P3** | Secrets gestionnaire centralisé | Évaluer Vault/Doppler + rotation 90j |
| **P3** | Fix traceability enrichie | Modifier `applied[]` structure + `calibration` systématique |