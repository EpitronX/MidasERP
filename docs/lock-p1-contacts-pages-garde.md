# Lock — P1 contacts pages garde (COORD1)

- **id** : COORD1-vague5
- **statut** : libéré
- Libéré: 2026-12-31T00:40:00+01:00 — commit `1ba119a` (3 fichiers), QA lint/tsc/build OK, 3 échecs test hors périmètre (WIP `api/materiel/[id]`, preuve `git show HEAD:`)
- **créé (ISO)** : 2026-12-31T00:00:00Z
- **owner** : COORD1-vague5
- **périmètre exact** :
  - `src/app/contacts/page.tsx`
  - `src/app/contacts/[id]/page.tsx`
- **Type** : correction P1/P3 GO COORD1 — garde de rôle RSC (patron pilotage) + validation uuid `params.id` → `notFound()`.
- **Interdits** : pas de scoping RLS (clauseResponsable/accesAutorise, arbitrage Q-C1), pas de contact-form.tsx/chatter/openreplay/src/lib/routes API.
- statut: libéré
- format non parsable (gras - **statut** :), ajout de la forme standard - statut: libéré — COORD1 2026-12-31T02:50:36Z
