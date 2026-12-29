# Phase 2 — Conception & Design

## Objectif
Définir les processus métier TO-BE, les rôles et permissions, les intégrations tierces et l'architecture technique de MidasERP.

## Livrables attendus
- Spécifications fonctionnelles par module (billetterie, adhésions, CRM, GED, store, communauté, etc.) ;
- Matrice RBAC complète (rôle × table × droit) ;
- Spécifications des intégrations (Stripe, Brevo, DeepL, VAPID, UniversalSign, WhatsApp, Extism/WASM, registre) ;
- Architecture des conteneurs clients dédiés et du registre central ;
- Schémas de base de données et migrations Drizzle ;
- Documentation des API publiques (OpenAPI depuis zod v4).

## Garde-fous
- Pas de migration destructive / suppression de données ;
- Pas de secrets en code ;
- Dégradation silencieuse des intégrations optionnelles si variables manquantes ;
- Matrice deny-by-default : toute nouvelle table ajoutée explicitement.

## Sortie de phase
Merge vers `main` + archivage de la branche `phase-2-conception-design`.

---
Statut : À faire