# Lock — T-046b audit (recon)

- id: recon-t046b
- tâche: T-046b — conditionner `demarrerSuiviAnonyme()` au consentement (pages publiques)
- périmètre (LECTURE SEULE): `src/lib/openreplay.ts`, `src/app/layout.tsx`, pages publiques (`/vitrine*`, `/login`, `/repondre/[id]`, `/widget`), `src/lib/texte-riche.ts`, grep `consentementSuivi` / `localStorage` / `cookie`
- horodatage: 2026-12-30T19:35:00Z (session courante, approximatif)
- statut: libéré — audit livré (2026-12-30T19:51:18Z / 20:51:18+01:00)
- mode: AUDIT P1 LECTURE SEULE — aucun code modifié
- rapport: docs/coord-t046b-audit-report.md (P1=0, P2=2, P3=3, INFO=6 ; chevauchement T-048g OUI)
- note: chevauchement T-048g (lock `docs/lock-t048g-openreplay.md`, owner m3d7, actif sur `src/lib/openreplay.ts`) — lecture du périmètre T-046b uniquement, signalement du chevauchement dans le rapport
