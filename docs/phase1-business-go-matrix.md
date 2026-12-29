# Matrice GO métier — Phase 1 (2026-12-29)

## Décision utilisateur (GO explicite)
- Horodatage décision: 2026-12-29 (session utilisateur active avant absence)
- Décision: "J'autorise tout, à toi de mettre en place les garde-fous nécessaires."
- Portée: 4 zones métier, GO limité P1 sûr (correctifs ciblés + tests + QA + docs), sous garde-fous COORD1.

## Zones autorisées
| Zone | GO code | Attendu précis | Garde-fous |
|---|---|---|---|
| 1. Billetterie + scan | OUI (P1 sûr) | Idempotence anti double-scan, transitions statut cohérentes, validation payload, erreurs claires, audit minimal | Pas de refonte UX, pas migration destructive, tests ciblés |
| 2. Adhésions/cotisations/paiements/Stripe | OUI (P1 sûr) | Idempotence webhook/paiement, anti double-marqué-payé, transitions statut sûres | Pas de changement règles prix, pas migration destructive, tests idempotence |
| 3. CRM contacts + consentements RGPD | OUI (P1 sûr) | Traçabilité consentement, export/anonymisation cohérents, correctifs minimaux | Pas de suppression données, pas de logique RGPD incertaine sans hypothèse écrite |
| 4. Documents GED + signature | OUI (P1 sûr) | Idempotence webhook signature, robustesse transitions statut, contrôle d’accès cohérent | Pas de changement juridique métier, pas migration destructive, tests |

## Interdits (même avec GO)
- Aucun push sur `main`, aucun force push.
- Aucune migration destructive / suppression de données.
- Aucun secret en code/log.
- Aucun refactor large non nécessaire.
- Aucun commit sans QA verte sur le périmètre touché.

## Definition of Done (patch métier)
- Patch minimal + test(s) ajouté(s)/ajusté(s).
- `npm run lint`, `npm test`, `npx tsc --noEmit`, `npm run build` PASS (ou preuve documentée si blocage environnemental).
- Commit atomique, message clair.
- Note de risque/rollback dans doc ou message de lot.

## Si ambiguïté
- Ne pas inventer la règle métier.
- Appliquer uniquement la garde sûre.
- Documenter l’ambiguïté dans `docs/phase1-conflits.md` et dans le rapport coord.