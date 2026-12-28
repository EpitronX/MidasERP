# Synthèse d'audit — 28/12/2026

## Gouvernance / sécurisation
- `.git` déjà présent (`main`, `e66f903`). Pas de `git init` ni commit baseline (worktree déjà modifié : `src/app/globals.css`, `.opencode/`, `AGENTS.md`, `opencode.json`).
- `.gitignore` renforcé (`.env.*`, `!.env.example`). `.cursorrules` + `CLAUDE.md` alignés sur la stack réelle (Next 16 App Router, React 19, TS strict, Drizzle/Postgres, Zod v4, Vitest ; Tailwind/shadcn absents).
- Règles imposées : fichiers <200 lignes, zéro `any`, Zod sur Routes API/Server Actions, argent en entiers de centimes, préservation stricte modules existants.

## A) Bloquants compilation/build
- Aucun connu. Dernière vérification complète OK : `npx tsc --noEmit`, `npm run lint`, `npm test` (48 fichiers / 259 tests), `npm run build`.

## B) Sécurité API/DB
- **Corrigé** : `src/app/api/cles-api/route.ts` (GET/POST) + `src/app/api/cles-api/[id]/route.ts` (PATCH) → garde `CLES_API_CLE_INTERNE` via `x-cle-interne` (comparaison timing-safe, 503 si non configuré, 401 si invalide) ; `src/lib/cles-api-registre.ts` envoie l'en-tête ; variable déclarée dans `src/lib/env.ts`, `.env.example`, `docker-compose.prod.yml`, `scripts/provisionner-client.sh`.
- **Corrigé** : `src/app/api/webhooks/universign/route.ts` → validation Zod `safeParse` du payload, vérif JWS et flux conservés.
- **Conformes** : `src/app/api/stripe/webhook/route.ts` (signature Stripe), `src/app/api/webhooks/dispatch/route.ts` (secret timing-safe), `src/app/api/brevo/reserver-envoi/route.ts` (clé interne + Zod), `src/app/api/cles-api/jeton/route.ts` (Zod + secret hashé).
- À classer (motifs spéciaux, sans `verifierDroit`) : `api/auth/*`, `api/health`, `api/public/*`, `api/store/*`, `api/moi/*`, `api/push/*`, `api/communaute/*`, `api/licence/verifier`, `api/chatter/mentions/*`.
- DB/migrations : **audit complet fait** (cloud free, `docs/audit-schema-migrations-2026-12-28.md`) : **0 écart structurel** entre les 4 schémas Drizzle et les 32 migrations SQL cumulées (table/colonne/type/nullabilité/défaut/PK/FK/index/unique/enum). Hors structure signalés : horodatages `when` non monotones dans `_journal.json`, trigger d'immuabilité `audit_log` non modélisé.

## C) UI
- `contacts/paiements/evenements/budget/pilotage` : aucun `loading.tsx`/`error.tsx`, aucun `TODO/FIXME` détecté ; pas de correctif appliqué (threads UI défaillants).

## Notes de coordination
- Sous-agents locaux plusieurs fois défaillants (sorties invalides, fichiers écrasés : `.env.example`, `src/lib/env.ts`, route Universign réécrite en Express). Restauration + corrections manuelles effectuées.
- RAM lue dynamiquement via `Win32_OperatingSystem` avant tout thread (seuils adaptatifs, ligne rouge 95%, timeout thread 2 min). Aucun thread en cours depuis la dernière vérification.
