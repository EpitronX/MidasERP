# Lock — P1 contacts pages scoping RLS (COORD1)

- **id** : COORD1-vague5
- **statut** : `libéré`
- **créé (ISO)** : 2026-12-31T00:45:00Z
- **owner** : COORD1-vague5
- **périmètre exact** :
  - `src/app/contacts/page.tsx`
  - `src/app/contacts/[id]/page.tsx`
- **Type** : GO COORD1 arbitrage Q-C1 — alignement des pages sur l'API sœur : `clauseResponsable(session, contacts.responsableId)` sur le select de la liste (miroir `src/app/api/contacts/route.ts:26`) et `accesAutorise(session, contact.responsableId)` → `notFound()` sur la fiche (jamais 403).
- **Interdits** : pas de `contact-form.tsx`, pas de `chatter`, pas de `src/app/api/*`, pas de `materiel/[id]` (WIP d'autrui).
- **Libéré** : —
- statut: libéré
- format non parsable (gras - **statut** :), ajout de la forme standard - statut: libéré — COORD1 2026-12-31T02:50:36Z
