# 02 — Production-Readiness SaaS

## 1. Sources

- Google SRE Launch Coordination Checklist — sre.google/sre-book/launch-checklist/
- Sefism Production Readiness Checklist — sefism.com/checklists/production-readiness-checklist
- Launch Ready Code SaaS Launch Readiness — launchreadycode.com/blog/saas-launch-readiness-checklist
- Creuto SaaS Launch Checklist Engineering Readiness — creuto.com/saas-launch-checklist-engineering-readiness
- IMT Solutions 5 Piliers — imt-soft.com/5-piliers
- Ganesh Shah SaaS Production Readiness — ganeshshah.com/blogs/saas-production-readiness-checklist
- Infinisynapse 48 Points — infinisynapse.com

## 2. Findings clés

- **Google SRE Launch Checklist** : périmètre release, dépendances externes, navigateurs/appareils, volume/peak traffic, temps de réponse acceptables, cibles uptime, rétention données, exigences légales, limites connues, métriques de succès. La checklist exige une revue formelle par toutes les parties prenantes avant tout go-live.
- **Sefism (calqué Google SRE)** : ownership/docs, fiabilité/capacité, observabilité/alerting, déploiement/rollback, données/récupération, sécurité bases, incident readiness. **Citation** : « Un backup jamais restauré compte-t-il ? NON ». L'accent est mis sur l'exécution effective des procédures, pas sur leur existence documentaire.
- **Launch Ready Code** : readiness = SCORE /100 = 4 dimensions × 25 (sécurité, fiabilité, performance, monitoring). Moyenne apps IA-scannées ~44/100 ; <60 = « ça marche mais pas launch-ready ». OWASP Top 10 + NVD comme références. Le scoring quantitatif permet de tracker la progression vers launch-ready.
- **Creuto** : load tests signup+checkout, backup restauré, retries/timeouts, staged rollout + rollback REPRÉSENTÉ et chronométré, canary sous trafic réel, rate limits vendors, edge cases billing, alertes erreurs, status page. Insiste sur le « rehearsed » rollback — la théorie ne suffit pas.
- **IMT Solutions** : operational readiness (on-call, SLO) + customer readiness (docs utilisateurs externes, release notes, knowledge base). La readiness client est souvent oubliée : docs publiques, changelog, support prêt.
- **Ganesh Shah** : memory leaks, race conditions états critiques, updates concurrents, transaction boundaries, TODO/FIXME en chemins critiques, JAMAIS secrets dans logs, build prod exclut debug ; dépendances : circulaires, versions unsafe, APIs runtime dépréciées, exposition client code serveur, warnings build prod ; **checks automatisés CI — « critical checks fail the pipeline »**. La CI doit être une porte infranchissable, pas un avertissement.
- **Infinisynapse 48 points** : retries exponential backoff, circuit breaker/fail-fast, dégradation gracieuse DOCUMENTÉE (quelles fonctions se désactivent), load test routes top, SLO/error budget même informel, status page stub ; webhooks idempotents, version de schéma live, ownership rollback 2h du matin. La propriété claire du rollback (qui décide, qui exécute) est critique.
- **Chaos Engineering Pre-req** (Google SRE + Creuto) : avant go-live, injecter des pannes contrôlées (kill pod, latency injection, DB failover) pour valider résilience réelle — pas seulement théorie.
- **Dependency Drift Detection** (Ganesh Shah) : scans automatisés dépendances (versions, circulaires, unsafe) en CI + alerting sur dérive — pas de surprise à l'exécution.

## 3. Application à MidasERP

### Checklist Phase 5 existante : `docs/phase-5-deployment-checklist.md` (160+ items)
- **Infrastructure** (I-01 à I-16) : Dockerfile multi-target ✓, compose dev/prod ✓, provisionner-client.sh ✓, secrets central-only ✓, SSL/TLS/DNS ✓, monitoring/logs/alertes ✓, isolation réseau conteneurs clients ✓, volumes persistants ✓, backup volumes ✓
- **Base de données** (D-01 à D-12) : migrations versionnées additives ✓, db:generate/migrate/seed ✓, rollback documenté ✓, 3 cycles à blanc staging ✓, backup quotidien pg_dump ✓, **test restauration < 30j ☐ (D-08)**, index critiques ✓, autovacuum ✓, PgBouncer ✓, HA standby ✓
- **Application** (A-01 à A-15) : build/typecheck/lint ✓, `npm audit --audit-level=high` ✓ (A-03), env paresseuses ✓, health check ✓, feature flags D13 ✓, cron traduction ✓, RBAC matrice deny-by-default ✓, API publique Ed25519/scopes ✓, OpenAPI zod v4 ✓, headers sécurité ✓, pages non-auth ✓, contenu échappé ✓, session HMAC 12h ✓, navigation filtrée ✓
- **Sécurité** (S-01 à S-15) : secrets non commités ✓, CORS restreint ✓, CSP ✓, rate limiting ✓, audit CI ✓, lockfile npm ci ✓, argon2id/HMAC ✓, RBAC rôles complets ✓, artiste scopé ✓, editeur hors UI ✓, audit log immuable ✓, webhooks signature/idempotence ✓, uploads validation ✓, WASM sandbox Extism ✓, **pentest externe < 6 mois ☐ (S-15)**
- **CI/CD** (C-01 à C-10) : pipeline lint→test→tsc→build ✓, tests Vitest (101 fichiers, 948 tests) ✓, audit statique intégration/perf ✓, build Docker runner < 500Mo ✓, **stratégie déploiement blue/green/canary ☐ (C-06)**, **rollback < 5 min ☐ (C-07)**, env CI séparées ✓, artefacts 30j ✓, notification déploiement ✓
- **Documentation** (O-01 à O-10) : README à jour ✓, API docs ✓, runbooks (backup-restore, rollback, scaling) ✓, on-call.md ✓, provisionner-client ✓, admin/editeur création ✓, charte store ✓, aide UI ✓, mentions légales/RGPD ✓, **ADR D12-D25 ☐ (O-10)**
- **Backup & DRP** (B-01 à B-10) : stratégie DB+volumes ✓, chiffrement ✓, stockage hors site ✓, RPO ≤ 24h/RTO ≤ 4h ✓, **test restauration complet < 30j ☐ (B-05)**, DRP écrit ✓, test partiel < 90j ✓, config versionnée ✓, plan comm incident ✓, **post-mortem template < 48h ✓ (B-10)**

### Runbooks existants
- `docs/on-call.md` — rôles (primary/secondary/COORD1/DBA/Tech Lead), rotation hebdomadaire, escalade P1/P2/P3, contacts, canaux, communication, check-list ouverture garde, journal
- `docs/alerting-runbook.md` — priorités, diagnostic guidé (health check, DB, 5xx/latence, ressources, cron/backup, perte métriques), escalade, communication, clôture + post-mortem < 48h
- `docs/runbook-deploiement-prod.md` — procédures déploiement
- `docs/runbooks/backup-restore.md` — test mensuel OBLIGATOIRE écrit (pas encore exécuté réellement)
- `docs/runbooks/rollback.md` — geste de retour arrière

### Gaps critiques vs recherche
| Critère recherche | État MidasERP | Priorité |
|------------------|---------------|----------|
| Backup restauré testé réellement (mensuel) | Écrit dans runbook, **jamais exécuté** | **P1** |
| Rollback chronométré < 5 min | Documenté, **jamais testé en conditions réelles** | **P1** |
| Load tests signup+checkout/routes top | **Absents** (tests unitaires seulement) | **P1** |
| Status page (même stub) | **Absente** | **P2** |
| SLO/error budget formels | Informels seulement (alerting-runbook seuils) | **P2** |
| Score /100 4×25 (sécurité, fiabilité, perf, monitoring) | Non implémenté — dimensions RSI différentes | **P2** |
| Pentest externe < 6 mois | **Non fait** | **P3** |
| ADR D12-D25 | Décisions dans README seulement | **P3** |

### Preuves d'ancrage repo
- `docs/phase-5-deployment-checklist.md:1-189` — 160+ items, 7 sections, sign-off final
- `docs/on-call.md:1-108` — rôles, escalade, contacts, communication, journal
- `docs/alerting-runbook.md:1-150` — diagnostic guidé, escalade, clôture
- `docs/runbooks/backup-restore.md` — test mensuel obligatoire (non exécuté)
- `AGENTS.md:D13` — dégradation silencieuse intégrations optionnelles
- `scripts/rsi-loop.ts:1188-1195` — livrabilité score inclut « docs à jour » + migrations OK

## 4. Critères/Actions recommandés pour les RSI futures

1. **Exécuter le test de restauration mensuel** : planifier `docker compose run --rm sauvegarde` + restauration sur clone staging, chronométrer (cible RTO ≤ 4h), documenter durée/écarts dans `docs/rsi-history.md`. Preuve requise : entrée `backup-restore-log.md` avec `duration_seconds`, `data_recovered_bytes`, `discrepancies`, `operator_signature`.
2. **Tester le rollback < 5 min** : simuler déploiement défaillant → rollback image précédente, mesurer temps réel, valider health check post-rollback. Documenter dans `docs/runbooks/rollback-log.md` avec timestamp décision, durée, MTTR effectif.
3. **Implémenter load tests** : `scripts/smoke-tests.sh` existe (alerting-runbook:69) — l'étendre en test de charge k6/Gatling sur routes critiques (/api/store/commandes, /api/public/*, /api/health, checkout Stripe). Cible : 100 req/s soutenu, P95 < 200ms, 0% erreurs 5xx.
4. **Déployer status page stub** : page statique `/status` + API `/api/status` lisant alertes Prometheus, déployée sur domaine séparé. Intégrer dans `alerting-runbook.md` §5 communication.
5. **Définir SLO/error budget formels** : ex. disponibilité 99.9% (43 min/mois), latence P95 < 200ms, taux erreur < 0.1% ; budget consommé = déclencheur revue. Stocker dans `monitoring/slo-config.yml` + dashboard Grafana dédié.
6. **Ajouter score /100 4×25 comme vue complémentaire** : dans `scripts/rsi-loop.ts:computeScores()`, ajouter dimension `productionReadiness: { security, reliability, performance, monitoring }` pondérée 25 chacune. Mapping depuis `phase-5-deployment-checklist.md` sections 1,4,3,10.
7. **Planifier pentest externe** : budget/allouer avant go-live, intégrer résultats dans `docs/rsi-pending-approvals.md` catégorie architecture. Cible : OWASP Top 10 + logique métier (BOLA, IDOR, mass assignment).
8. **Créer ADR pour D12-D25** : un fichier `docs/adr/NNN-decision.md` par décision majeure, lié depuis README. Template : contexte, décision, conséquences, alternatives, date, auteurs.
9. **Customer readiness docs** : publier release notes versionnées, knowledge base publique, guide migration client — aligné IMT Solutions « customer readiness ».
10. **Circuit breaker / fail-fast documenté** : pour chaque intégration optionnelle (Stripe, Brevo, DeepL, Registre), documenter le comportement exact de dégradation (quelle fonction se désactive, quel fallback, quelle alerte) — aligné Infinisynapse.
11. **Chaos engineering pre-go-live** : injecter pannes contrôlées (kill pod app, latency 500ms, DB failover, registre indisponible) sur staging — valider runbooks + alerting + dégradation D13. Documenter dans `docs/chaos-engineering-log.md`.
12. **Dependency drift alerting** : job cron `scripts/check-dep-drift.ts` (hebdo) → compare `package-lock.json` vs `npm outdated` + `npm audit` + OSS Index → alerte si versions unsafe/circulaires détectées. Intégrer en CI comme gate non-bloquant puis bloquant.
13. **Runbook ownership rollback 2h du matin** : désigner owner explicite dans `on-call.md` + tester scénario nocturne — aligné Infinisynapse.
14. **Post-mortem < 48h template enforcement** : gate dans `alerting-runbook.md` §6 — incident P1/P2 non clos sans post-mortem publié. Template `docs/postmortem-template.md` pré-rempli via script.
15. **Security scanning CI gate** : ajouter `npm run security:scan` (semgrep + eslint-plugin-security + Trivy image scan) en étape CI — non bloquant au début, puis gate. Résultats dans artefacts CI.
16. **Launch readiness score tracking** : score /100 4×25 calculé à chaque RSI VERIFY + tendance sur 30j — seuil go-live ≥ 80/100. Historique dans `docs/rsi-production-readiness-trend.json`.