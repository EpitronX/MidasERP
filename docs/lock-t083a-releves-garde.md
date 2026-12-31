# Lock — T-083A garde de rôle RSC `src/app/releves-bancaires/page.tsx` (vague 6A)

- statut : `libéré` (T-083A livré — commit `845e8aa`)
- owner : `COORD1-vague6`
- tâche : T-083A (GO COORD1) — famille **releves-bancaires**
- fichier cible UNIQUE : `src/app/releves-bancaires/page.tsx`
- périmètre : ajout d'une garde de rôle RSC en tête du handler (`cookies()` →
  `verifierJetonSession` → `estAutorise(session.role, "relevesBancaires", "lecture")`
  → `redirect("/")`), AVANT toute requête DB. Lecture seule, aucune écriture.
- interdits rappelés : `src/lib/validation.ts` (lock T-063), routes API,
  `*-form.tsx`, `limiteur.ts`, `erreurs.ts`, `drizzle/`, pages publiques,
  aucun sous-agent, jamais l'outil `question`, branche
  `phase-2-conception-design` (jamais `main`).
- anti-conflit (étape 0) : glob `docs/lock-*.md` grep `releves` →
  `lock-audit-hdz4-releves-bancaires` = **libéré** (cible
  `src/app/api/releves-bancaires/**`), `lock-c4-releve-import-rapport` =
  **libéré** (cible route d'import), `lock-e3-releve-csv` = **libéré**,
  `lock-audit-hdz4-dons` = **libéré** (mention `ligne-rapprochement.tsx` en
  contexte lecture seule, fichier non modifié ici) → aucun lock actif ne
  couvre `src/app/releves-bancaires/page.tsx` ;
  `git status --porcelain -- src/app/releves-bancaires/` = **vide** ;
  mtime `page.tsx` = 2026-12-27T23:42:12 (pas de WIP chaud).
