# Lock correction P1-B — materiel-form envoi de version

- slug: lock-p1b-materiel-form-version
- owner: COORD1-vague4
- statut: locké
- ouvert le: 2026-12-30 (heure locale)
- motif: correction GO COORD1 P1-B — `src/app/materiel/materiel-form.tsx` n'envoie jamais `version` dans le PATCH alors que `champVersion` est exigé → toute édition matériel échoue en 400.
- cible (écriture): `src/app/materiel/materiel-form.tsx` (et, seulement si strictement nécessaire, composant parent immédiat sous `src/app/materiel/**`)
- périmètre: fichier cible seul + lecture seule du reste du dépôt (route API, `src/lib/validation.ts`, page éditeur).
- contrôle préalable (étape 0): grep `docs/lock-*.md` → aucun lock actif ne couvre `materiel-form.tsx` (locks `materiel` existants ciblent `page.tsx`, `[id]/page.tsx`, `api/materiel/**/route.ts`, tous lecture seule ou autres fichiers) ; `git status --porcelain -- src/app/materiel/materiel-form.tsx` → vide (pas de WIP chaud) ; `git log --oneline -3` → dernier commit `b05d3bd`.
- interdits: toucher aux autres formulaires `champVersion` (adherent, budget, cotisation, echeance, paiement, financement, echange, billet, mouvement) — balayage transverse hors périmètre.
- statut: libéré — livré : commit `fix(materiel): P1-B` + QA lint/test/tsc/build OK
- libération: à la livraison (commit + QA) — voir rapport final COORD1-vague4
