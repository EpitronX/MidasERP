# Lock T-083F — garde de rôle RSC adherents + consentements

- id: t083f-adherents-consentements-garde
- tache/slug: T-083F vague 6A — garde de role RSC (PII/RGPD) sur les pages adherents et consentements
- owner: COORD1-vague6
- statut: libéré
- horodatage: 2026-12-31 (création avant toute écriture)
- libération: 2026-12-31 — 6 gardes RSC livrées (QA lint/test/tsc/build verte).
  - Commit de traçabilité : `8c50c9c` `fix(rgpd): T-083F garde de role RSC adherents+consentements (GO COORD1)`.
  - NOTE : le diff des 6 fichiers a été balayé dans `774c345` (commit concurrent
    `docs(lock): T-083D`) — l'agent T-083D a commité l'intégralité de l'index au
    moment où mes 6 cibles y étaient stagées. Sans réécriture d'histoire (branche
    partagée), `8c50c9c` (commit vide) marque la livraison et référence le
    commit porteur. `git status` des 6 cibles : propre.
- fichiers cibles (6):
  - src/app/adherents/page.tsx
  - src/app/adherents/[id]/page.tsx
  - src/app/adherents/nouveau/page.tsx
  - src/app/consentements/page.tsx
  - src/app/consentements/[id]/page.tsx
  - src/app/consentements/nouveau/page.tsx
- etape 0 (constat): grep docs/lock-_.md `adherent|consentement` → locks adherents (4b17 liste/id/nouveau) tous `libéré` ; aucun lock sur src/app/consentements/_ ; `git status --porcelain` des 6 cibles vide ; mtimes 2026-12-27 → aucun verrou concurrent.
- interdits: src/lib/validation.ts (lock T-063), routes API, *-form.tsx, adherent-form.tsx, limiteur.ts, erreurs.ts, drizzle/
