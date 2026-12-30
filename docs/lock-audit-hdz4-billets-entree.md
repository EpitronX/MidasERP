# Lock — audit P1 billets API (hdz4)

- id: coord-20261230-153132-hdz4
- owner: hdz4
- tâche: audit P1 lecture seule — routes API billets non lockées
- périmètre:
  - `src/app/api/billets/[id]/entree/route.ts`
  - `src/app/api/billets/[id]/annuler/route.ts`
  - `src/app/api/billets/[id]/route.ts`
- exclus: `src/app/api/billets/route.ts` (lock actif `lock-audit-3ouu-billets-route`), `src/app/billets/[id]/page.tsx` (lock actif `lock-audit-4b17-page-billets-id`, page ≠ routes API)
- horodatage: 2026-12-30T15:31:32
- note COORD1: horodatage heure locale signalé (2026-12-30T15:31:32, sans fuseau), valeur réelle inconnue, lock clos — historique intouchable, COORD1 2026-12-30T21:50:31Z
- note COORD1: champ horodatage sans fuseau (date-heure locale, suffixe Z/offset absent) — lock `libéré` → annotation seule (historique intouchable) : 2026-12-30T15:31:32 (heure locale) = 2026-12-30T14:31:32Z — COORD1 2026-12-30T21:20:26Z
- statut: libéré
- Libéré: 2026-12-30T20:37:33+01:00 — constats consolidés dans le rapport
- note: audit lecture seule, aucun éditable hors ce lock ; aucun commit/push
