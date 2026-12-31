# Lock audit — session/auth communautaire (cookie `session_communaute`)

- id/owner: `coord-20261230-153132-hdz4`
- tâche/slug: audit P1 lecture seule — deuxième surface d'authentification (communauté)
- horodatage: 2026-12-30T22:13:31Z (UTC)
- statut: libéré
- Libéré: 2026-12-30T22:26:25Z — constats consolidés dans le rapport
- mémoire: `wmic OS get FreePhysicalMemory` = 8717140 KB (> 2 500 000 KB exigés)

## Périmètre (exact — LECTURE SEULE)

- `src/lib/communaute-auth.ts` (+ lecture `src/lib/communaute-auth.test.ts`)
- `src/app/api/communaute/**` (8 routes : `auth/inscription`, `auth/connexion`, `auth/deconnexion`, `contributions`, `contributions/[id]`, `contributions/[id]/signalements`, `moderation`, `signalements/[id]`)
- `src/proxy.ts` (frontière `CHEMINS_PUBLICS` / exemption `session`) — lecture seule
- `src/lib/auth.ts` (hommologue ERP, comparaison payload/HMAC) — lecture seule
- `src/app/communaute/**` pages (lecture des sondes de session)

## Exclusions (zones interdites, NON ouvertes par ce lock)

- Aucune écriture hors `docs/` ; aucun correctif code, aucune commande npm, aucun commit
- `src/app/communaute/page.tsx` est locké par `lock-audit-4b17-page-communaute.md` (statut `locké`) — lecture seule ici, aucune édition
- `src/app/api/auth/logout/route.ts` + `src/app/api/communaute/auth/deconnexion/route.ts` : cibles du lock T-007bis (`lock-t007bis-logout-revocation.md`, statut **libéré**) — non ré-acquis ici

## Contrôle anti-conflit (avant création, 2026-12-30T22:13:31Z)

- Re-scan `docs/lock-*.md` (glob + grep `statut`/`communaute`/`proxy.ts`/`lib/auth.ts`) :
  - `lock-t007-correction-auth` (`src/lib/auth.ts`) → **libéré**
  - `lock-t007bis-logout-revocation` (2 routes logout/déconnexion) → **libéré**
  - `lock-audit-4b17-page-communaute` → cible `src/app/communaute/page.tsx` (page, hors périmètre session/auth)
  - `lock-audit-23vr-promouvoir-moderateur` (`src/db/promouvoir-moderateur-communaute.ts`) → **libéré**
  - `lock-audit-ff3b-pages-publiques`, `lock-t024`, `lock-t025`, `lock-t055`, `lock-t056`, `lock-coord-git` → aucun ne cite le périmètre
- **Aucun lock actif ne couvre `src/lib/communaute-auth.ts` ni `src/app/api/communaute/**`** → ré-acquisition conforme.

Personne d'autre ne doit éditer le périmètre ci-dessus tant que ce lock est `locké`.
