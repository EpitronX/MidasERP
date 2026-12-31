# Lock T-007bis — câblage `revoquerSession` dans les routes de déconnexion

- id: T-007bis-subagent
- tache: T-007bis (P2-1 suite) — GO COORD1 : appeler `revoquerSession(jeton)` avant le vidage de session
- fichiers cibles: `src/app/api/auth/logout/route.ts`, `src/app/api/communaute/auth/deconnexion/route.ts`
- horodatage: 2026-12-30T18:20:00Z
- statut: libéré
- provenance: GO déclaré par COORD1 (décisions Q1) — aucun lock concurrent trouvé sur ces 2 routes (grep `logout|deconnexion` + `api/auth|communaute/auth` sur `docs/lock-*.md`)
- etat: livré — commit `4e0584f`, QA ciblée verte (vitest `src/lib/auth.test.ts` 22/22, eslint 0 erreur sur les 2 routes, `tsc --noEmit` 0)
- statut: libéré
- normalisation COORD1 2026-12-31T03:17:39Z — « livré » ≡ « libéré » (close + lock levé), ligne d'origine conservée
- cloture: T-007bis livré, commit 4e0584f, QA ciblée verte (22/22, eslint 0, tsc 0), clôturé COORD1

Personne d'autre ne doit éditer ces 2 routes tant que ce lock est `locké`.
