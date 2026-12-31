# Audit — `src/lib/devises.ts` (zone multi-devises, synthèse P1 v2 §3.2.8)

- **Agent** : sous-agent VAGUE A (audit lecture seule, GO accordé)
- **Modèle** : opencode-go/mimo-v2.6-flash · **Branche** : `phase-2-conception-design`
- **Date** : 2026-12-30
- **Mode** : AUDIT LECTURE SEULE — 0 modification fichier code, 0 commande npm, 0 commit

---

## 0. Gates préalables (R2 + contrôle locks)

- **GATE MÉMOIRE (R2)** : `wmic OS get FreePhysicalMemory /Value` → **8 266 660 KB** (> 1 300 000 KB requis) → **GO**.
- **Cible** : `src/lib/devises.ts` (existe, 29 lignes) ; `src/**/*devise*` → uniquement ce fichier (les autres occurrences « devise » sont des colonnes `devise`/`deviseReference` dans `schema-metier.ts`, `validation.ts`, routes store/config-initiale).
- **Scan locks** (`docs/lock-*.md`) :
  - Aucun lock ne cite `src/lib/devises.ts` (grep `devises?\.ts|src/lib/devises` sur `docs/lock-*.md` → 0 match).
  - Une seule occurrence « devise » dans les locks : `docs/lock-audit-c411-mouvements-route.md:12`, mais elle figure dans la section **Exclusions** (« finance/lot25 (… stripe, devises) ») ; cible du lock = `src/app/api/mouvements/route.ts`, **statut : libéré** (owner `coord-20261230-160431-c411`, horodatage 2026-12-30T18:10+01:00, abandonné 18:35+01:00) → **ne couvre pas la cible**.
  - Locks `statut: locké` recensés (t053b, t054, t051, t049, 4035-stripe-lib, v0hf-budget-id, etc.) : aucun ne vise `src/lib/devises.ts`.
  - **Verdict : aucun lock actif sur la cible → poursuite.** (Rien de forcé.)

---

## 1. FAITS (tous recoupés par `git show` / `git diff HEAD`, jamais par grep seul)

1. **Contenu de la lib** — `git show HEAD:src/lib/devises.ts` identique au worktree (2 exports) :
   - `tauxApplicableA(deviseCode, date)` → lookup SQL `taux_change` : taux le plus récent avec `dateEffet <= date`, renvoie `{ id, taux: string } | null` ;
   - `listerDevisesActives()` → `SELECT * FROM devises WHERE active = true`.
   - Historique : **1 seul commit** (`0e18c40 Ajoute onboarding, multi-devises, i18n interface et GED sur MinIO`), fichier non modifié depuis (worktree propre : `git status --porcelain -- src/lib/devises.ts src/lib/validation.ts` → vide au moment du constat).
2. **Aucun appelant** : grep `from "@/lib/devises"` → 0 ; `tauxApplicableA|listerDevisesActives` → uniquement les définitions (`src/lib/devises.ts:11,27`). **Rien dans `src/app/**`** (grep `tauxApplicableA|listerDevisesActives|tauxChange` sur `src/app` → 0 ; seule `deviseReference` apparaît, `src/app/api/configuration-initiale/entite/route.ts:47`).
3. **Aucune route ni UI multi-devises** : grep `devise` sur `src/**/*.ts` → colonnes de tables, Stripe `currency` (`pages-publiques/[id]/renouveler/route.ts:51`), store (`commandes`), config initiale. **Aucune écriture/lecture de `taux_change` en dehors de la lib.**
4. **Source du taux de change = table Postgres `taux_change`** (pas d'appel réseau, pas d'API externe) — `src/db/schema-metier.ts:238-248` + migration `drizzle/0029_mise_en_marche_onboarding_devises_i18n.sql:37-43` (`taux numeric NOT NULL`, **aucun CHECK `taux > 0`**), FK `devise_code → devises(code)` (ligne 74), seed `INSERT INTO "devises"` (ligne 77).
5. **Convention de précision du dépôt** : montants stockés en **entiers de centimes** côté store/tarifs (`prixMensuelCentimes`, `montantBrutCentimes`, `Math.round(x*100)` — `src/app/api/stripe/webhook/route.ts:103-111`, `store/proposer/page.tsx:55`) ; export FEC convertit le décimal `numeric` (string « entier,dd ») en **entiers de centimes** avant toute somme, explicitement pour éviter l'addition flottante (`src/lib/export-fec.ts:270-283`, commentaires lignes 270-273, usage lignes 247-253, équilibre `===` sur entiers ligne 265). Les colonnes financières `mouvements.montant`, `taux_change.taux` sont `numeric` → **string en TS, pas de flottant**.
6. **Tests existants** : `src/lib/onboarding-validation.test.ts:32-51` — 3 cas sur `tauxChangeSchema` (taux positif OK ; taux `0` refusé ; code « US » (longueur ≠ 3) refusé). **Aucun `src/lib/devises.test.ts`** (grep `devises.test` → 0).
7. **État git concurrent signalé** : au premier scan, `git status --porcelain` affichait `M src/lib/validation.ts` ; revérification immédiate → fichier **propre vs HEAD** (`git diff HEAD --stat -- src/lib/validation.ts` vide), et `tauxChangeSchema` identique entre `git show HEAD:` et le worktree. `src/db/schema-metier.ts` est modifié au worktree mais son diff (15+/5−) ne touche **que** `capacite` (T-041) et le `pgEnum profilOrganisation` — **blocs `devises`/`tauxChange`/`paiements`/`mouvements` inchangés** (recoupé `git diff -- src/db/schema-metier.ts`).

---

## 2. Constats

### P1 — Fail-open : retour `null` ambigu dans `tauxApplicableA` (devise inconnue ≠ 1:1 ≠ « aucun taux »)

- **Ligne exacte** : `src/lib/devises.ts:15` (`if (deviseCode === "EUR") return null;`) et `src/lib/devises.ts:24` (`return ligne ?? null;`).
- **Preuve `git show`** : `git show HEAD:src/lib/devises.ts` → contenu identique (extrait) :
  ```
  15:   if (deviseCode === "EUR") return null; // Devise de référence, taux 1:1 implicite.
  ...
  24:   return ligne ?? null;
  ```
- **Pourquoi P1** : trois situations renvoient le **même `null`** : (a) EUR = 1:1, (b) devise inconnue / inexistante dans `devises`, (c) devise valide mais **aucun taux** avec `dateEffet <= date`. Un appelant naïf interprétant `null` comme « pas de conversion nécessaire » applique **1:1 à la mauvaise devise** → perte/gain silencieux de montant, exactement le « fail-open = P1 » du cahier des charges. Aucun test (fact 6) ne fige le contrat.
- **Atténuation** : la lib est **non câblée** (fact 2) → aucun impact runtime aujourd'hui. Le P1 se réalise au premier branchement ; c'est le contrat d'interface qui doit être corrigé **avant** toute écriture de route.

### P2 — EUR codé en dur alors que la devise de référence est configurable

- **Lignes exactes** : `src/lib/devises.ts:15` (EUR 1:1 implicite) vs `src/db/schema-metier.ts:243-244` (« Taux pour convertir 1 unité de deviseCode vers la devise de **référence de l'entité** (EUR par défaut, cf. `parametresEntite`) ») et `schema-metier.ts:926-928` (`deviseReference` NOT NULL default « EUR », écrite via `src/app/api/configuration-initiale/entite/route.ts:47`, validée en `length(3)` seulement — `validation.ts:701`).
- **Preuve `git show`** : `git show HEAD:src/lib/devises.ts | Select-String "EUR"` → ligne 15 ci-dess ; `git show HEAD:src/db/schema-metier.ts | Select-String "devise_reference"` → `devise_reference: text("devise_reference").notNull().default("EUR")`.
- **Effet** : si l'entité fixe `deviseReference = "USD"`, la table de taux exprime des USD/devise-référence mais le code traite toujours EUR comme 1:1 et les taux ne sont plus dans le bon sens → **sens de conversion incohérent** (A→B vs B→A) selon la configuration. Aussi : `deviseCode === "EUR"` est **sensible à la casse** (« eur » tomberait dans le lookup et renverrait `null`).

### P2 — Fraîcheur du taux non bornée (reliquat ancien utilisé silencieusement)

- **Ligne exacte** : `src/lib/devises.ts:20` — `.where(and(eq(tauxChange.deviseCode, deviseCode), lte(tauxChange.dateEffet, date)))` : plafond `dateEffet <= date` **sans plancher d'ancienneté**.
- **Preuve `git show`** : extrait identique dans `git show HEAD:src/lib/devises.ts`.
- **Effet** : un taux daté de 2019 s'applique en 2026 sans ni warning ni rejet. Pas d'API externe ni de cache : source = table locale (fact 4) → **aucun 500 possible, aucune dégradation réseau** (conforme AGENTS.md), mais la « fraîcheur » est alors un choix métier jamais borné.
- **Note contrôlée (absence de risque)** : pas d'appel réseau → pas de question de fallback API ; pas de cache TTL à dimensionner (lecture DB directe).

### P2 — Validation Zod trop faible pour un code ISO 4217 et pour l'amplitude du taux

- **Lignes exactes** :
  - `src/lib/validation.ts:718` — `deviseCode: z.string().trim().length(3, "Code devise ISO (3 lettres)")` → accepte `usd`, `123`, `€€€` (3 caractères non lettres) ; **pas de regex `/^[A-Z]{3}$/`, pas de contrôle d'appartenance à la table `devises`** (FK DB seule → erreur 500 si une route l'utilise sans la gérer).
  - `src/lib/validation.ts:719` — `taux: z.number().positive(...)` → **pas de `max`** : `1e15` ou `1e-12` acceptés (taux absurde non rejeté ; le brief exige le rejet d'un taux absurde).
  - `src/lib/validation.ts:701` — `deviseReference: z.string().trim().length(3).optional()` → même faiblesse (cf. P2 EUR).
  - Test couvre uniquement longueur (`onboarding-validation.test.ts:46-50`) et `taux = 0` (lignes 40-44) — **aucun cas « 3 caractères non lettres », aucun cas taux absurde**.
- **Preuve `git show`** : `git show HEAD:src/lib/validation.ts | Select-String "tauxChangeSchema" -Context 4` → bloc identique à celui du worktree (revérifié après avoir observé un `M` transitoire sur ce fichier, fact 7) ; `git diff HEAD -- src/lib/validation.ts` → vide.
- **Forme de réponse** : la validation existe (bon pattern `validerCorps` → 400 `{ error }` ailleurs) mais **aucune route n'appelle `tauxChangeSchema`** aujourd'hui (grep → uniquement `validation.ts:717` + test) → le 400 est théorique.

### P2 — Aucune fonction de conversion monétaire (sens inverse, arrondi, montant ≤ 0) alors que le schéma la porte

- **Faits** : grep `convertir|conversion|Math\.round|toFixed\(2\)` sur `src` → **aucune conversion devise** (seuls `csv.ts` convert CSV, notifications VAPID, etc.). Les colonnes existent pourtant : `paiements.devise/tauxChangeId/tauxApplique` (`schema-metier.ts:260-262`) et `mouvements.devise/tauxChangeId/tauxApplique` (`schema-metier.ts:300-302`), **jamais écrites** (grep `tauxApplique` → schema uniquement).
- **Consequences non couvertes** : pas de sens A→B vs B→A, pas de gestion montant 0/négatif, **pas de méthode d'arrondi** (half-up vs banker's) et donc pas de risque de dérive cumulée sur N lignes _dans cette zone_ — la question reste entière pour la future implémentation : le dépôt utilise `Math.round` = **half-up** côté positif (`stripe/webhook/route.ts:103`, `store/proposer/page.tsx:55`) et des **entiers de centimes** pour éviter toute dérive (`export-fec.ts:270-273`) → à suivre obligatoirement.
- **Preuve `git show`** : `git show HEAD:src/lib/devises.ts` ne contient que les 2 exports listés (aucune fonction `convertir*`) ; `git log --oneline -- src/lib/devises.ts` → `0e18c40` seul.

### P3 — Périmètre / autorisation : rien à vérifier aujourd'hui, deux dettes à solder avant toute route

- **Aucune route appelante** (fact 3) → `verifierDroit` non applicable à ce jour. La seule route manipulant une devise de référence est correctement protégée : `configuration-initiale/entite/route.ts:24` → `verifierDroit(request, "parametresEntite", "ecriture")` (+ `:13` en lecture).
- **MATRICE sans entrée `devises` ni `taux_change`** (`src/lib/autorisation.ts` : grep `devise|taux` → seulement `paiements`, `mouvements`, `tauxTva`) → deny-by-default conforme à AGENTS.md, mais **toute future route devra ajouter la table à la MATRICE explicitement** (jamais de vérif de rôle ad hoc).

### P3 — Comparaison de précision (hors zone mais relevant du même risque monétaire)

- **Référence conforme** : export FEC en entiers de centimes (fact 5) ; store/revenus en centimes entiers (fact 5).
- **Écart signalé** : `src/lib/previsionnel-tresorerie.ts:32,70,138,271-272` convertit les `numeric` en `Number` flottant et **somme flottante** sur N lignes (`reduce((acc, o) => acc + o.montant, 0)`) → dérive possible de l'ordre du centime sur de grands volumes ; file **modifiée au worktree** (hors périmètre de cet audit, non audité ici, à orienter vers l'agent de la zone finance/lot25).

### Constats « absence de bug » (contrôles passés)

- **Taux nul/négatif** : rejeté par zod (`validation.ts:719`, test `onboarding-validation.test.ts:40-44`) ; **mais pas de bornage haut et pas de CHECK SQL** (`drizzle/0029…sql:40` : `taux numeric NOT NULL` sans contrainte) — un écriture directe en DB passerait.
- **Jamais de 500 par variable absente** : conforme — la lib lit la DB, aucune variable d'env, aucun appel réseau.
- **Historisation non rétroactive** : design correctement documenté et implémenté (`devises.ts:5-10`, `schema-metier.ts:227-230` : nouvelle ligne `dateEffet` plus récente, jamais de UPDATE) — `tauxApplique` figé sur la transaction est la bonne mécanique (une fois câblé).

---

## 3. AUCUN COMMIT

Aucun `git commit`, aucune modification de `src/**`, aucune commande npm (lint/test/build), aucun fichier du bus (tasks/registry/log/locks) touché. **Unique écriture : ce rapport** (`docs/coord-audit-devises.md`).

## 4. RISQUES

1. **Risque financier latent au premier branchement** (P1 null ambigu + P2 EUR codé en dur) : conversion 1:1 silencieuse sur une devise fautive → écart de trésorerie non détectable a posteriori (le taux figé `tauxApplique` ne révèle pas que le sens était faux).
2. **Risque de saisie** (P2 validation) : taux absurde ou code devise non ISO acceptés si une route voit le jour sans contrôle DB ; réponse 400 aujourd'hui théorique (schema non appelé).
3. **Risque de dérive monétaire** : nul dans la zone (aucune conversion), mais à prévoir dès l'implémentation — suivre la convention entiers de centimes + méthode d'arrondi explicite (half-up déployé ailleurs) + test d'écart cumulé sur N lignes.
4. **Risque de périmètre** : MATRICE sans `devises`/`taux_change` = deny-by-default (bon), mais oublie possible d'ajout = route morte en 403 ou, pire, dev bypassé hors MATRICE (interdit par AGENTS.md).
5. **Coordination** : `schema-metier.ts` et `validation.ts` ont bougé pendant la session (autres agents) — tout travail futur doit re-vérifier l'état HEAD avant écriture.

## 5. PROCHAINE ACTION (recommandation à COORD1)

1. Classer ce rapport en **« zone confirmée non couverte »** : la logique monétaire D3 est **schéma-complète mais code-incomplète** (lookup seul, non câblé, non testé) — aucune correction d'urgence production, mais **geler le contrat avant câblage**.
2. Si GO conception : ouvrir une tâche dédiée (lot finance/zone libre) pour —
   - `convertirMontant(montantCentimes: number, taux: string)` **pur** en entiers de centimes, **erreur explicite** (throw/`Result`) sur devise inconnue / taux absent / montant négatif invalide, jamais de repli 1:1 silencieux ;
   - corriger le `null` ambigu (type discriminé `{ devise: "EUR" } | { id, taux } | { erreur: "aucun_taux" }`) et aligner le cas EUR sur `parametresEntite.deviseReference` (plus de `"EUR"` en dur) ;
   - regex ISO 4217 `^[A-Z]{3}$` + cross-check table `devises` + `z.number().positive().max(...)` (borne d'absurdité) sur `tauxChangeSchema` et `deviseReference` ;
   - plancher de fraîcheur du taux (ex. rejet si `dateEffet` > N jours) ;
   - tests colocalisés `src/lib/devises.test.ts` : arrondi half-up, écart cumulé N lignes, devise inconnue, taux 0/négatif/absurde, casse « eur », sens A→B vs B→A.
3. Ne pas merger cette tâche avec l'audit existant sur `mouvements` (lock c411 **libéré**) : re-locker proprement côté tâche avant toute écriture.

## 6. QUESTIONS POUR COORD1

1. **Sévérité P1** : confirmez-vous le classement P1 du `null` ambigu alors que la lib est non câblée (impact runtime nul aujourd'hui) — ou préférez-vous P2 avec clause « P1 au câblage » ?
2. **Devise de référence** : la règle métier D3 confirme-t-elle que `parametresEntite.deviseReference` est **la** référence (auquel cas le `"EUR"` en dur de `devises.ts:15` doit disparaître), ou l'entité reste-t-elle toujours en EUR par conception ?
3. **Borne d'absurdité du taux** : valeur à retenir (ex. `max(100)` ? `max(1000)` ? plage 0.0001–100 ?) et plancher de fraîcheur (30/90/365 jours) — à arbitrer métier avant implémentation.
4. **Lot** : cette tâche est-elle rattachée au lot finance/lot25 (même owner que le lock c411 abandonné) ou créée en zone libre §3.2.8 ?
