# Lock — T-099 bouton-suppression BS1/BS2

- id: coord-20261230-025001-9hol
- tâche: T-099 (BS1/BS2 — anti double-clic sur `BoutonSuppression`, pattern T-082)
- fichiers cibles: src/components/bouton-suppression.tsx
- horodatage: 2026-12-31T05:10:00+01:00
- statut: libéré
- libération: 2026-12-31T04:20:00+01:00 — T-099 livré (`3ab1d9d`) : BS1 garde `if (enCours) return` + `setEnCours(true)` en `try/finally`, BS2 bouton `disabled={enCours}` + libellé « Suppression… » (pattern T-082) ; QA 4/4 verts
- vérification préalable: locks `lock-audit-c411-bouton-suppression` et `lock-t084v0-bouton-suppression` libérés ; aucun lock actif sur la cible
