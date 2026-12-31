# Vérification post-fix LECTURE SEULE — gardes de rôle des pages (2ᵉ passe) — 2026-12-31

Mission de sous-agent : revérifier si les 4 P1 « zéro garde » soulevés par ff3b
(`docs/coord-audit-ff3b-page-utilisateurs.md`, `docs/coord-audit-ff3b-echanges-pages.md`)
ont été corrigés depuis. **Aucune ligne de code écrite, aucun npm/test, aucun fichier
modifié hors ce livrable.**

## 1. Périmètre

**Cibles vérifiées (lecture intégrale, 4 fichiers) :**

- `src/app/utilisateurs/page.tsx` (51 l.)
- `src/app/utilisateurs/[id]/page.tsx` (40 l.)
- `src/app/echanges/page.tsx` (49 l.)
- `src/app/echanges/nouveau/page.tsx` (18 l.)

**Contexte lu (lecture seule) :** `src/lib/autorisation.ts` (MATRICE `echanges:109-112`,
`utilisateurs:117-121`), `src/app/pilotage/page.tsx:1-90` (patron de garde `:63-77`),
`src/app/erreurs/page.tsx:1-40` (variante `:14-22`), `src/proxy.ts` (intégral).

**Hors périmètre / interdits respectés** : aucun écriture de code, aucun `npm`/`npx`/test,
zones `contacts|documents|prospection|support|sav|webhooks|vitrine|store|finance lot25`,
`src/app/layout.tsx`, `src/lib/auth.ts` non lus. Fichiers writable : uniquement ce livrable.
`src/app/utilisateurs/nouveau/page.tsx` et `src/app/echanges/[id]/page.tsx` non lus
(4 pages assignées strictes).

## 2. Étape 0 — état de l'arbre et des locks

- **Mémoire** : `wmic OS get FreePhysicalMemory /Value` → **`FreePhysicalMemory=8397468`** (≈ 8,0 Go libres) — anti-conflit OK.
- **`git status --porcelain -- src/app/utilisateurs src/app/echanges`** → **vide (0 entrée)** : aucun WIP concurrent, donc **pas de fix en cours** sur les 4 fichiers.
- **Locks couvrants** (grep `docs/lock-*.md`) :
  - `docs/lock-audit-4b17-page-echanges-liste.md:5` cible `src/app/echanges/page.tsx` → **`:8 statut: libéré`** ;
  - `docs/lock-audit-4b17-page-echanges-id.md` cible `[id]` (hors périmètre) → libéré ;
  - locks `locké` en re-scan (`lock-drizzle`, `lock-t024`, `lock-t025`, `lock-t055`, `lock-t056`, `lock-champversion-*` dont `echange-form.tsx`, `lock-p1-support-pages-garde`, `lock-p1-finance-pages-garde`, `lock-audit-4b17-page-billets-nouveau`, `lock-coord-git`…) : **aucun ne cite les 4 fichiers** (grep `echanges/nouveau|utilisateurs/\[id\]` → 0).
  - → **0 lock actif sur le périmètre : pas de STOP.**
- **Branche** : `phase-2-conception-design` (conforme à la règle R8).
- **`git log --oneline -10 -- <les 4 chemins>`** :
  ```
  a9934a8 Intégrer OpenReplay (analyse UX auto-hébergée) et masquage RGPD
  52e9745 feat: suivi d'erreurs applicatif (compte editeur dédié)
  cc4d8c9 feat: gestion des comptes utilisateurs dans l'application
  d9113f1 feat: interfaces pour les 9 tables métier restantes
  ```
  → **aucun commit de correctif de garde** sur ces chemins (derniers commits = features ;
  l'audit `d7b3def`/`be119aa` ne touche que des docs). Les gardes `pilotage`/`erreurs`
  existent bien dans l'arbre (patron `pilotage/page.tsx:64-77`, `erreurs/page.tsx:14-22`
  présents), donc **le patron est applicable mais n'a pas été propagé ici**.

## 3. Tableau des verdicts par page

Contrôle identique pour les 4 pages : (a) présence de `verifierJetonSession` / `estAutorise`
/ `redirect` / `cookies` **avant le premier `db.`** ; (b) conformité à la MATRICE
(`utilisateurs` = **administrateur seul**, `autorisation.ts:119-121` ; `echanges` =
**administrateur + gestionnaire**, `:109-112`).

| # | Page | Garde présente ? | Position vs 1ᵉʳ `db.` | Conforme MATRICE ? | **Verdict** | Preuve |
|---|------|------------------|------------------------|--------------------|-------------|--------|
| 1 | `src/app/utilisateurs/page.tsx` | **Non** — imports `:1-4` = `Link`, `ne`, `db`, `utilisateurs` (0 import auth) ; 0 occurrence `cookies`/`verifierJetonSession`/`redirect` dans le fichier | `db.select` dès `:9`, **1ʳᵉ instruction du handler** (`:8-19`) | N/A (aucune garde) | **TOUJOURS ABSENTE** | `src/app/utilisateurs/page.tsx:1-4`, `:8-19` |
| 2 | `src/app/utilisateurs/[id]/page.tsx` | **Non** — imports `:1-5` sans auth ; `notFound()` (`:30-32`) n'est **pas** une garde (jamais atteint par un rôle non autorisé : il reçoit la donnée) | `db.select` dès `:16`, après `await params` (`:14`) mais **sans aucune vérification de session/rôle** | N/A | **TOUJOURS ABSENTE** | `src/app/utilisateurs/[id]/page.tsx:1-5`, `:16-28` |
| 3 | `src/app/echanges/page.tsx` | **Non** — imports `:1-4` sans auth | `db.select` dès `:9`, **1ʳᵉ instruction du handler** (`:8-19`) | N/A | **TOUJOURS ABSENTE** | `src/app/echanges/page.tsx:1-4`, `:8-19` |
| 4 | `src/app/echanges/nouveau/page.tsx` | **Non** — imports `:1-3` sans auth | `db.select({id,nom}).from(contacts)` dès `:8`, **1ʳᵉ instruction du handler** (`:7-10`) | N/A | **TOUJOURS ABSENTE** | `src/app/echanges/nouveau/page.tsx:1-3`, `:7-10` |

**Résumé : 4/4 pages toujours sans garde — 0 GARDE AJOUTÉE, 0 PARTIELLE, 4 TOUJOURS ABSENTE.**

**Niveau de protection réel constaté (inchangé depuis l'audit) :**

- `src/proxy.ts:81-91` exige une **session valide** pour tout chemin hors `CHEMINS_PUBLICS`
  → l'anonyme est redirigé vers `/login` : la faille n'est **pas** « sans session » mais
  « **sans rôle** ».
- `src/proxy.ts:96-99` : le filet RBAC centralisé (`verifierRbacCentralise`) ne s'applique
  que si `pathname.startsWith("/api/")` → **jamais exécuté pour une page**.
- Aucun `layout.tsx` dans `src/app/utilisateurs/` ni `src/app/echanges/` (glob = 0 sur les
  2 dossiers) → aucune garde de repli au niveau segment.
- Seule barrière restante : le lien masqué dans la barre de navigation (filtre client,
  cf. `docs/coord-audit-ff3b-page-utilisateurs.md` et `coord-audit-ff3b-echanges-pages.md`)
  — **contournée par saisie d'URL directe**.
- **Asymétrie page ↔ API toujours active** : `GET /api/utilisateurs` (admin seul) et
  `GET /api/echanges`, `GET /api/contacts` (admin + gestionnaire) refusent en 403 les
  rôles `mc`/`artiste`/`pilotage`/`editeur` qui, eux, **reçoivent la page rendue**.

## 4. Constats restants

### P1 (bloquants — 4 restant, tous hérités et réconfirmés)

| ID | Cible | Constat (réconfirmé 2026-12-31) |
|----|-------|--------------------------------|
| **P1-1** | `src/app/utilisateurs/page.tsx:1-4, 8-19, 35-46` | **Toujours zéro garde** : annuaire PII (`nom`, `email`, `role`, `actif`, tous comptes sauf `editeur` `:19`) rendu à **tout rôle connecté** en URL directe, alors que MATRICE `utilisateurs` = administrateur seul (`autorisation.ts:119-121`) et que l'API refuse en 403. |
| **P1-2** | `src/app/utilisateurs/[id]/page.tsx:16-37` | **Toujours zéro garde** sur la fiche : objet complet (`id, nom, email, role, actif, artisteId`) transmis au client `UtilisateurForm` (`:37`) → PII + lien artiste dans le payload RSC, accessible à tout rôle hors admin. |
| **P1-3** | `src/app/echanges/page.tsx:1-4, 8-19` | **Toujours zéro garde** : `contactNom` (join `contacts`, `:15`,`:38`) + `resume` (notes libres ≤ 2000 c., `:14`,`:42`) exposés à tout rôle connecté ; MATRICE `echanges` = admin + gestionnaire seuls (`autorisation.ts:109-112`). |
| **P1-4** | `src/app/echanges/nouveau/page.tsx:1-3, 7-10` | **Toujours zéro garde** : table `contacts` entière (`id`, `nom`) chargée avant tout contrôle et transmise au formulaire (`:15`) → annuaire PII complet pour `mc`/`artiste`/`pilotage`/`editeur` (MATRICE `contacts` = admin + gestionnaire). |

### P2 (3 restant)

| ID | Cible | Constat |
|----|-------|---------|
| **P2-1** | `echanges/page.tsx:9-19` + `echanges/nouveau/page.tsx:8-10` | Aucun filtre « portefeuille » (RLS responsable) : même après ajout de la garde, un `gestionnaire` hors portefeuille lira tout l'historique des échanges et l'intégralité de l'annuaire (motif A3/Q40 toujours ouvert). |
| **P2-2** | `echanges/page.tsx:24` + `nouveau/page.tsx:12-16` + `echange-form.tsx:29-44` | Formulaire d'écriture présenté à des rôles qui ne peuvent jamais écrire → erreur générique « Impossible d'enregistrer l'échange. » (403 non distingué). Écriture bien bloquée côté API (MATRICE + `verifierDroit` + RBAC), impact UX/diagnostic uniquement. |
| **P2-3** | `src/app/utilisateurs/nouveau/page.tsx` (audit ff3b, hors échantillon des 4 pages) | Formulaire `"use client"` rendu à tout rôle ; écriture réellement bloquée (`POST /api/utilisateurs` → admin seul) — pas de fuite PII. |

### P3 (7 restant)

| ID | Cible | Constat |
|----|-------|---------|
| **P3-1** | `echanges/page.tsx:9-19` | Liste non bornée (aucun `limit`, aucune pagination). |
| **P3-2** | `echanges/page.tsx:12,19 vs 26-44` | Colonne `date` sélectionnée/triée mais jamais rendue → ordre chronologique invisible. |
| **P3-3** | `echanges/nouveau/page.tsx:8-10` | Aucun `orderBy` sur le `<select>` contacts → ordre arbitraire. |
| **P3-4** | `echanges/page.tsx:34-45` | Aucun état vide (`tbody` vide si 0 ligne). |
| **P3-5** | `echanges/page.tsx:42` | `resume` (2000 c. max) affiché sans troncature ni `title`. |
| **P3-6** | `autorisation.ts:224-225` vs `:109-112`/`:44-47` | Commentaire auto-contradictoire : `pilotage` dit avoir la lecture « comme pour echanges/contacts » alors que la MATRICE ne lui accorde **aucun** droit sur `echanges`/`contacts` — **arbitrage requis avant d'écrire la liste des rôles de la garde** (corriger le commentaire OU ajouter `pilotage: ["lecture"]`). |
| **P3-7** | `utilisateurs/page.tsx:6` + `utilisateurs/[id]/page.tsx:7` | Pas d'en-tête `Cache-Control: no-store` sur des pages PII (seulement `force-dynamic`). |

### Info (14 — 12 réconfirmés, 2 hérités non re-contrôlés)

- **I-1** `src/proxy.ts` est le middleware Next (pas `src/middleware.ts`) — session exigée `:84-91`, RBAC limité à `/api/*` `:96-99` (**réconfirmé**).
- **I-2** Seule barrière actuelle sur les 4 pages = lien masqué côté client dans la nav (**réconfirmé indirectement** : 0 garde serveur dans les fichiers).
- **I-3** Le filtre `ne(role,"editeur")` (`utilisateurs/page.tsx:19`, `[id]/page.tsx:27`) est un filtre d'affichage, **pas** une garde d'accès (**réconfirmé**).
- **I-4** Aucun `layout.tsx` dans `src/app/utilisateurs/` ni `src/app/echanges/` (glob 0) → garde à porter par chaque `page.tsx` ou un helper commun (**réconfirmé**).
- **I-5** `data-openreplay-hidden` sur l'e-mail (`utilisateurs/page.tsx:42`) : masquage UX, sans effet autorisation (**réconfirmé**).
- **I-6** Anonyme bien bloqué par le proxy : sévérité = **bypass de rôle**, pas accès sans session (**réconfirmé**).
- **I-7** Écritures réelles déjà bloquées côté API sur les 4 pages (MATRICE + `verifierDroit` + RBAC) : les P1 sont des fuites de **lecture** (**réconfirmé** par la lecture de `autorisation.ts:109-121` + `proxy.ts:96-99`).
- **I-8** `force-dynamic` explicite sur les 4 pages → pas de PII générée au build (**réconfirmé** : `page.tsx:6`, `[id]/page.tsx:7`, `echanges/page.tsx:6`, `nouveau/page.tsx:5`).
- **I-9** Patron de garde conforme et disponible : `pilotage/page.tsx:63-77` (`cookies()` → `verifierJetonSession` → `redirect("/")` si rôle hors liste, **avant** tout `db.`) et variante `erreurs/page.tsx:14-22` (test de rôle strict) (**réconfirmé** par lecture des 2 fichiers).
- **I-10** 0 lock actif, 0 WIP sur le périmètre, mémoire 8 397 468 KB libres (**réconfirmé**, étape 0).
- **I-11** Aucun commit de fix sur les 4 chemins depuis les audits ff3b (`git log` = features uniquement) (**réconfirmé**).
- **I-12** Anti-conflit de décompte : les audits `7k2m` (Audits 111/113/116) et `4b17` ont aussi compté ces pages — décompte central conservé **tel que les audits ff3b** pour éviter le double-comptage (cf. `docs/coord-reconciliation-ledger-p1.md:247-248`, I02/I03).
- **I-13 / I-14** (hérités, non re-contrôlés dans cette passe : détails d'échappement React du rendu `resume`, et cohérence des décomptes avec les 16 pages rsc de l'audit global) — sans impact sur les verdicts.

## 5. Recommandations

1. **GO chantier à débloquer (4 P1)** : appliquer le patron `src/app/pilotage/page.tsx:63-77`
   en **première ligne** de chaque handler, **avant le premier `db.`** :
   - `utilisateurs/page.tsx` (insertion avant `:9`) et `utilisateurs/[id]/page.tsx`
     (avant `:16`) → `if (!session || session.role !== "administrateur") redirect("/")`
     (MATRICE `autorisation.ts:119-121`) ;
   - `echanges/page.tsx` (avant `:9`) et `echanges/nouveau/page.tsx` (avant `:8`) →
     `if (!session || !["administrateur","gestionnaire"].includes(session.role)) redirect("/")`
     (MATRICE `autorisation.ts:109-112`).
2. **Arbitrage P3-6 obligatoire avant d'écrire la liste des rôles d'`echanges`** :
   commenter `autorisation.ts:224-225` ou accorder `pilotage: ["lecture"]` — sinon la garde
   fige une contradiction.
3. **Voie structurelle privilégiée si le chantier est global** : extension du contrôle de
   rôle aux **préfixes de pages** dans `src/proxy.ts` (à côté de l'existant `:96-99`, en
   **complément** jamais en remplacement des gardes de page), ou helper partagé
   `verifierGardePage(roles)` réutilisant `verifierJetonSession` — un helper unique évite
   4 recopies divergentes et le risque d'oubli sur les prochaines pages (`nouveau`,
   `retours-utilisateurs`, etc.).
4. **Ensuite les P2** : filtre portefeuille (P2-1, motif A3/Q40) puis distinction 403 dans
   `echange-form.tsx:42-44` (P2-2) ; `utilisateurs/nouveau` (P2-3).
5. **P3 opportunistes** : bornage/pagination de la liste `echanges`, `orderBy` sur le
   select contacts, état vide, troncature de `resume`, affichage de `date`,
   `Cache-Control: no-store`.
6. **Re-vérification post-correctif** : rejouer ce protocole (grep garde + position avant
   le 1ᵉʳ `db.` + conformité MATRICE) ; un correctif partiel (garde sur 2 des 4 pages) doit
   être classé PARTIEL et non soldé.

---

**Décompte final : 4 P1 restant / 3 P2 / 7 P3 / 14 Info.**
