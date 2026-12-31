# Lock T-047 — compose/provisioning + content-length 413

- id : COORD1-vague3
- tâche : T-047 (P2) — (P2-01) injection `PLAFOND_DOCUMENTS_MO` / `PLAFOND_DOCUMENTS_NOMBRE` dans `docker-compose.yml`, `docker-compose.prod.yml`, `scripts/provisionner-client.sh` + correction du commentaire `src/lib/documents-stockage.ts:121` ; (P2-02) pré-vérification `content-length` → 413 avant `formData()` + rate-limit upload dans `src/app/api/documents/route.ts` — cf. `docs/coord-audit-documents-stockage-20261230.md`
- pris : 2026-12-30T18:45:00Z
- statut : libéré (T-047 livrée, commit cc33dd3)
- libéré : 2026-12-30T19:14:47Z
- GO : COORD1 (vague 3), consigne explicite de prise de lock
- fichiers cibles : `docker-compose.yml`, `docker-compose.prod.yml`, `scripts/provisionner-client.sh`, `src/lib/documents-stockage.ts` (commentaire seul), `src/app/api/documents/route.ts`

## Livraison

- Correctifs T-047 livrés et **vérifiés dans `3314ef0`** (contenu confirmé par
  `git show 3314ef0:<fichier>` : 413/`estLimite`/`MARGE_MULTIPART_OCTETS` dans la
  route, `PLAFOND_DOCUMENTS_*` dans les 2 compose + provisioning, commentaire corrigé).
- **Incident de staging** : la pre-commit `lint-staged` de l'agent EpitronX
  (commit `3314ef0`, T-007 auth) a committé les fichiers que j'avais stagés —
  mon `git commit -F` est arrivé après et a échoué (« no changes added »).
  Aucun historique réécrit (interdit), contenu intact : les 6 fichiers T-047 sont
  dans ce commit avec le travail T-007.
- QA (arbre de travail devenu `3314ef0`), 2026-12-30 ~18:58 : `npm run lint` 0,
  `npm test` 0, `npx tsc --noEmit` 0, `npm run build` 0.
- Validation YAML : parse des 2 compose via `node` + paquet `yaml` (0 erreur,
  `PLAFOND_DOCUMENTS_*` résolus) ; `bash -n scripts/provisionner-client.sh` = 0.
- Ce lock a été purgé 2 fois par le nettoyage concurrent de session ; version
  recréée ici avec la trace de livraison.

## Libération

- T-047 livré, QA verte, commits 3314ef0/b9b01d7, clôturé par COORD1.

## Conflits signalés (non arbitrés ici)

- `docs/lock-t047-documents-stockage-p2.md` (owner `coord-20261230-125747-k3m9`,
  statut `locké`, même tâche T-047) — disparu du disque (nettoyage).
- `docs/lock-t048b-brevo-quota-cle-interne.md` (owner `coord-20261230-161304-23VR`,
  `locké (BLOQUÉ — arbitrage COORD1)`, mêmes fichiers compose/provisioning,
  variable différente `BREVO_QUOTA_CLE_INTERNE`).
