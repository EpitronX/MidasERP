# Constats sécurité routes (lot 24) — 2026-12-28

## API publique (Bearer/scopes)
- `api/public/contacts` GET: verifierDroitApiPublique contacts:lecture, lecture seule, retourne liste complète (données personnelles), pas de pagination/filtre.
- `api/public/billets` GET/POST: verifierDroitApiPublique lecture/ecriture, POST Zod + mapping whitelist + webhook `billets.cree`.
- `api/public/evenements` GET/POST: verifierDroitApiPublique lecture/ecriture, POST Zod + insert whitelist + webhook `evenements.cree`.
- `api/public/lieux` GET: verifierDroitApiPublique lieux:lecture, lecture seule, retourne liste complète.

## Notes
- Pattern cohérent API publique non versionnée: garde `verifierDroitApiPublique` + schémas internes; pas de session cookie.
