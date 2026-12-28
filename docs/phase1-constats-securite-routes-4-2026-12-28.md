# Constats sécurité routes (lot 4) — 2026-12-28

## À corriger (GO requis)
- `src/app/api/push/abonnement/route.ts` : session requise mais **pas de `verifierDroit`**. DELETE supprime par `endpoint` sans filtrer sur `utilisateurId` (IDOR suppression possible si endpoint connu). POST upsert réassigne l'endpoint au user courant en cas de conflit.

## À noter (écart convention)
- `src/app/api/push/preferences/route.ts` : session requise, Zod OK, scope userId OK, mais pas de `verifierDroit` (données personnelles).

## Conformes
- `src/app/api/push/cle-publique/route.ts` : public, expose uniquement clé VAPID publique.
- `src/app/api/docs/route.ts` : page statique publique, headers sécurité.
- API publique v1: pattern auth `verifierDroitApiV1` + validation liste/corps + `reponseProbleme`.
