# Lock audit — page materiel (liste)

- id: coord-20261230-160429-4b17
- tâche/slug: audit P1 lecture seule (liste sans controle d'autorisation, requete non bornee)
- fichier cible: src/app/materiel/page.tsx
- horodatage: 2026-12-30 20:55:00 (heure locale)
- note COORD1: horodatage heure locale signalé (2026-12-30 20:55:00 (heure locale)), valeur réelle inconnue, lock clos — historique intouchable, COORD1 2026-12-30T21:50:31Z
- statut: libéré
- libération: 2026-12-30 21:00:00 (heure locale) — audit P1 livré (1 P1 + 1 à trancher / 2 P2 / 5 P3), lecture seule, aucune écriture code
- note COORD1 (CIBLE 2 — heure locale): champ horodatage en heure locale sans fuseau — lock `libéré` → annotation seule (historique intouchable) : 2026-12-30 20:55:00 (heure locale) = 2026-12-30T19:55:00Z — COORD1 2026-12-30T21:20:26Z
- note COORD1 (CIBLE 3 — contrôle + accord de révocation): âge réel à la relecture = 2026-12-30T21:20:26Z − 2026-12-30T19:55:00Z = **85 min** (> 15 min) ; `docs/coord-tasks.md` lu en lecture seule → **aucune ligne `EN_COURS`/`BLOQUE`** correspondant à cet audit (seuls T-023, T-024, T-025, T-048d, T-048g, T-053 sont actifs) ; **accord COORD1 2026-12-30T21:20:26Z** : « Révocation autorisée si (âge réel > 15 min) ET (aucune tâche EN_COURS) — accord COORD1 2026-12-30T21:20:26Z ; sinon renouvellement. » → les deux conditions sont remplies **mais le lock est déjà `statut: libéré`** (libéré par 4b17 à 21:00:00 heure locale = 20:00:00Z, constaté en relecture) → **aucune réécriture de statut** (règle « libéré → historique intouchable, annotation seule »), **ré-acquisition exigée** avant toute reprise de ce périmètre.
- note COORD1 (précision concurrence): après 21:20:26Z, `coord-tasks.md` a reçu 2 nouvelles lignes `EN_COURS` (T-054 efje, T-055 c411) — **sans rapport** avec cet audit (périmètres `scripts/clean-locks.ts` et `src/app/api/erreurs/route.ts`) → la condition « aucune tâche EN_COURS correspondant à cet audit » reste vérifiée — COORD1 2026-12-30T21:28:19Z
