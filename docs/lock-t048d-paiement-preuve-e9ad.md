# Lock — T-048d paiement preuve Stripe (implémentation + QA)

- tâche : **T-048d** (P1) — ne plus passer à `payee` sans preuve Stripe réelle
  (`P1-C01`) sur `src/app/api/store/commandes/[id]/paiement/route.ts`
- owner : **coord-20261230-014917-e9ad**
- statut : **libéré (finalisé)**
- libéré (finalisé) — COORD1 2026-12-30T20:40:00Z : e9ad — fix P1-C01 toujours absent (route.ts:62-64), lock orphelin, réaffectation T-048d _(levé ensuite par la livraison e9ad ci-dessous)_
- libéré (finalisé) — e9ad 2026-12-31T02:48:37Z : **livraison confirmée** (arbitrage option (a) du parent, QA 4/4 : lint 0 · test 738/738 · tsc 0 · build 0 ; `route.test.ts` 12/12 dont les 2 cas exigés « stripeSessionId absent → 409 non payée » et « Stripe non configuré → 503 ») — aucun commit (thread dédié ensuite)
- horodatage (prise de lock, UTC) : 2026-12-30T19:34:51Z
- horodatage: 2026-12-30T20:18:09Z
- horodatage ajouté par COORD1 — champ manquant, valeur = reprise 2026-12-30T20:18:09Z (champ exact `horodatage:` absent ; variante `horodatage ( prise de lock, UTC)` conservée telle quelle)
- périmètre :
  - `src/app/api/store/commandes/[id]/paiement/route.ts` (seul fichier modifiable)
  - test dédié : `src/app/api/store/commandes/[id]/paiement/route.test.ts`
    (déjà présent, non tracké, 303 lignes — **spécification du fix, à ne pas
    réécrire** pour faire passer la CI)
- relecture avant prise : `docs/coord-tasks.md:138` = `A_FAIRE` / `libre` au
  moment de la réclamation (2026-12-30T19:34:51Z) — aucun concurrent
- contexte / constats existants (docs) :
  - `docs/coord-t048d-audit-report.md` — audit P1 lecture seule livré
    (3 P1 / 7 P2 / 4 P3 / 8 INFO) ; verdict **P1-D01 confirmé**
  - `docs/synthese-p1-2026-12-30.md:73` — P1-D01 localisé
    `commandes/[id]/paiement/route.ts:62-64` (`.set({ statut: "payee", ... })`)
  - lock audit `docs/lock-t048d-audit-reco1.md` = **libéré** (audit livré
    2026-12-30T19:30:54.626Z) → périmètre disponible
- garde-fous / voisins :
  - `docs/lock-t049-commandes-payee.md` locké (owner `coord-20261230-154130-2783`)
    sur `src/app/api/store/commandes/[id]/route.ts` → **fichier voisin, pas
    identique** (INFO-3 du rapport T-048d : le PATCH voisin applique déjà le fix
    P1-D01 — risque de fix double, à coordonner) ; T-049 annoncé LIVRE dans
    `docs/phase1-coord-log.md` (2026-12-30T20:30:00Z), lock disque non mis à jour
  - `src/lib/limiteur.ts` = LOCK T-024 (locké) → **aucune modification**
  - `docs/lock-t045.md` locké (T-045 `src/app/api/store/panier/rembourser/route.ts`)
    → fichier distinct, pas de chevauchement
  - `docs/lock-t048b-brevo-quota-cle-interne.md` (brevo/reserver-envoi) et
    `docs/lock-t048g-openreplay.md` (openreplay.ts) → hors périmètre
- exclusions formelles : aucun autre fichier `src/` que la route cible (+ son
  test dédié) ; pas de `npm`/git dans ce lock (QA déléguée au thread suivant)
