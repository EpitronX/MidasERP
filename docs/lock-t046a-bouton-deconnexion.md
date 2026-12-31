# Lock T-046a

- id : coord-20261230-014917-e9ad
- tâche : T-046a (Vague 3)
- fichier cible : src/components/bouton-deconnexion.tsx
- périmètre : Câbler `reinitialiserIdentite()` (`src/lib/openreplay.ts:395`) à la déconnexion → fin de continuité de replay entre utilisateurs (P1-C09 / synthèse C09, fix lib livré en ff75eb0, câblage UI absent). Seul fichier modifié : `src/components/bouton-deconnexion.tsx` (+ tests dédiés associés). `src/lib/openreplay.ts` = lecture seule (libellé `ff75eb0`, P2 restants hors périmètre → T-048g locké par m3d7) ; `src/app/layout.tsx` hors périmètre (T-046b).
- horodatage : 2026-12-30T18:18:46Z
- statut : libéré (2026-12-30T19:29:12Z)
