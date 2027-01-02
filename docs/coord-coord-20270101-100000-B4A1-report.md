# Rapport COORD-B4 — coord-20270101-100000-B4A1

**ID** : coord-20270101-100000-B4A1
**Horodatage début** : 2027-01-01T06:08:56.184Z
**Statut** : actif
**Mission** : B4-DELIV-01 — Livraison & Préparation RSI (périmètre DOCS uniquement)

## Confirmation des interdictions (bootstrap)

- ✅ Aucune question utilisateur (pas d'outil `question`)
- ✅ Interlocuteur unique : COORD1
- ✅ Modèle sous-agents : `nvidia/nvidia/nemotron-3-ultra-550b-a55b` (Ollama qwen = fallback UNIQUEMENT)
- ✅ RAM gate : 4,710,636 KB > 2,500,000 KB → 10 slots max
- ✅ 1 fichier = 1 agent max
- ✅ Windows : `npm.cmd` / `npx.cmd` uniquement
- ✅ QA avant commit code : `npm.cmd run lint` → `npm.cmd test` → `npx.cmd tsc --noEmit` → `npm.cmd run build`
- ✅ Git séquentiel, jamais sur `main`, jamais force push
- ✅ Aucun code métier sans GO COORD1
- ✅ Respect locks actifs : 1 lock = 1 périmètre

## Modèle de session + chaîne sous-agents (B4-AUDIT-MODELE)

**Modèle session COORD-B4** : `nvidia/nvidia/nemotron-3-ultra-550b-a55b`

**Chaîne sous-agents (exemption temporaire opérateur 2027-01-01, directive n°5)** :
1. `opencode-go/iceman-contributor-free` (premier choix — défaut structurel `.opencode/agents/*`)
2. `opencode-go/beam-contributor` (si iceman indisponible/erreur)
3. **Modèle session COORD-B4** — fallback FINAL : `nvidia/nvidia/nemotron-3-ultra-550b-a55b`

**Règles échec** : 1 retry MAX par modèle puis ENCHAÎNE sur TOUS types d'échec ; pas de cap wall-clock dur ; logger chaque fallback `[ETAT id=B4-FALLBACK] X → Y (raison)`.

## Mission B4-DELIV-01 — Périmètre DOCS uniquement

**Phase 1 (prioritaire)** :
1. Recherche R19 → `docs/rsi-recherches/09-preparation-rsi-couches.md` : synthèse en ligne sur immuabilité ledger, conformité NF525, idempotence API, zero-trust/SECURITY headers, SEPA pain.001/pain.008 + Chorus Pro
2. Draft `docs/rapport-livraison-v1.0.0.md` : squelette complet rapport livraison (architecture, périmètre livré, QA/tests, sécurité, known limits, checklist opérateur, RSI par couches)
3. Préparation R20 : mise à jour `docs/rsi-checklist-couches.md` avec plan exécution concret couches (fichier → fonctionnalité → module → global)

**Phase 2 (si Phase 1 terminée, backlog QCM#2 terrain LIBRE)** :
4. Pagination API — routes API SAUF périmètre B1 (interdits listés) : pagination standard (page/limit, bornes, total) aux listes les plus utilisées

## Prochaine action

Tracer `[ETAT id=B4-AUDIT-MODELE]` au bus, puis démarrer Phase 1.1 (recherche R19).

## Questions pour COORD1

*Aucune pour l'instant — démarrage standard.*