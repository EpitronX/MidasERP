# Index de la documentation active — MidasERP

> Généré le 2027-01-01 lors de l'assainissement `docs/` (405 fichiers archivés vers `docs/archive/`).
> **État final** : 47 fichiers à la racine `docs/` + 35 dans sous-répertoires (adr/, formation/, runbooks/, rapports-metier/, rsi-recherches/) = **~82 fichiers actifs**.
> Voir `docs/archive/README.md` pour la politique et le détail des archives.

---

## 🟦 Produit (client-facing)

| Fichier | But | Statut |
|---------|-----|--------|
| `docs/guide-administration.md` | Guide administrateur complet (configuration, utilisateurs, modules) | ✅ actif |
| `docs/guide-livraison-demo.md` | Procédure de livraison environnement démo | ✅ actif |
| `docs/formation/` | **13 guides/tutoriels** par rôle (admin, gestionnaire, MC, artiste, pilotage, éditeur) + tutoriels métier (adhesion, billetterie, événements, paiement artiste, questionnaires, vitrine) | ✅ actif (neufs) |
| `docs/api-publique.md` | Documentation API publique (Bearer Ed25519, scopes, OpenAPI) | ✅ actif |
| `docs/assistance-distance.md` | Modèle assistance à distance (support client) | ✅ actif |

## 🛠️ Ops & exploitation

| Fichier | But | Statut |
|---------|-----|--------|
| `docs/runbook-deploiement-prod.md` | Runbook déploiement production (registre + conteneurs clients) | ✅ actif |
| `docs/upgrade-process.md` | Processus mise à jour (migrations additives, rollback par tag) | ✅ actif |
| `docs/deploiement-coolify-dokploy.md` | Déploiement sur Coolify/Dokploy (VPS registre) | ✅ actif |
| `docs/docker-targets.md` | Cibles Docker multi-stage (deps, builder, migrator, cron, runner) | ✅ actif |
| `docs/env-matrix.md` | Matrice variables d'environnement (central vs client, obligatoires vs optionnelles) | ✅ actif |
| `docs/lacunes-secrets.md` | Lacunes connues secrets (non tous dans compose) | ⚠️ à rafraîchir (certains secrets désormais dans compose) |
| `docs/runbooks/` | **4 runbooks** : backup-restore, rollback, scaling, secret-rotation | ✅ actif |
| `docs/alerting-runbook.md` | Runbook alerting (Sentry, OpenReplay, seuils) | ✅ actif |
| `docs/on-call.md` | Procédure astreinte (escalade, contacts, SLA) | ✅ actif |
| `docs/checklist-qa.md` | Checklist QA (lint → test → typecheck → build) | ✅ actif |
| `docs/ci-alignement.md` | ~~Alignement CI~~ → **ARCHIVÉ** (voir `docs/archive/coordination/`) | 📦 archivé |

## 📐 Référence & architecture

| Fichier | But | Statut |
|---------|-----|--------|
| `docs/adr/` | **8 ADR** (0001×2, 0002, 0003, 0004, 0006, 0007 + README) — décisions persistantes | ✅ actif |
| `docs/architecture-registre-client.md` | Architecture deux déploiements (registre central + conteneurs clients isolés) | ✅ actif |
| `docs/rbac-matrice.md` | Matrice RBAC deny-by-default (rôle × table × droit) | ✅ actif |
| `docs/protections-api.md` | Protections API (autorisation, validation zod, rate limit, idempotence) | ✅ actif |
| `docs/securite-cle-interne.md` | Sécurité clé interne Brevo/registre | ✅ actif |
| `docs/webhooks-idempotence.md` | Idempotence webhooks (Stripe, Brevo, registre) | ✅ actif |
| `docs/tests-strategy.md` | Stratégie tests (unitaires Vitest purs, pas d'intégration DB) | ✅ actif |
| `docs/observabilite.md` | Observabilité (logs, métriques, tracing, Sentry, OpenReplay) | ✅ actif |
| `docs/business-go-matrix.md` | Matrice objectifs métier ↔ indicateurs techniques | ✅ actif |
| `docs/qualite-couverture.md` | Couverture qualité (tests, lint, typecheck, seuils) | ✅ actif |
| `docs/mapping-segments.md` | Mapping segments clients (tiers, tarifs, modules) | ✅ actif |
| `docs/migrations-journal.md` | Journal migrations Drizzle (idx 0000→0034, 0033 orphelin supprimé) | ✅ actif |
| `docs/postmortem-template.md` | Modèle post-mortem incident | ✅ actif |
| `docs/routes-zod-manquantes.md` | Inventaire routes sans schéma Zod (suivi) | ⚠️ à rafraîchir (majorité corrigées) |

## 🔗 Bus de coordination (vivants — **interdits d'archivage**)

| Fichier | Rôle |
|---------|------|
| `docs/coord-tasks.md` | File des tâches (source de vérité coordination) |
| `docs/phase1-coord-log.md` | Log des événements coordination (courant) |
| `docs/phase1-coord-registry.md` | Registre des coordinateurs |
| `docs/master-directives.md` | Directives opérateur (règles absolues, RSI, etc.) |
| `docs/handoff-coordinateurs.md` | Handoff entre coordinateurs |
| `docs/coord-prompts-sous-agents.md` | Prompts spécialisés par type sous-agent (liste fermée 10 fichiers bus) |
| `docs/coord-bootstrap.md` | Bootstrap coordinateur (contrat vivant) |
| `docs/coord-protocol.md` | Protocole canonique coordination |
| `docs/coord-status.md` | Observabilité coordination (état temps réel) |
| `docs/conflits.md` | Registre conflits (décisions, arbitrages) |
| `docs/estimation-methodologie.md` | Méthodologie estimation (agent dimension temporelle en cours) |
| `docs/coord-audit-donnees-demo.md` | Audit données démo (référencé par vérif backdoor — **conservé**) |

## 📊 RSI & qualité (vivants — **interdits d'archivage**)

| Fichier | But |
|---------|-----|
| `docs/rsi-history.md` | JSONL append-only historique RSI (OBSERVE/ANALYZE/FIX/VERIFY) |
| `docs/rsi-rules.md` | Règles RSI auto-appliquées (catégories: regle, script, config) |
| `docs/rsi-pending-approvals.md` | Approbations humaines en attente (6 items architecture) |
| `docs/rsi-recherches/` | **7 recherches** + README (méthodologies RSI, production-readiness SaaS, Next.js/Docker/CI-CD, sécurité multi-tenant, billing/licence, estimation, critères étendus) |

## 📈 Livrables phases actives

| Fichier | Phase | Statut |
|---------|-------|--------|
| `docs/phase-5-deployment-checklist.md` | 5 — Checklist déploiement | ✅ actif |
| `docs/phase-5-formation-go-live.md` | 5 — Formation go-live | ✅ actif |
| `docs/phase-5-go-live-plan.md` | 5 — Plan go-live | ✅ actif |
| `docs/phase-6-deploiement-production.md` | 6 — Go-Live & Déploiement | ⚠️ à rafraîchir (statut « À faire » mais phase en cours) |
| `docs/phase-7-hypercare-veille-mise-a-jour.md` | 7 — Post Go-Live / Veille | ⚠️ à rafraîchir (statut « À faire », phase future) |
| `docs/phase2-backlog-ui.md` | 2 — Backlog UI (résiduel) | ⚠️ à rafraîchir (majorité implémentée) |

## 📋 Rapports métier (récents)

| Fichier | But |
|---------|-----|
| `docs/rapports-metier/RAPPORT_CARTOGRAPHIE_METIER.md` | Cartographie métier complète |
| `docs/rapports-metier/RAPPORT_CYCLE_ABONNEMENTS.md` | Cycle abonnements (création, renouvellement, résiliation) |

## 🗄️ Archive

→ Voir [`docs/archive/README.md`](archive/README.md) pour la politique, les catégories (coordination/, audits/, specs/, phases/, heartbeats/, rsi/, root-orphans/) et la procédure de déarchivage.

---

## Fichiers orphelins à la racine (constat — **non déplacés**, 19 fichiers)

| Fichier | Note |
|---------|------|
| `AGENTS.md` | Référence agents (protégé) |
| `README.md` | Référence produit (protégé) |
| `CLAUDE.md` | Instructions Claude (non géré par cette opération) |
| `questions-suivi.md` | Questions suivi (orphelin) |
| `rapport-final-compiled.md` | Rapport final (doublon probable) |
| `rapport-final-compil�.md` | Rapport final encodage corrompu (détritus avéré) |
| `rapport-final-compilateur.md` | Variante rapport final (doublon) |
| `rapport-final-compilation.md` | Variante rapport final (doublon) |
| `rapport-final-compile.md` | Variante rapport final (doublon) |
| `rapport-final-consolide.md` | Variante rapport final (doublon) |
| `rapport-final-coordination-compile.md` | Variante rapport final (doublon) |
| `rapport-final-coordination-phase1.md` | Variante rapport final (doublon) |
| `rapport-final.md` | Variante rapport final (doublon) |
| `rapport-index.md` | Index rapports (doublon) |
| `rapport-analyse-route-modules.md` | Audit routes (archivé dans docs/archive/) |
| `rapport-coordination-final.md` | Coordination (archivé dans docs/archive/) |
| `rapport-etat-final-coordination.md` | Coordination (archivé dans docs/archive/) |
| `rapport-etat-projet.md` | État projet (archivé dans docs/archive/) |
| `coord-coord-2026-12-29-060-22-2371-report.md` | Coordination (archivé dans docs/archive/root-orphans/) |
| `heartbeat-coord-2026-12-29-060-22-2371.md` | Heartbeat (archivé dans docs/archive/root-orphans/) |

---

## Anomalies constatées

1. **Doublons ADR** : `docs/adr/0001-architecture-monolithe-modulaire.md` ET `docs/adr/0001-monolithe-modulaire.md` — même numéro, contenu à comparer.
2. **Péremption factuelle** : `docs/lacunes-secrets.md` mentionne des secrets absents de compose ; certains ont été ajoutés depuis (cf. `docker-compose.prod.yml` récent).
3. **Routes Zod** : `docs/routes-zod-manquantes.md` liste des routes sans schéma ; la majorité ont été corrigées lors des vagues d'audit (vérifier résidus).
4. **Phase 6/7** : Statut « À faire » mais phase-6 est la phase courante — mettre à jour le statut.
5. **Fichier corrompu racine** : `rapport-final-compil�.md` (encodage) → détritus avéré, candidat suppression.
6. **Rapports finals multiples racine** : 16+ variantes (`rapport-final*.md`, `rapport-*`, `coord-*`, `heartbeat-*`) → doublons fonctionnels, candidats archivage/suppression.
7. **coord-prompts-sous-agents.md** : Était archivé par erreur (listé comme bus vivant), **restauré** dans `docs/`.

## Références corrigées (cible archivée → conservée)

Aucune correction nécessaire : la politique « dans le doute → archiver » + vérification références croisées a permis de conserver en place tous les fichiers référencés par les docs actifs.