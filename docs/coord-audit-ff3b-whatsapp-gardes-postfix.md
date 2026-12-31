# Audit post-fix — gardes RSC des pages `whatsapp-groupes` (revérification du commit `17e1b38`)

- Agent : sous-agent de vérification **lecture seule** (périmètre limité, aucun code écrit).
- Date : 2026-12-31
- Origine : P1 ff3b — `docs/coord-audit-ff3b-whatsapp-groupes-pages.md` (absence de garde sur les pages `whatsapp-groupes`).
- Commit sous revérification : `17e1b38` (`fix(secrets): T-083G garde de role RSC parametres/whatsapp/sav (GO COORD1)`), lock `lock-t083g` déclaré libéré.

## Périmètre

- Lu (autorisé) : `src/app/whatsapp-groupes/page.tsx`, `src/app/whatsapp-groupes/[id]/page.tsx`, `src/app/whatsapp-groupes/nouveau/page.tsx`, `git show 17e1b38`, `git log --oneline -8 -- src/app/whatsapp-groupes`, contexte `src/lib/autorisation.ts`, patrons `src/app/pilotage/page.tsx:63-77` / `src/app/erreurs/page.tsx:14-22`, `docs/lock-*.md` (grep `whatsapp`).
- Non touché : aucun code, aucun npm/test, zones `contacts|documents|prospection|support|sav|webhooks|vitrine|store|finance lot25`, `src/app/layout.tsx`, `src/lib/auth.ts`. Seul fichier écrit : ce rapport.
- Mémoire au démarrage (`wmic OS get FreePhysicalMemory /Value`) : **7 601 432 Ko** libres.

### Contrôle de concurrence (étape 2)

- `git status --porcelain -- src/app/whatsapp-groupes` : **un seul fichier non tracké** `src/app/whatsapp-groupes/nouveau-groupe-form.tsx` (WIP d'autrui, déjà identifié comme hors-périmètre par `lock-t084v1-whatsapp`). Aucun ` M` ni `M ` → aucun fix en cours de staged/working sur les 3 pages cibles.
- Locks citant `whatsapp` :
  - `docs/lock-t083g-secrets-garde.md` → **`libéré`** (libéré via `17e1b38`, 2026-12-31T01:58).
  - `docs/lock-t084v1-whatsapp.md` → **`libéré`** (libéré via `0827e1f`).
  - `docs/lock-t089-gardes-nouveau.md` → **`annulé`** (T-089 annulé par COORD1, 0 page éditée ; la cible `whatsapp-groupes/nouveau/page.tsx` y figurait).
- **Aucun lock `locké` ne couvre les 3 pages** → pas de STOP, revérification poursuivie.

## Verdict par page

| Page | Verdict | Preuve |
| --- | --- | --- |
| `src/app/whatsapp-groupes/page.tsx` | **GARDE AJOUTÉE** | Garde `cookies()` → `verifierJetonSession` → `!session \|\| !estAutorise(role, "whatsappGroupes", "lecture")` → `redirect("/")` aux lignes **14-24**, premier accès `db.` à la **ligne 26** (`const liste = await db.select()…`) : la garde est strictement **avant** la première requête DB. |
| `src/app/whatsapp-groupes/[id]/page.tsx` | **GARDE AJOUTÉE** | Même garde lignes **20-30** ; `peutSupprimer` (droit `suppression`) lignes 32-36 ; validation `idSchema.safeParse(id)` → `notFound()` lignes 42-44 ; premier `db.` à la **ligne 46** : garde avant la requête DB, IDOR bloqué avant select. |
| `src/app/whatsapp-groupes/nouveau/page.tsx` | **TOUJOURS ABSENTE** (nuancée) | Ligne 1 : `"use client"` ; aucun `estAutorise`/`verifierJetonSession`/`redirect`/`obtenirSession` dans tout le fichier (77 lignes, lu intégralement). La page ne fait qu'un `fetch("/api/whatsapp-groupes", …)` (ligne 20). Constat identique à l'inventaire T-089 (`docs/lock-t089-gardes-nouveau.md:25-29`) : **garde RSC non applicable en l'état** sur une page `"use client"` — la protection effective repose alors uniquement sur la route API (hors périmètre de cette revue). |

### Conformité MATRICE

- `src/lib/autorisation.ts:124-126` : `whatsappGroupes: { administrateur: [...] }` → **admin seul**, deny-by-default.
- Les 2 gardes livrées appellent `estAutorise(session.role as Role, "whatsappGroupes", "lecture")` (et `suppression` pour le bouton) : conforme, **aucun fallback admin codé en dur**, exactement la forme préconisée par le lock T-083G (« garde `estAutorise` standard »).
- Structure conforme aux patrons : identique à `src/app/pilotage/page.tsx:64-77` et `src/app/erreurs/page.tsx:15-22` (`cookies()` → `verifierJetonSession(...)` → test → `redirect("/")`), avec usage de `estAutorise` plutôt qu'une liste de rôles en dur (meilleur choix, suit la MATRICE).

## Analyse du commit `17e1b38`

- Message : `fix(secrets): T-083G garde de role RSC parametres/whatsapp/sav (GO COORD1)` — auteur EpitronX, 2026-12-31 01:56:05 +0100.
- 7 fichiers / +146 −2 : `docs/lock-t083g-secrets-garde.md`, `src/app/parametres-api/page.tsx`, `src/app/parametres-prospection/page.tsx`, `src/app/sav/[id]/page.tsx`, `src/app/sav/page.tsx`, `src/app/whatsapp-groupes/[id]/page.tsx` (+26 −2), `src/app/whatsapp-groupes/page.tsx` (+18).
- **Exactement les 2 pages `whatsapp-groupes` du P1 ff3b sont couvertes** ; `nouveau/page.tsx` est hors périmètre explicite du lock (6 pages, cf. `docs/lock-t083g-secrets-garde.md:21-28`).
- Extrait de la garde livrée (`page.tsx`, identique dans `[id]/page.tsx`) :

```tsx
// Garde de rôle (défense en profondeur) : identifiants de groupes d'un
// service tiers externe. Placée AVANT toute requête DB.
const magasinCookies = await cookies();
const session = verifierJetonSession(
  magasinCookies.get("session")?.value ?? "",
);

if (
  !session ||
  !estAutorise(session.role as Role, "whatsappGroupes", "lecture")
) {
  redirect("/");
}
```

- Sur `[id]/page.tsx`, le commit ajoute aussi `idSchema.safeParse(id)` → `notFound()` **avant** le `select` (IDOR), conforme à la déclaration du lock.
- Historique de la zone (`git log --oneline -8`) : `0827e1f` (bouton suppression conditionné, T-084V1) puis `17e1b38` (garde, T-083G), puis `9bce935` (feature initiale). Aucun commit postérieur n'a retiré ou affaibli la garde : l'état working tree correspond au commit (hors fichier non tracké `nouveau-groupe-form.tsx`).
- Les déclarations du lock `lock-t083g-secrets-garde.md` (statut `libéré`, « 6 pages », QA 4/4) sont cohérentes avec le diff observé. Le périmètre déclaré annonçait bien l'exclusion de `nouveau/**`.

## Constats restants

1. **P1 (inchangé sur la 3ᵉ page)** — `src/app/whatsapp-groupes/nouveau/page.tsx` reste sans aucune garde côté page. Elle est `"use client"` : la garde RSC du patron n'y est pas applicable en l'état, mais l'URL reste accessible sans contrôle serveur en amont du `fetch`. La défense réelle dépend de `src/app/api/whatsapp-groupes/route.ts` (route POST/GET, **non lue ici** — hors périmètre) : à revérifier séparément (doit commencer par `verifierDroit(request, "whatsappGroupes", …)`). Lock T-089 ayant été **annulé**, personne n'est mandaté pour traiter cette page.
2. **Info** — Fichier non tracké `src/app/whatsapp-groupes/nouveau-groupe-form.tsx` toujours présent dans l'arbre de travail (WIP d'autrui) : hors périmètre, mais à ne pas capture/réutiliser sans lock (cf. `lock-t084v1-whatsapp.md:21`).
3. **Info** — La liste des liens de navigation (`src/components/barre-navigation.tsx`) filtre déjà l'affichage par MATRICE ; les gardes livrées couvrent l'accès direct à l'URL pour les 2 pages serveur, ce qui clôt le P1 ff3b pour elles.
4. **Info** — Le lock `lock-t089-gardes-nouveau.md` est `annulé` mais toujours présent dans `docs/` : statut hétérogène potentiel lors des greps futurs (il cite `whatsapp-groupes/nouveau/page.tsx`), sans risque de faux STOP puisqu'annulé.

## Recommandations

1. **P1** — Revérifier la route `src/app/api/whatsapp-groupes/route.ts` (écriture) : si elle n'a pas `verifierDroit(…, "whatsappGroupes", …)`, la page `nouveau` (et tout appelant externe) crée un groupe sans droit admin. Créer un lock dédié avant toute correction (T-089 annulé ⇒ GO explicite requis).
2. **P2** — Envisager, pour `nouveau/page.tsx`, une conversion en Server Component avec garde RSC (patron `documents`/`erreurs`) + formulaire client séparé, ou une garde de layout serveur `src/app/whatsapp-groupes/layout.tsx` couvrant les 3 routes ; à inscrire comme tâche (requalification 2026-031 déjà évoquée dans `lock-t089-gardes-nouveau.md:7`).
3. **P3** — Archiver/marquer clairement `docs/lock-t089-gardes-nouveau.md` (annulé) pour éviter les faux positifs des greps `lock-*.md`.
4. (cf. Constat 3) — Le P1 ff3b d'origine (`coord-audit-ff3b-whatsapp-groupes-pages.md`) peut être ramené à **2/3 pages corrigées** ; ne pas le clore tant que la 3ᵉ page / sa route API ne sont pas traitées.

---

**Synthèse : 1 P1 restant / 1 P2 / 1 P3 / 3 Info**
