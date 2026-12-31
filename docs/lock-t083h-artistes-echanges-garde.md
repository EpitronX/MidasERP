# Lock T-083H — garde de rôle RSC artistes + echanges

- slug: lock-t083h-artistes-echanges-garde
- tâche: T-083H (vague 6B) — garde de rôle RSC en tête des handlers serveur
- owner: COORD1-vague6
- statut: libéré
- libération: 2026-12-31 — T-083H livré (commit `cdfdead`), QA complet vert (lint, 716 tests, tsc, build), lecture seule hors périmètre, aucune écriture hors des 5 cibles
- horodatage: 2026-12-31 (création)
- fichiers cible (écriture):
  - `src/app/artistes/page.tsx`
  - `src/app/artistes/[id]/page.tsx`
  - `src/app/echanges/page.tsx`
  - `src/app/echanges/[id]/page.tsx`
  - `src/app/echanges/nouveau/page.tsx` (si serveur avec annuaire PII ; sinon saut signalé)
- périmètre: les fichiers cible ci-dessus seuls + lecture seule du reste du dépôt
- patron: `cookies()` → `verifierJetonSession(...)` → `!session || !estAutorise(session.role as Role, "<table>", "<droit>")` → `redirect("/")` en tête du handler, avant toute requête (réf. `src/app/documents/page.tsx:29-35`, `src/app/contacts/page.tsx`)
- droits: listes et `[id]` = `"lecture"` sur `artistes` / `echanges` ; `echanges/nouveau` = `"ecriture"` sur `echanges` + `"lecture"` sur `contacts` si annuaire chargé ; MATRICE `src/lib/autorisation.ts` = référence
- en plus: `idSchema.safeParse` → `notFound()` avant le select sur les 2 pages `[id]`
- interdits: `src/lib/validation.ts` (lock T-063 — import `idSchema` lecture seule OK), routes API, `*-form.tsx`, `limiteur.ts`, `erreurs.ts`, `drizzle/`
- contrôle préalable (étape 0): glob `docs/lock-*.md` grep `artiste`/`echange` → aucun lock actif sur les cibles (`lock-audit-4b17-page-echanges-liste`, `lock-audit-4b17-page-echanges-id` statut `libéré` ; locks artistes = `nouveau`, `artiste-form`, `api/artistes/route.ts`, hors périmètre) ; `git status --porcelain --` les 5 cibles → vide (pas de WIP chaud)
