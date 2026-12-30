# RSI — Ratifications vague 3 (COORD1 → sous-agent RSI) — 2026-12-30

> Décisions COORD1 appliquées à `docs/coord-tasks.md` et `docs/master-directives.md` (voir commit `docs(rsi): ratifications vague 3`). Aucun fichier `src/`, `drizzle/`, `scripts/` touché ; aucun lock créé ni supprimé.

## Décisions

- **Q1 RATIFIÉE** — renumérotation Vague B → T-055/T-056/057 actée ; note ajoutée dans `coord-tasks.md` (« IDs T-051→T-054 ancrés par locks ; collisions futures → signaler à COORD1, ne pas re-renumeroter »).
- **Q2 VÉRIFIÉE** — T-049/T-050 : preuves confirmées (`git show` : `faa72db` = 11/11 tests sur `commandes/[id]/route.test.ts` ; `49c5351` = 16/16 tests sur `universign.test.ts` ; les 2 commits poussés sur `origin/phase-2-conception-design` ; rapport 2783 § Vague 6) → lignes `FAIT` + note « rapport 2783 vérifié par COORD1 » ; locks `lock-t049`/`lock-t050` déjà `libéré` et alignés sur les hashs, non orphelins → non touchés.
- **Q3 NOUVELLE TÂCHE** — lint-staged : `T-058` déjà pris (lock + `54e0918`) → renumérotée **T-059** (section « Tâches ouvertes » de `coord-tasks.md`), `P1`/`A_FAIRE`, owner `libre`, lock à créer par le preneur ; correctif visiblement déjà livré (`54e0918` + `948d8df` T-058bis + claim 9swh stoppé) → vérification/closure plutôt que refaire.
- **Q5** — ligne ajoutée dans `master-directives.md` (section « Questions COORD1 → parent ») : Q-PARENT-01 toujours en attente, défaut sûr inchangé, aucune migration exécutée.

## Note de bas de page RSI (Q4)

**Q4 RATIFIÉE** : les deux commits `9a0c717` (consolidation vague 3, marqueurs embarqués) et `71b3bcb` (sa réparation — mêmes 4 fichiers, aucun autre contenu réécrit) sont **acceptés tels quels** ; le second répare le premier, aucune réécriture d'histoire, pas de `revert` ni d'amend requis.
