# Lock — T-023 (Révocation immédiate jetons API publique)

- Owner: coord-20261230-014917-e9ad
- Statut: libéré (nettoyé automatiquement, lock orphelin — owner coord-20261230-014917-e9ad sans heartbeat actif < 15 min — 2026-12-30T15:06:42.386Z)
- Date ISO: 2026-12-30T14:46:00Z
- Périmètre: `src/lib/jeton-api-publique.ts` + store jetons (fichier de store strictement associé s'il existe)
- Action: Liste de révocation (jti + exp) vérifiée à chaque requête — audit P1 lecture seule en cours, implémentation sous GO COORD1
- Ex-owners conservés (contestation signalée) : `coord-t023-agent5` (placeholder, rempli 15:36:19+01:00), `coord-20261230-020354-r9en` (ligne file, audit livré 09:45Z), `coord-20261230-140008-m7wq` (lock détenu, audit livré 14:36Z — « implémentation en attente GO »)
- Référence : GO COORD1 vague 1 (2026-12-30T15:30:00Z, log) — T-023 dans la liste des 10 tâches, modèle opencode-go/mimo-v2.6-flash
- Note : revendication en direct (fichier modifié entre lecture et écriture) ; ex-owner non écrasé dans la ligne file (forme conservée dans la colonne Owner).
- Statut: libéré (clôturé par COORD1 — 2026-12-30T16:17:36+01:00)
