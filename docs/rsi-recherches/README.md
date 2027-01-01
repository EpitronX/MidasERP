# Index des axes de recherche RSI — MidasERP

**Créé le** : 2027-01-01 (QCM #3 — directive opérateur)  
**Règle** : Toute passe RSI doit être étayée par recherche en ligne (R19) — chaque entrée cite ses sources. Les synthèses vivent dans ce dossier, une par axe.

---

## Axes de recherche obligatoires (8 + extensions)

| # | Axe | Description | Fichier synthèse (à créer) | Statut |
|---|-----|-------------|----------------------------|--------|
| 1 | **Méthodologies RSI / auto-amélioration** | Boucles OODA, PDCA, recursive self-improvement, benchmarking itératif, métriques de convergence, seuils de validation | `01-rsi-methodologies.md` | 🔴 À faire |
| 2 | **Production-readiness SaaS** | SLO/SLI, error budgets, canary/blue-green deployments, feature flags, observabilité (RED/USE), runbooks incident, post-mortems blameless | `02-saas-production-readiness.md` | 🔴 À faire |
| 3 | **Next.js 16 / Docker / CI-CD** | App Router, Server Components, `output: standalone`, multi-stage Docker, GitHub Actions matrix, caching, artefacts, environnements preview/staging/prod | `03-nextjs-docker-cicd.md` | 🔴 À faire |
| 4 | **Sécurité multi-tenant** | Isolation par infrastructure (pas de `client_id` applicatif), RBAC deny-by-default (MATRICE), token scoping Ed25519, rate-limiting distribué, audit trails, secrets management (central-only vs client) | `04-multitenant-security.md` | 🔴 À faire |
| 5 | **Billing / licence SaaS** | Quotas par palier (Essentiel/Pro/Entreprise), idempotence webhooks Stripe (`event.id`), prorata abonnements, revival, meterings, facturation usage-based, dunning, compliance TVA | `05-billing-licence-saas.md` | 🔴 À faire |
| 6 | **Estimation projet** | S/M/L (≤2h / 2-8h / ≥8h), heures prévues/réelles, ETA cumulées, planning poker, Monte Carlo, référence vélocité équipe, buffer risque, découpage vague | `06-project-estimation.md` | 🔴 À faire |
| 7 | **Daemons Node / CI-CD robustesse** | Compatibilité Node versions (22 vs 26), setTimeout récursif + unref(), UTF-8 explicite, snapshot atomique RSI, automation native vs terminaux manuels | `07-daemons-node-cicd.md` | 🔴 À faire |
| 8 | **Communication multi-agents** | Orchestration supervisor/worker (TypingMind, arXiv 2611.28173, Fastio, Deloitte), Blackboard/bus partagé (Adaptive Recall, Labarna, Paul Serban), Boucle fermée/check-back (Fastio, IETF AACP, Manhattan A2A), Performatives/ACK terminal/anti-replay (Zylos, FIPA ACL), Fidélité ordres/anti-amplification (Force Equals) | `08-communication-mult-agents.md` | ✅ **FAIT** (2027-01-01) |
| 9 | **Immuabilité ledger / Double-entry / NF525** | Append-only, double-entry semantics, hash chaining, réconciliation déterministe, NF525 ISCA (Inaltérabilité, Sécurisation, Conservation, Archivage), certification, double NF525+NF203 | `09-preparation-rsi-couches.md` | ✅ **FAIT** (2027-01-01, COORD-B4) |
| 10 | **Idempotence API / Zero-trust headers / SEPA** | Idempotency-Key (IETF draft, Stripe patterns), fingerprint, CSP nonce-based, HSTS progressif, COOP/COEP, SEPA pain.001/008 ISO 20022 v2019, Chorus Pro | `09-preparation-rsi-couches.md` (inclus) | ✅ **FAIT** (2027-01-01, COORD-B4) |

---

## Convention de nommage des synthèses

- Format : `XX-axe-kebab-case.md` (ex. `01-rsi-methodologies.md`)
- Structure type :
  1. **Résumé exécutif** (3-5 lignes)
  2. **Sources citées** (URL, titre, date, extraits pertinents)
  3. **Application MidasERP** (ce qui change / s'applique)
  4. **Références croisées** (autres axes, fichiers bootstraps impactés)
  5. **Date de recherche** + **Auteur** (COORD1 / COORDN / sous-agent)

---

## Traçabilité RSI

Chaque passe RSI (standard ou `--deep`) doit référencer les synthèses utilisées dans sa section **ANALYZE** :

```json
{
  "phase": "ANALYZE",
  "data": {
    "patterns": [...],
    "research_refs": [
      { "axe": 1, "file": "01-rsi-methodologies.md", "section": "Boucles OODA", "applied_to": "Pattern daemon_node26_incompatibility" },
      { "axe": 3, "file": "03-nextjs-docker-cicd.md", "section": "Multi-stage builds", "applied_to": "Pattern migration_chain_broken" }
    ]
  }
}
```

---

## Historique des recherches effectuées

| Date | Axe | Synthèse | Passe RSI associée |
|------|-----|----------|---------------------|
| 2027-01-01 | 8 | `08-communication-mult-agents.md` | RSI bootstraps (COORD1, directive opérateur n°5) |
| 2027-01-01 | 9, 10 | `09-preparation-rsi-couches.md` | RSI couches préparation (COORD-B4, mission B4-DELIV-01 Phase 1.1) |

*Ce tableau sera complété au fil des passes RSI.*