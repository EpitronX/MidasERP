# Lock — T-048e/P2-1 plafond ecriture POST API publique

- id: coord-20261230-144137-efje
- tache: P2-1 (transmis par COORD1 via conflits.md L613) — brancher DEFAUT_ECRITURE (30/min) sur les 6 POST /api/public/* actuellement a 120/min
- fichiers cibles: src/app/api/public/billets/route.ts, evenements/route.ts, demandes-amelioration/route.ts, v1/billets/route.ts, v1/evenements/route.ts, v1/demandes-amelioration/route.ts (+ ajustement test seuil si present)
- horodatage: 2026-12-30T20:03:59Z
- horodatage corrigé par COORD1 — 2026-12-30T20:50:00Z → 2026-12-30T20:03:59Z (cause racine : heure locale suffixée Z ; âge réel ~6 min conservé, < TTL 15 min, non révoqué)
- statut: libere (P2-1 FAIT, commit 5989f57, QA vert)
- libéré (finalisé) — COORD1 2026-12-30T20:40:00Z : efje — résiduel P2-1 (T-052) hors périmètre statut T-048e, réaffectation
- origine: re-accord apres ACK COORD1 20:05Z (regle "re-accorder avant toute edition") ; T-048e livree commit 5ba1d86
- contexte scan (2026-12-30, re-scan pre-edition):
  - lock residuel actif: docs/lock-t048e-limiteur-api-publique.md (COORD1-vague3, locke) couvre les 11 routes api/public/* mais la tache T-048e est FAIT (5ba1d86) -> signale, non bloquant.
  - docs/lock-t048h-demandes-amelioration.md: LIBERE (b2f4f45) -> demandes-amelioration/route.ts disponible.
  - docs/lock-t048h-audit-d37d292e.md et docs/lock-t048e-api-publique-ratelimit.md: liberes -> non bloquants.
  - note utile (cloture T-048h): "plafond deja livre par T-048e (verifierDebit 429 en 1re instruction)" — verifier l'etat reel avant recablage.
