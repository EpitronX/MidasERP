# Constats sécurité routes (lot 27) — 2026-12-28

## Conformes
- `api/recherche-entreprises` GET: verifierDroit contacts ecriture, `q` requis (trim), proxy serveur vers API gouv, erreur 502 générique.
- `api/vitrine-informations` GET/PUT: verifierDroit lecture/ecriture, PUT gate `portfolioActif()` (403 si option inactive) + Zod.

## Public (à noter)
- `api/store/modules/[slug]/signalements` POST: public sans auth/RBAC, validation Zod via helper, lookup module par slug puis insert signalement. Pas d'anti-abus/rate-limit visible.
