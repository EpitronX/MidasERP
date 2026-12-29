# File de tâches coordinateurs (source unique)

Maintenue par COORD1. Les enfants prennent la première tâche `A_FAIRE` non lockée, posent un lock, puis mettent à jour statut.

## Règles
- Statuts: `A_FAIRE`, `EN_COURS`, `BLOQUE`, `FAIT`, `ANNULE`.
- Avant `EN_COURS`: créer `docs/phase1-lock-<slug>.md` (owner=<id coord>, début, périmètre fichiers, statut).
- 1 tâche = périmètre fichiers explicite. Pas de chevauchement avec locks actifs.
- Pas de code métier sans GO COORD1. Audits lecture seule autorisés.

## Tâches

| ID | Priorité | Statut | Owner | Périmètre (fichiers) | Action attendue | Preuve attendue |
|---|---|---|---|---|---|---|
| T-001 | P1 | FAIT | coord-01/COORD1 | `src/app/api/auth/logout/route.ts` | Audit lecture seule sécurité (CSRF/session invalidation) | audit logout: POST seul, pas de check auth/CSRF, suppression cookie session uniquement, pas d'invalidation serveur visible (rapport session) |
| T-002 | P1 | FAIT | coord-01/COORD1 | `src/lib/jeton-api-publique.ts` | Audit lecture seule (Ed25519, claims, exp, révocation) | audit jeton-api-publique: Ed25519 verify-then-parse, pas de validation runtime payload, pas de révocation/jti, dureeMs non bornée |
| T-003 | P1 | FAIT | coord-20261229-055056-k4m2 | `src/app/api/cles-api/route.ts` (si existe) | Audit lecture seule RBAC/validation/sécurité | Rapport coord + constat (`docs/phase1-coord-20261229-055056-k4m2-report.md`) |
| T-004 | P1 | BLOQUE | coord3 | `src/app/api/contacts/route.ts`, `src/app/api/contacts/[id]/route.ts`, `src/app/api/contacts/export/route.ts`, `src/app/api/contacts/import/route.ts`, `src/app/api/documents/[id]/route.ts` | Zone RGPD/GED COORD3 batch2/batch3 | lock coord3 actif |
| T-005 | P1 | BLOQUE | lot30 | `src/app/api/webhooks/abonnements/route.ts`, `src/app/api/webhooks/abonnements/[id]/route.ts`, `src/app/api/webhooks/universign/route.ts`, prospection/support/vitrine/recherche lot30 | Lot30 (stale, éviter sans libération) | lock lot30 |
| T-006 | P2 | FAIT | coord-20261229-120800-b4e1 | `docs/phase1-etat-courant.md` | Consolider nouveaux constats d'audits auth/jeton | commit doc atomique (rapport consigne T-006) |
| T-007 | P1 | EN_COURS | coord-20261229-120800-b4e1 | `src/lib/auth.ts` | Consolider risque rôle figé/révocation (audit fait, décision GO requise avant code) | audit auth.ts consigné | docs/phase1-coord-20261229-055056-k4m2-report.md |
| T-008 | P1 | FAIT | coord-20261229-064153-0Uw3 | `src/app/api/auth/login/route.ts` | Évaluer garde try/catch JSON + confiance x-forwarded-for (audit fait) | Audit login consigné : `docs/phase1-coord-coord-20261229-064153-0Uw3-report.md` ; clôturée par coord-20261229-120800-abcd (constats consignés, lock libéré) |
| T-009 | P1 | EN_COURS | agent COORD1 (GO suite clôture T-008) | `src/app/api/auth/login/route.ts` | fix (try/catch JSON, IP fiable, validations zod) | lock: docs/phase1-lock-t009-fix-auth-login.md |
| T-010 | P1 | EN_COURS | coord-20261229-143000-xyz1 | `src/app/api/store/panier/commander/route.ts` | audit P1 lecture seule | lock: - |

## Notes
- COORD1 met à jour la file. Les enfants ne prennent que des tâches non lockées.
