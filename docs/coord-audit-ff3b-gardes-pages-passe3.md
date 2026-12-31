# Vérification post-fix LECTURE SEULE — gardes de rôle des pages (3ᵉ passe) — 2026-12-31

Mission de sous-agent : 3ᵉ revue post-fix des 6 pages « zéro garde » classées P1 par
ff3b, après livraison des correctifs `774c345` (diff réel T-083F, marqueur `8c50c9c`),
`d6887ff` (T-083E), `6e0eb3d` (T-088 idSchema), `cdfdead` (T-083H), `af9d9c6` (T-084V1).
**Aucune ligne de code écrite, aucun npm/test, aucun fichier modifié hors ce livrable.**

## 1. Périmètre

**Cibles vérifiées (lecture intégrale, 6 fichiers) :**

- `src/app/utilisateurs/page.tsx` (68 l.)
- `src/app/utilisateurs/[id]/page.tsx` (63 l.)
- `src/app/echanges/page.tsx` (66 l.)
- `src/app/echanges/nouveau/page.tsx` (39 l.)
- `src/app/adherents/nouveau/page.tsx` (35 l.)
- `src/app/consentements/page.tsx` (69 l.)

**Contexte lu (lecture seule) :** `src/lib/autorisation.ts` (MATRICE complète :
`utilisateurs:119-121` admin seul ; `echanges:109-112` admin+gestionnaire ;
`adherents:75-79` ; `consentements:113-116` ; `contacts:44-47`), `docs/lock-*.md`
(locks couvrants), rapports de dédup `docs/coord-audit-ff3b-gardes-pages-postfix.md`
(passe 1) et `docs/coord-audit-ff3b-gardes-pages-postfix-2.md` (passe 2), `git status`
/ `git log` / `git branch`.

**Interdits respectés** : aucun écriture de code, aucun `npm`/`npx`/test, zones
`contacts|documents|prospection|support|sav|webhooks|vitrine|store|finance lot25`,
`src/app/layout.tsx`, `src/lib/auth.ts` non modifiés, WIP untracked
`src/app/whatsapp-groupes/nouveau-groupe-form.tsx` non touché. Fichier writable :
uniquement ce livrable.

## 2. Étape 0 — mémoire, arbre, locks

- **Mémoire** : `wmic OS get FreePhysicalMemory /Value` → **`FreePhysicalMemory=7320044`** (≈ 7,0 Go libres) — anti-conflit OK (R2).
- **`git status --porcelain -- <les 6 chemins>`** → **vide (0 entrée)** : arbre propre, aucun WIP chaud, aucun fix en cours.
- **Branche** : `phase-2-conception-design` (conforme à la règle R8).
- **Locks couvrants** (grep `docs/lock-*.md`, règle « ligne `locké` suivie d'une ligne `libéré` plus bas = libéré » appliquée) :

  | Lock | Cibles couvrant le périmètre | Statut constaté |
  |---|---|---|
  | `docs/lock-t083e-utilisateurs-garde.md` | `utilisateurs/page.tsx`, `utilisateurs/[id]/page.tsx` (`:5`) | **libéré** (`:6`, `:9`, livré `d6887ff`) |
  | `docs/lock-t088-idSchema-consolidation.md` | `utilisateurs/[id]/page.tsx` (`:13`) | **libéré** (`:9`, livré `6e0eb3d`) |
  | `docs/lock-t083h-artistes-echanges-garde.md` | `echanges/page.tsx`, `echanges/nouveau/page.tsx` (`:12,14`) | **libéré** (`:6`, `:7`, livré `cdfdead`) |
  | `docs/lock-t083f-adherents-consentements-garde.md` | `adherents/nouveau/page.tsx`, `consentements/page.tsx` (`:18,19`) | **libéré** (`:6`, `:8-14`, marqueur `8c50c9c`, diff embarqué `774c345`) |
  | `docs/lock-audit-4b17-page-echanges-liste.md` | `echanges/page.tsx` (`:5`) | **libéré** (`:8`) |
  | `docs/lock-audit-4b17-page-adherents-nouveau.md` | `adherents/nouveau/page.tsx` (`:5`) | **libéré** (`:7`) |
  | `docs/lock-t084v1-echanges.md` | `echanges/[id]/page.tsx` + formulaire (hors périmètre strict) | **libéré** (`:13`, livré `af9d9c6`) |

  → **0 lock actif sur les 6 cibles : pas de STOP.** (Le STOP de la passe 2, fondé sur
  `lock-t083f` encore `locké` + fichiers staged, est levé : lock libéré, fichiers committés.)

## 3. Tableau des verdicts par page

Contrôle pour chaque page : (a) garde `cookies()` → `verifierJetonSession` →
`estAutorise(...)` → `redirect("/")` ; (b) position **avant le premier `db.`** ;
(c) conformité à la MATRICE ; (d) `idSchema` sur `[id]`.

| # | Page | Garde présente ? | Position vs 1ᵉʳ `db.` | Conforme MATRICE ? | **Verdict** | Preuve (imports / garde / 1ᵉʳ `db.`) | Commit fix |
|---|------|------------------|------------------------|--------------------|-------------|----------------------------------------|------------|
| 1 | `src/app/utilisateurs/page.tsx` | **Oui** — `estAutorise(role,"utilisateurs","lecture")` `:22`, `redirect("/")` `:23` | garde `:17-24` **avant** `db.select` `:26` | **Oui** — MATRICE `utilisateurs` = admin seul (`autorisation.ts:119-121`), deny-by-default pour tous les autres rôles | **GARDE AJOUTÉE** | imports auth `:2,3,7,8` ; garde `:17-24` ; 1ᵉʳ `db.` `:26` | `d6887ff` |
| 2 | `src/app/utilisateurs/[id]/page.tsx` | **Oui** — idem `:31-33` + **`idSchema.safeParse(id)` → `notFound()` `:35-37`** | garde `:26-33` et `idSchema` `:35-37` **avant** `db.select` `:39` | **Oui** (admin seul) + uuid validé (T-088) | **GARDE AJOUTÉE** | imports auth `:2,3,6,7,8` (`idSchema` `:8`) ; garde `:26-37` ; 1ᵉʳ `db.` `:39` | `d6887ff` + `6e0eb3d` |
| 3 | `src/app/echanges/page.tsx` | **Oui** — `estAutorise(role,"echanges","lecture")` `:22`, `redirect("/")` `:23` | garde `:17-24` **avant** `db.select` `:26` | **Oui** — MATRICE `echanges` = admin+gestionnaire (`autorisation.ts:109-112`) | **GARDE AJOUTÉE** | imports auth `:2,3,7,8` ; garde `:17-24` ; 1ᵉʳ `db.` `:26` | `cdfdead` |
| 4 | `src/app/echanges/nouveau/page.tsx` | **Oui** — double contrôle `:21-27` : `echanges/ecriture` **et** `contacts/lecture` (annuaire PII chargé `:29-31`) | garde `:16-27` **avant** `db.select` `:29` | **Oui** — `ecriture` echanges et `lecture` contacts = admin+gestionnaire (`:109-112` + `:44-47`, mêmes rôles) | **GARDE AJOUTÉE** | imports auth `:1,2,5,6` ; garde `:16-27` ; 1ᵉʳ `db.` `:29` | `cdfdead` |
| 5 | `src/app/adherents/nouveau/page.tsx` | **Oui** — `estAutorise(role,"adherents","ecriture")` `:21`, `redirect("/")` `:22` | garde `:16-23` **avant** `db.select` `:25` | **Oui** — `adherents/ecriture` = admin+gestionnaire (`autorisation.ts:75-79` ; `pilotage` n'a que `lecture` → redirigé) | **GARDE AJOUTÉE** | imports auth `:1,2,5,6` ; garde `:16-23` ; 1ᵉʳ `db.` `:25` | `774c345` (diff T-083F, marqueur `8c50c9c`) |
| 6 | `src/app/consentements/page.tsx` | **Oui** — `estAutorise(role,"consentements","lecture")` `:24`, `redirect("/")` `:26` | garde `:17-27` **avant** `db.select` `:29` | **Oui** — MATRICE `consentements` = admin+gestionnaire (`autorisation.ts:113-116`), `mc`/`pilotage`/`artiste`/`editeur` exclus | **GARDE AJOUTÉE** | imports auth `:2,3,7,8` ; garde `:17-27` ; 1ᵉʳ `db.` `:29` | `774c345` (diff T-083F, marqueur `8c50c9c`) |

**Résumé : 6/6 GARDE AJOUTÉE — 0 PARTIELLE, 0 TOUJOURS ABSENTE.**
Les 8 P1 des passes 1 et 2 concernant ces 6 pages (P1-1..P1-4, P1-7, P1-8) sont **soldés** ;
P1-5/P1-6 (`whatsapp-groupes`, hors périmètre de cette passe) restent non évalués (voir I-27).

## 4. Constats restants

### P1 (bloquants — 0 restant sur ce périmètre)

Aucun. Les 6 pages ont une garde serveur placée avant tout accès DB, conforme à la
MATRICE, et `[id]` valide l'uuid via `idSchema`. Les P1 des passes 1/2 sur ces cibles
sont soldés par cette inspection (dédup : ne pas les recompter).

### P2 (1 restant)

| ID | Cible | Constat | État |
|----|-------|---------|------|
| **P2-1** | `echanges/page.tsx:26-36` + `echanges/nouveau/page.tsx:29-31` | Aucun filtre « portefeuille » (RLS responsable) : un `gestionnaire` hors portefeuille lira tout l'historique des échanges et l'intégralité de l'annuaire (motif A3/Q40, hérité passe 1) | **Toujours ouvert** (réconfirmé à la lecture) |

- **P2-2** (passe 1 : formulaire présenté à des rôles qui ne peuvent écrire) → **SOLDÉ au
  niveau page** : `echanges/nouveau` redirige désormais tout rôle sans `ecriture` (`:21-27`)
  ; seuls admin/gestionnaire atteignent le formulaire et les deux peuvent écrire. Le
  détail UX « 403 non distingué » reste dans `echange-form.tsx` (hors périmètre), reclassé
  en Info (I-32).
- **P2-3** (`utilisateurs/nouveau/page.tsx`, passe 1) → **hors des 6 cibles**, non
  réévalué ici, reste porté par le rapport de passe 1 (I-30).

### P3 (7 restant — tous hérités passe 1, réconfirmés ou étendus)

| ID | Cible | Constat |
|----|-------|---------|
| **P3-1** | `echanges/page.tsx:26-36` | Liste non bornée (aucun `limit`, aucune pagination). |
| **P3-2** | `echanges/page.tsx:4 vs 26-36, 42-63` | Colonne `date` sélectionnée (`desc(echanges.date)`) mais jamais rendue → ordre chronologique invisible. |
| **P3-3** | `echanges/nouveau/page.tsx:29-31` **et** `adherents/nouveau/page.tsx:25-27` | Aucun `orderBy` sur le `<select>` contacts → ordre arbitraire (asymétrie étendue à `adherents/nouveau` cette passe). |
| **P3-4** | `echanges/page.tsx:50-63` | Aucun état vide (`tbody` vide si 0 ligne). |
| **P3-5** | `echanges/page.tsx:59` | `resume` (2000 c. max) affiché sans troncature ni `title`. |
| **P3-6** | `autorisation.ts:223-225` vs `:109-112`/`:44-47` | Commentaire toujours auto-contradictoire : « pilotage en lecture seule comme pour echanges/contacts » alors que la MATRICE ne lui accorde aucun droit sur `echanges`/`consentements`... ni sur `contacts`. Sans effet sur les gardes (elles appellent `estAutorise`, pas de liste de rôles codée en dur) — commentaire à corriger. |
| **P3-7** | `utilisateurs/page.tsx:10` + `utilisateurs/[id]/page.tsx:11` | Pas d'en-tête `Cache-Control: no-store` sur des pages PII (seulement `force-dynamic`). |

### Info (11 — I-23 à I-33)

- **I-23** Étape 0 : mémoire `7 320 044` Ko libres, `git status` des 6 chemins **vide**,
  0 lock actif, branche `phase-2-conception-design` (R2/R8 satisfaits).
- **I-24** Locks couvrants tous **libérés** : `lock-t083e` (`:6`, `d6887ff`), `lock-t088`
  (`:9`, `6e0eb3d`), `lock-t083h` (`:6`, `cdfdead`), `lock-t083f` (`:6`, `8c50c9c` /
  `774c345`), `lock-audit-4b17-page-echanges-liste` (`:8`), `lock-audit-4b17-page-adherents-nouveau`
  (`:7`), `lock-t084v1-echanges` (`:13`, `af9d9c6`) → **le STOP de la passe 2 est levé**.
- **I-25** Commits de fix identifiables par page : `d6887ff` (utilisateurs ×2),
  `6e0eb3d` (idSchema `[id]`), `cdfdead` (echanges ×2), `774c345` portant le diff
  T-083F des 6 fichiers dont `adherents/nouveau` + `consentements/page` (marqueur vide
  `8c50c9c`, cf. lock t083f `:10-14`).
- **I-26** Dédup passe 2 : P1-7 (`consentements/page`) et P1-8 (`adherents/nouveau`)
  **soldés ici** ; les verdicts « NON ÉVALUÉE — STOP » de la passe 2 ne sont plus
  d'actualité mais restent historiquement comptés là-bas (aucun re-comptage).
- **I-27** P1-5/P1-6 (`whatsapp-groupes/page.tsx` et `[id]/page.tsx`, passe 2) : **hors
  périmètre de cette passe**, toujours non évalués — confirmation visuelle toujours
  requise (lock t083g libéré, commit `17e1b38` déclare la garde, non revérifié).
- **I-28** `adherents/nouveau` ne vérifie **pas** explicitement `contacts/lecture` alors
  qu'il charge l'annuaire (`:25-27`), asymétrie avec `echanges/nouveau` (`:24`) — sans
  impact car les jeux de rôles (`adherents/ecriture` et `contacts/lecture` = admin +
  gestionnaire) sont identiques ; à harmoniser si la MATRICE diverge un jour.
- **I-29** Contexte hérité **non relu** dans cette passe : `src/proxy.ts` (session exigée
  hors `CHEMINS_PUBLICS`, RBAC centralisé limité à `/api/*`) et patrons
  `pilotage/page.tsx:63-77` / `erreurs/page.tsx:14-22` — repris tels quels des passes 1/2.
- **I-30** `utilisateurs/nouveau/page.tsx` (P2-3 passe 1) : hors des 6 cibles, non
  réévalué ici.
- **I-31** Anti-double-comptage : les verdicts des passes 1 (P1-1..P1-4, 4 TOUJOURS
  ABSENTE) et 2 (P1-5..P1-8) restent la propriété de leurs rapports ; cette passe ne
  fait que **soldé** les 6 concernant ses cibles sans ajouter de ligne P1.
- **I-32** Reste UX dégagé de P2-2 : `echange-form.tsx` ne distingue toujours pas le 403
  de l'erreur réseau (message générique) — désormais inaccessible aux rôles non-écrivains
  via la page, donc cosmetique.
- **I-33** Le filtre `ne(role,"editeur")` (`utilisateurs/page.tsx:36`, `[id]/page.tsx:50`)
  reste un filtre d'affichage, pas une garde d'accès (la garde réelle est `:22`/`:31`) —
  hérité I-3 passe 1, sans objet en tant que faille.

## 5. Recommandations

1. **Clôturer les P1 de ce périmètre au registre** : P1-1..P1-4 (passe 1) et P1-7/P1-8
   (passe 2) → **corrigés**, preuves au tableau §3 ; ne pas les recompter.
2. **P1-5/P1-6 (`whatsapp-groupes`)** : déclencher la confirmation visuelle demandée en
   passe 2 (seul reliquat P1 ouvert de la série ff3b « gardes pages »).
3. **P2-1 (filtre portefeuille `echanges`)** : seul P2 restant du périmètre — arbitrage
   A3/Q40 à porter en chantier dédié (scope RLS, hors gardes de rôle).
4. **P3 opportunistes** : `orderBy` contacts (`P3-3`, 2 pages), bornage de la liste
   `echanges` (`P3-1`), état vide, troncature `resume`, rendu de `date`,
   `Cache-Control: no-store`, correction du commentaire `autorisation.ts:223-225` (`P3-6`).
5. **Harmonisation** : aligner `adherents/nouveau` sur le double contrôle
   `adherents/ecriture` + `contacts/lecture` de `echanges/nouveau` (I-28) si évolution
   future de la MATRICE.
6. **Voie structurelle (héritée)** : helper partagé `verifierGardePage(...)` ou extension
   du contrôle de rôle aux préfixes de pages dans `src/proxy.ts` — les 6 gardes sont
   aujourd'hui des recopies conformes du patron, avec un risque d'oubli sur les prochaines
   pages (`consentements/nouveau`, `retours-utilisateurs`, …).

---

**Décompte final : 0 P1 restant / 1 P2 / 7 P3 / 11 Info.**
