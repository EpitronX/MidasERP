# Audit P1 LECTURE SEULE — `src/app/artistes/page.tsx`

**Agent** : ff3b (session déléguée) — **Date** : 2026-12-30 — **Nature** : LECTURE SEULE (0 correctif, 0 npm, 0 commit)
**Mémoire au lancement** : `wmic OS get FreePhysicalMemory /Value` → `FreePhysicalMemory=8621632` (**8 621 632 KB** libres).
**Seul fichier écrit** : le présent rapport.

---

## 1. Périmètre

**Audité (lecture seule, intégralement) :**
- `src/app/artistes/page.tsx` — 34 lignes, lu en entier.

**Contexte de preuve (lecture seule) :**
- `src/proxy.ts` (106 lignes, intégral) : `CHEMINS_PUBLICS`, contrôle de session `:81-91`, filet RBAC `:96-99`.
- `src/lib/autorisation.ts` : `MATRICE.artistes` (`:40-43`).
- `src/lib/rls.ts` (51 lignes, intégral) : `ROLES_FILTRES`, `clauseResponsable`, `accesAutorise`.
- `src/app/pilotage/page.tsx:55-94` : patron de garde de rôle (`:64-77`).
- `src/app/api/artistes/route.ts` (32 lignes, intégral) : API homologue.
- `src/db/schema-metier.ts:73-95` : table `artistes` (colonnes chargées vs rendues).
- `docs/coord-audit-ff3b-artistes.md` (arbitrage API artistes, intégral), `docs/coord-audit-ff3b-barre-navigation.md:29`.

**Zones interdites respectées** : `src/app/artistes/[id]/page.tsx` **non ouvert**, `src/lib/auth.ts` **non ouvert**, zones `contacts|documents|prospection|support|sav|webhooks|vitrine|store` non ouvertes, `src/app/layout.tsx` non ouvert. Aucun autre fichier modifié.

---

## 2. Constats

### P1

- **P1-1 — Aucune garde de rôle dans la page : bypass de la MATRICE `artistes` par URL directe (front/API incohérent, exploitable aujourd'hui).**
  - **Preuves** : `src/app/artistes/page.tsx:1-3` — les seuls imports sont `next/link`, `@/db`, `@/db/schema-metier` : **aucun** `obtenirSession` / `verifierJetonSession` / `estAutorise` / `redirect` nulle part dans le fichier (`:7` en tête du composant : directement `db.select().from(artistes)` à `:8`).
  - `src/proxy.ts:81-91` : le proxy n'exige que la **présence** d'une session (`if (!session)` → redirect `/login`), **jamais le rôle** ; `verifierRbacCentralise` n'est appelé que si `pathname.startsWith("/api/")` (`:96-99`) → **zéro contrôle de rôle sur les pages RSC** (règle E06, constatée ici).
  - `src/lib/autorisation.ts:40-43` : `MATRICE.artistes` = `administrateur` + `gestionnaire` **seuls** → deny-by-default : `mc`, `artiste`, `pilotage`, `editeur` reçoivent **403** sur `GET /api/artistes` (`api/artistes/route.ts:10-11`) mais lisent la même liste en tapant `/artistes` dans la barre d'URL.
  - **Chaîne d'exploitation** : un `artiste` (qui, par conception, n'a accès qu'à *ses* données via `/api/moi/*`) ouvre `/artistes` → liste complète des **noms** + **statuts sociaux** (`:25,27`) + **UUID** distribués en href (`:25`) → chaque UUID ouvre `/artistes/<id>`, dont la fiche expose email / téléphone / justificatif (constat eaa3 C1/C2 sur `[id]`). Le seul filet est le masquage du lien dans `barre-navigation.tsx` — un confort UI, pas une frontière.
  - **Recommandation** : garde serveur en tête, au patron `src/app/pilotage/page.tsx:64-77` (`cookies()` → `verifierJetonSession` → test `estAutorise(session.role, "artistes", "lecture")` → `redirect("/")`), avant tout accès à la DB.

### P2

- **P2-1 — Requête sans projection : 4 colonnes PII/techniques chargées pour 3 champs affichés (surcharge + minimisation RGPD).**
  - **Preuves** : `src/app/artistes/page.tsx:8` → `db.select().from(artistes)` = `SELECT *` sur les 11 colonnes (`src/db/schema-metier.ts:73-95`), alors que le rendu n'utilise que `id` (`:23,25`), `nom` (`:25`), `statutSocial` (`:27`). Sont donc chargées **inutilement** : `email`, `telephone`, `justificatifStatut`, `responsableId`, `langue`, `createdAt`, `version`.
  - **Hypothèse « RSC payload exposé » VÉRIFIÉE = NON sur ce fichier** : le composant ne transmet aucun objet à un client component (HTML statique pur, aucun `useState`/props) → le flight React ne sérialise que l'arbre JSX rendu, c.-à-d. `id`/`nom`/`statutSocial` uniquement. **Aucune PII supplémentaire n'atteint le navigateur ici** (contrairement à `artistes/[id]/page.tsx`, où l'objet complet est passé à `ArtisteForm` — eaa3 C2). Le défaut reste réel : mémoire de process + round-trip DB à chaque rendu (`force-dynamic`, `:5`), violation du principe de minimisation (RGPD art. 5.1.e) et **risque latent** — toute colonne ajoutée au JSX plus tard fuira sans revue de sécurité.
  - **Recommandation** : projection Drizzle `db.select({ id: artistes.id, nom: artistes.nom, statutSocial: artistes.statutSocial }).from(artistes)`.

- **P2-2 — `clauseResponsable` absente : un gestionnaire voit le portefeuille de ses collègues (incohérence UI/API exploitable).**
  - **Preuves** : `page.tsx:8` — aucun `.where(...)` ; alors que l'API homologue applique `.where(clauseResponsable(obtenirSession(request), artistes.responsableId))` (`api/artistes/route.ts:16`).
  - `src/lib/rls.ts:18` : `ROLES_FILTRES = {"gestionnaire","mc"}` → côté API, un gestionnaire ne voit que les lignes `responsable_id` NULL ou les siennes (`rls.ts:31-37`) ; côté page, il voit **toutes** les lignes, y compris celles assignées à un autre gestionnaire (commentaire de colonne explicite : « renseigné = visible seulement par ce gestionnaire », `schema-metier.ts:80-84`).
  - **Pourquoi P2 et non P1** : ici — contrairement à la DELETE neutralisée par l'arbitrage `coord-audit-ff3b-artistes.md` §2C — l'intersection {rôles filtrés} ∩ {droit `artistes:lecture`} est **non vide** (`gestionnaire` figure aux deux) : le contournement est réellement atteignable aujourd'hui par un rôle autorisé. Mais l'impact borné (PII = nom + statut social, acteur déjà habilité à la table, pas de vue hors périmètre d'administration) motive le P2. **7k2m a classé ce même fait en P1** (`7k2m-report.md:99`, P1-3) : divergence de gré assumée, cf. §5.

### P3

- **P3-1 — Table entière sans `limit` ni `orderBy` à chaque rendu.**
  - **Preuves** : `page.tsx:5` (`force-dynamic` = requête à chaque navigation) + `page.tsx:8` (aucune borne, aucun tri) sur une table sans pagination ; l'ordre d'affichage est laissé au hasard du plan PG (lignes qui « sautent » entre deux rendus), coût proportionnel au nombre d'artistes alors que seules 2 colonnes sont affichées.
  - **Recommandation** : `orderBy(asc(artistes.nom))` + `.limit(...)` (pagination ultérieure si croissance).

### Info

- **I-1** — **Correction d'une hypothèse** : la surcharge P2-1 n'est **pas** une fuite RSC vers le client sur ce fichier (payload = champs rendus seulement) ; le défaut est serveur + latent, pas une exposition active.
- **I-2** — **Conventions respectées** : Server Component `async` (`:7`), `export const dynamic = "force-dynamic"` (`:5`), code/UI en français, `key` = UUID stable (`:23`), échappement React par défaut (0 `dangerouslySetInnerHTML`), 0 variable d'env, 0 stack, 0 en-tête réseau.
- **I-3** — **Lien « Nouvel artiste » rendu sans condition de droit** (`:13`) : visible pour les 6 rôles alors que `POST /api/artistes` n'accepte que `administrateur`/`gestionnaire` (`route.ts:21-22`, `autorisation.ts:40-43`) → 4 des 6 rôles se voient proposer une action que l'API refusera (403). La page cible n'a pas été ouverte (hors périmètre) : aucun fait affirmé sur elle.
- **I-4** — **Double filet API uniquement** : `src/lib/rbac-middleware.ts:19` couvre `/api/artistes` (confirmé par l'arbitrage ff3b) → la page est le **seul** maillon sans contrôle de rôle de la chaîne, ce qui renforce le P1-1.
- **I-5** — **Anti-conflit (voir §3)** : aucun lock actif sur ce fichier, arbre `src/app/artistes` git propre, aucune tâche `EN_COURS` sur la famille.

---

## 3. Preuves anti-conflit (rejouées)

| Contrôle | Résultat |
|---|---|
| Mémoire au lancement | `FreePhysicalMemory=8621632` → **8 621 632 KB** libres |
| Grep `artistes` dans `docs/lock-*.md` (formats `locké`/`locke`/`libéré`) | 4 correspondances : `lock-audit-c411-artistes-route.md` (cible = **API** `route.ts`, statut **libéré** 18:35), `lock-audit-3ouu-cotisations-route.md:19` (renvoi vers `lock-audit-v0hf-artistes-id` — **fichier inexistant**, glob `docs/lock*artistes*` → 1 seul résultat), `lock-rapport-bus-horodatages-20261230.md:47` (même lock libéré). **Aucun lock ne couvre `src/app/artistes/page.tsx`.** |
| `git status --porcelain -- src/app/artistes` | **vide** (aucune modification, aucun untracked dans la famille ; `git log` → `d59a10f feat: CRUD Lieux, Artistes, Contacts`) — le working tree sale est ailleurs (layout/docs), hors périmètre |
| `docs/coord-tasks.md` — tâche `EN_COURS` sur la famille | **aucune** ; seul `:220` cite `artistes` : « famille NON auditéee car lockée au moment des vagues » → **statut obsolète** (7k2m + eaa3 l'ont couverte partiellement, cf. §5) |

---

## 4. Points forts

- **Fichier minimal et lisible** : 34 lignes, 3 imports, aucune logique superflue — la structure Server Component `async` est conforme aux conventions AGENTS.md.
- **Aucune donnée sensible dans le HTML rendu** : ni email, ni téléphone, ni justificatif, ni `responsableId` ne sortent du serveur (cf. I-1) — la page est *moins* exposante que sa cousine `[id]`.
- **`key` = UUID** (`:23`) : identifiant stable, pas d'index numériques fragiles.
- **`force-dynamic`** (`:5`) : pas de rendu statique figé sur des données métier changeantes.
- **Échappement React** par défaut sur `nom`/`statutSocial` : 0 XSS stockée possible via ces champs (pas de `dangerouslySetInnerHTML`).
- **Lien de navigation cohérent** avec la structure de routes (`/artistes/nouveau`, `/artistes/<uuid>`).

---

## 5. Déduplication vs eaa3 / 7k2m (et autres)

| Point | Déjà noté ? | Source | Décision |
|---|---|---|---|
| **P1-1** (pas de garde de rôle, UUID distribués) | **OUI, partiellement** | `docs/coord-20261230-160415-eaa3-report.md:300` — « `src/app/artistes/page.tsx:8,25` : la page liste **distribue les UUID sans garde** → chaîne IDOR complète » (intégré à son C2 P1) ; `docs/coord-audit-ff3b-barre-navigation.md:29` cite `artistes/page.tsx:7-8` en exemple de page sans RBAC | Constat **confirmé** ; le décompte par rôle (mc/artiste/pilotage/editeur vs MATRICE `:40-43` + proxy `:96`) n'avait pas été formalisé pour **cette** page. **Ne pas recompter sans arbitrage** — le motif est déjà porté au transverse (`docs/conflits.md` #31, #455 « PREFIXES_PAGES ~70 pages »). |
| **P2-2** (`clauseResponsable` absente) | **OUI** | `docs/coord-coord-20261230-160428-7k2m-report.md:99` — P1-3 : « `src/app/artistes/page.tsx:8` … lectures DB sans `clauseResponsable`/`accesAutorise` » | **Dédupliqué** : même fait, **gré P2 ici vs P1 chez 7k2m** — divergence explicitée en P2-2 (rôle autorisé mais PII bornée). Aussi couvert par `conflits.md` #372 (« réutiliser `clauseResponsable` dans pages contacts, **artistes**, evenements »). |
| **P2-1** (surcharge de colonnes sur la **liste**) | **NON trouvé** pour ce fichier | eaa3:299 traite la fiche `[id]` (passage à `ArtisteForm`), pas la liste ; 7k2m P1-3 ne parle que de RLS | **Nouveau** (calibré P2 car non sérialisé côté client — cf. I-1). |
| **P3-1** (bornes/tri) | **NON trouvé** dans eaa3/7k2m sur ce fichier | — | **Nouveau.** |

**Réponse à la consigne** : **oui, eaa3 et 7k2m ont déjà noté le cœur du dossier** (garde + RLS sur `page.tsx`) ; ce rapport **confirme** ces deux points sur le code actuel, apporte le dénombrement par rôle (P1-1), la calibration divergente sur le RLS (P2-2) et **2 constats réellement nouveaux** (P2-1, P3-1).

---

## 6. Recommandations (patron `pilotage/page.tsx:64-77`)

Aucun correctif appliqué ici (lecture seule). Texte proposé pour le GO chantier artistes :

1. **Garde de rôle en tête de `ArtistesPage`** (avant `db.select`, exactement le patron `pilotage/page.tsx:64-77` — ou le helper `estAutorise` + `redirect("/login")` de `erreurs/page.tsx:16-22`) : `const session = verifierJetonSession(magasinCookies.get("session")?.value ?? ""); if (!session || !estAutorise(session.role, "artistes", "lecture")) redirect("/");` → ferme le P1-1 pour les 4 rôles déboutés.
2. **Projection minimale** : `select({ id, nom, statutSocial })` → ferme le P2-1 (+ `orderBy`/`limit` → P3-1).
3. **`clauseResponsable(session, artistes.responsableId)` dans le `.where()`** → aligne la page sur `api/artistes/route.ts:16` et ferme le P2-2 (cohérence UI/API).
4. **Regrouper sous le GO déjà ouvert** : `docs/conflits.md` #31 (famille « pages sans garde de rôle »), #372 (`clauseResponsable` dans les pages) et les correctifs eaa3 C2 sur `[id]` — **1 fichier = 1 agent** (R4), la famille `artistes/page.tsx` + `artistes/[id]/page.tsx` peut partir en 2 agents parallèles sans chevauchement de fichier.
5. **Process** : corriger `docs/coord-tasks.md:220` (« `artistes` non auditéee » → audité partiellement) lors de la prochaine synchronisation locks/tâches (conflit #23).

---

**Bilan : 1 P1 / 2 P2 / 1 P3 / 5 Info.**
