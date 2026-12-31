# Lock T-083E — garde de rôle RSC sur les pages `utilisateurs`

- id: COORD1-vague6
- tache: T-083E (vague 6A) — garde de rôle RSC admin-only + contrôle `uuid` sur les 2 pages PII admin
- fichiers cibles: src/app/utilisateurs/page.tsx, src/app/utilisateurs/[id]/page.tsx
- statut: libéré
- owner: COORD1-vague6
- horodatage: 2026-12-30T17:00:00Z
- etat: livré — commit `d6887ff` (QA lint → test 708/708 → tsc → build verts) ; lock libéré par le même agent COORD1-vague6
- statut: libéré
- normalisation COORD1 2026-12-31T03:17:39Z — « livré » ≡ « libéré » (close + lock levé), ligne d'origine conservée
- exclus: src/app/api/utilisateurs/route.ts (WIP d'un autre agent), src/app/api/utilisateurs/[id]/route.ts, *-form.tsx, src/app/utilisateurs/nouveau (client), src/lib/validation.ts (lock T-063), drizzle/

Personne d'autre ne doit éditer `src/app/utilisateurs/page.tsx` ni `src/app/utilisateurs/[id]/page.tsx` tant que ce lock est `locké` — **lock libéré après le commit `d6887ff`**.
