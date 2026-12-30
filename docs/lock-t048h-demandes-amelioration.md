# Lock — T-048h demandes-amelioration (implémentation + QA)

- tâche : **T-048h** (P1) — scope + plafond sur la route
  `src/app/api/public/demandes-amelioration/route.ts` (P1-C16)
- owner : **COORD1-vague3**
- statut : **libéré**
- horodatage : 2026-12-30T20:20:00+01:00
- note de clôture : T-048h livré, commit `b2f4f45`, 8/8 tests,
  QA lint/tsc/build OK, clôturé COORD1
- fichiers cibles :
  - `src/app/api/public/demandes-amelioration/route.test.ts` (**nouveau**,
    test colocalisé : critère QA « test dépassement plafond = refus »)
  - le fichier de lock ci-present
- contexte (aucune modification sans ces constats) :
  - audit lecture seule livré : `docs/coord-t048h-audit-report.md`
    (0 P1 / 1 P2 / 5 P3 / 4 INFO ; recouvrement T-048e = OUI) — son lock
    `docs/lock-t048h-audit-d37d292e.md` est **libéré** (audit livré
    2026-12-30T19:16:20Z), périmètre disponible.
  - **plafond déjà livré par T-048e** (commit `5ba1d86` : `verifierDebit`
    429 en 1re instruction, `lireCorpsJson` 64 Ko, 431 jeton > 4096) —
    ne pas recâbler le limiteur sur cette route.
  - **scope = décision produit D5** (« tout jeton valide quel que soit son
    scope », documentée en 3 endroits) — arbitrage ouvert, non tranché ici.
- exclusions formelles :
  - `src/lib/limiteur.ts` (**LOCK T-024**) — AUCUNE modification
  - `src/lib/limiteur-api-publique.ts` (+ test) — livré T-048e, non modifié
  - `src/lib/autorisation.ts` — non modifié (MATRICE
    `demandesAmelioration` déjà présente : `lecture` editeur,
    `ecriture` tous rôles)
  - `src/app/api/public/v1/demandes-amelioration/route.ts` — jumeau v1,
    hors périmètre de cette tâche (signalé en rapport)
