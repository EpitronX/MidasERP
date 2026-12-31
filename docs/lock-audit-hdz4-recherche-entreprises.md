# Lock audit — recherche-entreprises (+ connecteurs-prospection)

- id : coord-20261230-153132-hdz4
- statut : libéré
- Libéré: 2026-12-30T20:17:15+01:00 — constats consolidés dans le rapport
- créé (ISO) : 2026-12-30T15:31:32Z
- agent : sous-agent audit P1 (lecture seule)

## Périmètre exact

- `src/app/api/recherche-entreprises/route.ts`
- `src/app/api/connecteurs-prospection/route.ts`
- `src/app/api/connecteurs-prospection/[canal]/route.ts`

Audit sécurité P1 (auth/droit, SSRF/clés/quota, validation, fuite d'informations, rate-limit), puis P2/P3. Lecture seule : aucune modification de code, aucun commit/push. Aucun rapport `docs/` : restitution dans la réponse.
