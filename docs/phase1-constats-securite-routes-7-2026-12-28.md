# Constats sécurité routes (lot 7) — 2026-12-28

## Conformes
- `api/auth/login` POST: Zod identifiants, rate-limit par IP+email (429), hash factice anti-énumération timing, refus générique 401, cookie session httpOnly/sameSite=lax/secure prod/maxAge 12h.
- `api/health` GET: public (healthcheck), force-dynamic, réponse 200/503 selon vérification DB, pas de fuite détail SQL.

## Inexistants
- `api/deconnexion/route.ts` (chemin demandé absent).

## Déjà constatés (rappel)
- `api/brevo/reserver-envoi`: clé interne non timing-safe + 500 nommant env (GO code requis).
- `api/stripe/webhook`: signature vérifiée/corps brut; pas d'idempotence globale (invoice.paid insère sans dédup, checkout non idempotent).
