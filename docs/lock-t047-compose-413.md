# Lock T-047 — compose/provisioning + content-length 413

- id : COORD1-vague3
- tâche : T-047 (P2) — (P2-01) injection `PLAFOND_DOCUMENTS_MO` / `PLAFOND_DOCUMENTS_NOMBRE` dans `docker-compose.yml`, `docker-compose.prod.yml`, `scripts/provisionner-client.sh` + correction du commentaire `src/lib/documents-stockage.ts:121` ; (P2-02) pré-vérification `content-length` → 413 avant `formData()` + rate-limit upload dans `src/app/api/documents/route.ts` — cf. `docs/coord-audit-documents-stockage-20261230.md`
- pris : 2026-12-30T18:45:00Z
- statut : locké
- GO : COORD1 (vague 3), consigne explicite de prise de lock
- fichiers cibles : `docker-compose.yml`, `docker-compose.prod.yml`, `scripts/provisionner-client.sh`, `src/lib/documents-stockage.ts` (commentaire seul), `src/app/api/documents/route.ts`
- note : fichier créé à 18:45Z puis purgé par un nettoyage concurrent pendant le QA, recréé à l'identique avant commit
- conflits signalés (non arbitrés ici, reportés à COORD1) :
  - `docs/lock-t047-documents-stockage-p2.md` (owner `coord-20261230-125747-k3m9`, statut `locké`, même tâche T-047, mêmes fichiers) — **disparu du disque lors du même nettoyage**
  - `docs/lock-t048b-brevo-quota-cle-interne.md` (owner `coord-20261230-161304-23VR`, statut `locké (BLOQUÉ — arbitrage COORD1)`, mêmes fichiers compose/provisioning mais variable différente `BREVO_QUOTA_CLE_INTERNE`)
