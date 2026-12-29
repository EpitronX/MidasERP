# État courant Phase 1 — 2026-12-28

## Vert
- lint/test/typecheck/build PASS (reconfirmé).
- Checks: check:env/check:migrations/check:api PASS (warnings env attendus).
- Docs/checks/scripts Phase 1 + constats routes lots 1-35 + synthèse + handoff commités.
- Branche poussée: `audit/phase1-2026-12-28` (PR: https://github.com/EpitronX/MidasERP/pull/new/audit/phase1-2026-12-28).

## Couverture ajoutée (lots 23-35)
- Lots 23-35: webhooks, public/docs+panier+v1, support/messages, demandes-amelioration, releves import, documents/signature, chatter pièces jointes, adherents/consentements/cotisation paiement, diffusion/plateformes/echanges/evenements diffusion, financements/materiel, questionnaires questions qid, modules executer/wasm/revue.

## Risques ouverts (GO code requis)
- `api/brevo/reserver-envoi`: clé interne non timing-safe + 500 nommant env.
- `api/stripe/webhook`: idempotence incomplète.
- `api/store/modules/[slug]/activer`: POST public sans auth/RBAC.
- `api/push/abonnement`: pas verifierDroit; DELETE non scopé userId (IDOR potentiel).
- `api/store/panier/commander`: public sans anti-abus/idempotency; URLs retour basées sur `Host`.
- `api/questionnaires/[id]/questions/[qid]`: PATCH filtre sur `qid` sans contrôle d'appartenance au questionnaire `id`.
- `api/modules/[id]/executer`: commentaire admin vs contrôle `modules:lecture`; exécution sensible.
- Design conteneur->registre à confirmer: `store/modules/mes-abonnements`, `licence/verifier`, `sav/tickets*`, `store/modules/[slug]/executer`, `sav/quota`.

## Bloqué (attente retour utilisateur / GO)
- Tout changement code métier/sécurité, push sur main, choix architecture/produit.

## Règle
- Aucun code métier sans GO explicite; pas de push sur main; commits atomiques.

## MAJ COORD2 — 2026-12-29 (autonomie)
- RAM: 5 235 608 KB libre (>2.5M) → parallèle autorisé.
- Verrou COORD2 créé puis réduit au périmètre réellement non couvert (inventaire complet 146 routes) ; lock supprimé après lot.
- Lot 36 (COORD2, routes restantes neuves uniquement): `src/app/api/releves-bancaires/lignes/[id]/route.ts`, `src/app/api/cles-api/jeton/route.ts`.
- Constats: `docs/phase1-constats-securite-routes-36-2026-12-29.md` (commit `22929c1`, push OK). Note: numérotation 36 en doublon avec lot 36 précédent côté autre coordinateur (noms de fichiers distincts, pas d'écrasement).
- Routes configuration-initiale/* et connecteurs-prospection/* déjà couvertes par lot 23 (non dupliquées).
- Aucun changement code métier. Aucun push main.
- COORD2 heartbeat: 2026-12-29 — lot 36 commité+poussé ; plus aucune route non couverte/non lockée identifiée hors lot 30 en conflit. Prochain: surveillance locks levés / consolidation si demandé.

## MAJ COORD3 — 2026-12-29 (audit lecture seule lot 37)
- Lot 37 (COORD3): audit lecture seule check:api routes non protégées (`node scripts/check-api-protection.mjs`, exit 0, 146 routes, 107 protégées, 39 non protégées heuristique) + croisement inventaire 146 routes vs constats (3 routes prospection lot30 non couvertes mais lockées; 6 routes config/connecteurs ambigües revendiquées lot23 sans constat dédié mais lock lot23 imposé par master-directives). Constats: `docs/phase1-constats-securite-routes-37-2026-12-29.md`. Aucun changement code métier. Aucun push main.
- COORD3 lock lot37 créé puis supprimé après commit; lot30 toujours en conflit; lot23 config/connecteurs toujours à respecter malgré absence fichier lock. Prochain: surveillance locks levés / consolidation si demandé.
