# Verrou d'audit — src/app/api/materiel/[id]/route.ts

- **id / owner** : coord-20261230-015455-v0hf
- **cible** : `src/app/api/materiel/[id]/route.ts` (lecture seule — audit P1)
- **périmètre** : fichier cible seul ; contexte `src/lib` en lecture seule (`autorisation.ts`, `api.ts`, `ecriture-auditee.ts`, `validation.ts`, `rbac-middleware.ts`), `src/db/schema-metier.ts` (table `materiel`)
- **horodatage début (ISO)** : 2026-12-30T21:00:19+01:00 (2026-12-30T20:00:19Z)
- **statut** : libéré — libéré le 2026-12-30T21:08:00+01:00 (2026-12-30T20:08:00Z) — audit P1 livré (1 P1 / 2 P2 / 6 P3), section `## Audit P1 — src/app/api/materiel/[id]/route.ts` du rapport `docs/coord-20261230-015455-v0hf-report.md` ; lecture seule, aucune modification de code, aucun commit
- statut: libéré — libéré le 2026-12-30T21:08:00+01:00 (2026-12-30T20:08:00Z) — audit P1 livré (1 P1 / 2 P2 / 6 P3), section `## Audit P1 — src/app/api/materiel/[id]/route.ts` du rapport `docs/coord-20261230-015455-v0hf-report.md` ; lecture seule, aucune modification de code, aucun commit
- **mode** : AUDIT P1 LECTURE SEULE — 0 modification de fichier code, 0 commande npm, 0 commit
- **exclusions** : contacts, documents/[id], prospection, support, vitrine-informations, webhooks abonnements/universign

## Choix de cible (vérifié juste avant prise)

- 10 routes dans les familles `adherents`, `materiel`, `configuration-initiale`, `mouvements` (glob `src/app/api/<famille>/**/route.ts`).
- (a) Locks : re-scan `docs/lock-*.md` statut ≠ libéré — aucun lock actif ne couvre la cible ; locks lus explicitement `lock-audit-4b17-materiel-id-route.md` (`statut: libéré`, libération 2026-12-30 18:40), `lock-audit-3ouu-materiel-route.md` (libéré), `lock-audit-c411-materiel-route.md` (libéré).
- (b) `docs/coord-tasks.md` : aucune ligne `EN_COURS` sur `materiel` ; `docs/phase1-coord-log.md` : aucune ligne `EN_COURS` sur ces familles.
- (c) Zones interdites : non concernée (`materiel` hors contacts/documents/prospection/support/vitrine/webhooks).
- (d) Couverture antérieure : les 10 routes de ces familles ont déjà des constats dans un `docs/coord-*-report.md` — critère (d) donc **strictement inaccessible** ; retenue la **première route à couverture minimale** dans l'ordre des familles du périmètre (adherents ≥2 audits, materiel : `materiel/route.ts` = 2 audits → `materiel/[id]` = **1 seul audit dédié**, `coord-coord-20261230-160429-4b17-report.md:395-437`, 0 P1 / 2 P2 / 5 P3). Recalcul indépendant demandé, non copie.
