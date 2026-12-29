# Phase 3 — Build & Configuration

## Objectif
Développer les modules fonctionnels, les intégrations tierces et les rapports de MidasERP.

## Livrables attendus
- Modules : billetterie/scan, adhésions/cotisations/Stripe, contacts/consentements RGPD, GED/signature, store/modules, panier, communauté, vitrine, questionnaire ;
- Intégrations : Stripe (paiements, webhooks idempotents), Brevo (envoi, quota), DeepL (traduction cron), VAPID (web-push), UniversalSign (signature), WhatsApp, Extism/WASM, registre central ;
- Rapports et KPI (rôle pilotage lecture seule) ;
- API publique (jetons Bearer, Ed25519, OpenAPI).

## Garde-fous
- QA séquentielle avant chaque commit (lint → test → tsc → build) ;
- Commits atomiques sur branche de phase ;
- Pas de refonte large non nécessaire.

## Sortie de phase
Merge vers `main` + archivage de la branche `phase-3-build-config`.

---
Statut : À faire