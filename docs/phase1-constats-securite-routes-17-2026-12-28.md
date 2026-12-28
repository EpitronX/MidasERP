# Constats sécurité routes (lot 17) — 2026-12-28

## Sensibles / à valider
- `api/modules-actifs/[slug]/executer` POST: session requise seulement (pas verifierDroit/RBAC), Zod partiel (`fonctionExportee` bornée, `entree` unknown), délègue à `executerModuleDistant`.
- `api/chatter/pieces-jointes/[id]/fichier` GET: session + fetch puis RBAC manuel `estAutorise(role, tableDroitPour(entiteType), "lecture")`; 404 avant 403 (énumération ID pour authentifié); lit fichier disque via chemin DB.
- `api/documents/[id]/fichier` GET: session + gate `gedActive` + 404 si retiré + RBAC custom (table-wide documents:lecture ou artiste scopé contrats/attestations). Pas verifierDroit standard.

## Conformes / cadrés
- `api/auth/logout` POST: supprime cookie session (pas d'auth requise, idempotent).
- `api/store/guideline` GET: public lecture seule.

Rien d'autre.