# Lock — Audit lecture seule `src/app/api/whatsapp-groupes/**` (ff3b)

- id / owner : `coord-20261230-160427-ff3b`
- statut : `libéré`
- horodatage : 2026-12-31T04:17:45+01:00 (création) — **libéré le 2026-12-31T04:33:00+01:00**
- note de libération : "audit livré 0 P1/1 P2/4 P3/5 Info" — livrable `docs/coord-audit-ff3b-api-whatsapp.md`, constats consignés en section dédiée + Q32 dans le rapport ff3b.
- branche : `phase-2-conception-design`
- Périmètre : `src/app/api/whatsapp-groupes/**` — **lecture seule** (audit API, aucune modification de code)
  - contexte lecture seule : `src/lib/autorisation.ts`, `src/lib/rbac-middleware.ts`, `src/proxy.ts`,
    `src/app/whatsapp-groupes/nouveau/page.tsx`
- Motif : "vérification P1 après annulation T-089" — la page `nouveau` est `"use client"` (T-089
  annulé, requalification 2026-031) : sa protection repose sur la route API.
- Seul livrable writable : `docs/coord-audit-ff3b-api-whatsapp.md`

## Étape 0 — contrôle préalable (fait à la création)

Grep `whatsapp` dans `docs/lock-*.md` → 3 fichiers, tous inactifs :

- `lock-t084v1-whatsapp` : `libéré` (commit `0827e1f`)
- `lock-t083g-secrets-garde` : `libéré` (commit `17e1b38`) — exclut explicitement `src/app/api/**`
- `lock-t089-gardes-nouveau` : `annulé` par COORD1 (requalification 2026-031)

Aucun lock `locké`/`locke` ne couvre `src/app/api/whatsapp-groupes/**`.

Personne d'autre ne doit éditer ce périmètre (lecture) ni le livrable tant que ce lock est `locké`.
