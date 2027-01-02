# Phase 6 — Go-Live & Déploiement

## Objectif

Mettre MidasERP en production sur le registre central (VPS, Traefik) et les conteneurs clients dédiés, avec CI/CD, monitoring et rollback.

## Livrables attendus

- Docker multi-target (deps, builder, migrator, cron, runner standalone) ;
- Volumes : uploads_data → public/uploads, wasm_modules_data → /app/wasm-modules (jamais servi en statique) ;
- En-têtes de sécurité (X-Frame-Options: DENY sauf /widget, caméra uniquement sur /billets/scan) ;
- CI/CD GitHub Actions : lint, test, build, audit, Docker build/push sur main ;
- Variables d'environnement : NEXT_PUBLIC_* (build time), serveur-only (runtime) ;
- Secrets central-only : BREVO_QUOTA_CLE_INTERNE, API_PUBLIQUE_CLE_PRIVEE, STRIPE_WEBHOOK_SECRET ;
- Health checks, logs, rotation, monitoring ;
- Plan de bascule (cutover) répété à blanc ;
- Plan de retour arrière documenté.

## Garde-fous

- Aucun secret dans le code ni dans les images Docker ;
- `NEXT_PUBLIC_*` jamais pour des secrets ;
- Dégradation silencieuse des intégrations optionnelles absentes ;
- Rollback possible par tag d'image précédent.

## Sortie de phase

ERP en production sur `main` + archivage de la branche `phase-6-deploiement-production`.

---

Statut : À faire
