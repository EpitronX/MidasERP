# Phase 1 — Conflits de coordination

## 2026-12-28 — Lot 30 (prospection-support-webhooks-vitrine-recherche)
- Coordinateur: iceman-free
- Constat: lock `docs/lock-lot30-prospection-support-webhooks-vitrine-recherche.md` créé localement par iceman-free, mais `docs/constats-securite-routes-30-2026-12-28.md` est aussi apparu en untracked (probable travail parallèle d'un autre coordinateur).
- Action: iceman-free se retire du lot 30 pour éviter collision. 4 audits lecture seule lancés côté iceman-free (campagnes, campagnes/[id]/messages, messages/[id], recherche-entreprises) — résultats non consolidés dans le doc lot 30 pour éviter écrasement.
- Statut: à arbitrer par le coordinateur qui détient réellement le lot 30.

| Horodatage | Coordonnateur | Conflit | Options | Recommandation | Impact |
|---|---|---|---|---|---|
| 2026-12-30T15:45:00Z | coord-20261230-154130-2783 | Doublon de vague : la consigne COORD2 (10 agents T-022..T-025+T-029..T-034) recoupe la vague 1 lancée 15:30 (locks actifs hdz4, k3m9, coord-t023-agent5, coord-t025-agent7, coord-t033-agent4) | (A) COORD2 ne traite que le libre : T-029 + audits lecture seule, le reste en attente libération locks (B) COORD2 attend la fin vague 1 puis reprend les tâches restées A_FAIRE (C) révoquer les locks fraiches si les agents vague 1 sont morts | Recommandation A : 1 agent = 1 fichier, aucun double work, progression continue sur T-029 | Perte de parallélisme temporaire (1 agent actif au lieu de 10) mais zéro corruption de fichier |
