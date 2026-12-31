# Audit d'état réel — T-041 `src/lib/previsionnel-tresorerie.ts`

- **Slot** : 9/10 — Vague 1, coordinateur COORD2 `coord-20261230-194902-a7f3`
- **Horodatage ISO UTC** : 2026-12-30T21:05:00Z
- **Branche** : `phase-2-conception-design` (constatée via `git branch --show-current`, aucun changement effectué)
- **Mode** : lecture seule — aucun fichier code, lock ou bus modifié par ce slot (seul présent rapport écrit)
- **Statut** : **AUDIT FAIT**

---

## Verdict : **INCOMPLET**

Le fix **Bug A (sens normalisé)** est réellement livré, committé et testé.
Le fix **Bug B (« champs stripés »)** annoncé dans l'intitulé du commit **n'est pas fait** : ni `echeanceSchema`, ni les routes `/api/echeances` n'ont été modifiés. Le module lui-même documente le défaut comme « LIMITATION CONNUE (T-041, hors périmètre de ce fichier) ».

Conséquence : le statut `EN_COURS` affiché dans `docs/coord-tasks.md` ligne 119 est **cohérent avec la réalité du code**, alors que le lock `docs/lock-t041.md` est **libéré** → incohérence de process (lock libéré sur une tâche non achevée), et **message de commit surévalué**.

---

## Preuves

### 1. Présence et état git

- `git status --porcelain -- src/lib/previsionnel-tresorerie.ts src/lib/previsionnel-tresorerie.test.ts` → **vide** (aucun WIP ; les deux fichiers sont **propres au HEAD**, contrairement à ~30 autres fichiers modifiés/non suivis du worktree appartenant à d'autres slots).
- Fichiers présets : `src/lib/previsionnel-tresorerie.ts` (12 404 o) et `src/lib/previsionnel-tresorerie.test.ts` (5 740 o), timestamp 30/12/2026 18:50.
- `git log --oneline -5 -- src/lib/previsionnel-tresorerie.ts` :
  - `2c2993a` **fix(previsionnel): corrige signe sens inversé et champs stripés (T-041)** — EpitronX, 2026-12-30 18:50:40 +0100
  - `694b881` Prévisionnel de trésorerie, liste d'attente billetterie et anti-surréservation (#38)
- Contenu de `2c2993a` : 3 fichiers — `docs/phase1-coord-registry.md`, `previsionnel-tresorerie.test.ts` (+75), `previsionnel-tresorerie.ts` (+80). **Aucun fichier hors de ce lock n'a été touché.**

### 2. Tests

- `npx.cmd vitest run src/lib/previsionnel-tresorerie.test.ts` → **Test Files 1 passed, Tests 11 passed** (258 ms).
- `npx.cmd eslint src/lib/previsionnel-tresorerie.ts src/lib/previsionnel-tresorerie.test.ts` → **exit 0, aucune sortie** (lint OK).
- Couverture des 11 tests : échéance inactive ; ponctuelle dans/hors fenêtre ; récurrente mensuelle ancienne (bornes basse haute) ; montant `null`/`0` jamais projeté ; **Bug A** sens texte libre (`Entrée`, `recette`, `Sortie`) ; sens non reconnu (`virement interne`) non projeté ; `calculerPrevisionnel` 30/60 j ; jauge réserve : taux non configuré → 0, taux configurés, solde négatif → base 0.
- **Suite globale** `npx.cmd vitest run` → **77 fichiers : 2 failed | 75 passed ; 574 tests : 11 failed | 563 passed**.
  Les 11 échecs sont **sans rapport avec T-041** : `src/app/api/brevo/reserver-envoi/route.test.ts` (4, fichier **non suivi** `??`) et `src/app/api/store/commandes/[id]/rembourser/route.test.ts` (7, `??`, route `M` — WIP d'un autre slot).
  → la condition COORD1 « QA 4/4 verte sur HEAD » n'est **pas** satisfaite à l'instant T, mais **pas à cause de T-041**. `tsc` et `build` n'ont pas été lancés par ce slot (effets de bord `.next`/`tsbuildinfo` + agents parallèles).

### 3. Lock

`docs/lock-t041.md` (recréé après purge par `scripts/clean-locks.ts`) : owner `coord-20261230-135708-9swh`, claim `2026-12-30T17:23:12Z`, libéré `2026-12-30T18:07:00Z`, périmètre déclaré « fix Bug A (sens non normalisé) + Bug B partiel », note explicite du nettoyage concurrent. La trace de clôture est conservée, mais **le lock est libéré alors que Bug B reste ouvert**.

---

## Findings

### P1 — Bug B (« champs stripés ») non corrigé alors que le commit l'annonce

- `src/lib/validation.ts:166-171` — `echeanceSchema` ne contient que `libelle`, `dateEcheance`, `montant`, `alerte`. Les champs `sens`, `recurrence`, `actif` sont **absents** → stripés par zod à la validation.
- `src/app/api/echeances/route.ts:28-33` (POST) et `src/app/api/echeances/[id]/route.ts:36-41` (PATCH) ne repassent que `libelle/dateEcheance/montant/alerte` à l'insert/update → jamais persistés.
- Le formulaire `src/app/echeances/echeance-form.tsx:37-41, 92-115` envoie bien `sens`, `recurrence`, `actif` → **silencieusement perdus**.
- Impact métier : `obtenirPrevisionnelTresorerie` (commentaire lignes 229-237) ne projette donc **ni entrées, ni charges récurrentes saisies via l'UI** (défauts `sens="sortie"`, `recurrence=NULL`, `actif=true`).
- Le correctif exige de toucher `validation.ts` + 2 routes, **hors du fichier verrouillé** T-041 → impossible dans le lock actuel (1 fichier / 1 agent).

### P2 — Incohérence process : lock libéré / tâche `EN_COURS` / commit surévalué

- `docs/lock-t041.md` : statut `libéré` (18:07Z) alors que `docs/coord-tasks.md:119` affiche `EN_COURS` et mentionne « commit et QA à fournir ».
- Sujet de `2c2993a` : « corrige signe sens inversé **et champs stripés** » — seconde moitié **non réalisée** ; risque de clôture abusive si on se fie au sujet du commit.
- Ratification COORD1 rétroactive (`coord-tasks.md:109`) : 2c2993a maintenu **sous réserve QA 4/4 verte sur HEAD** → réserve non encore satisfaite (cf. P3).

### P3 — QA globale non verte sur HEAD (mais hors T-041)

- 11 échecs globaux, tous sur du WIP non committé d'autres slots (store remboursement, Brevo quota). `lint` + `vitest` ciblés sur T-041 sont verts ; `tsc --noEmit` et `npm run build` **non exécutés** par ce slot.

### P3 — Cas limites métier non testés dans le module

- **Division par zéro** : aucune division dans le module → risque nul (conforme).
- **Montant `NaN` / string non numérique** : `versNombre` (`Number(valeur) || 0`) → 0, sûr ; testé uniquement via `montant: null` (pas de cas `"abc"`).
- **Montant négatif** : accepté et projeté tel quel (aucun filtre de signe, aucun test) → un montant négatif avec `sens="sortie"` inverse la variation ; dépend de la validation en amont (hors fichier).
- **Arrondis** : aucune normalisation d'arrondi (sommes flottantes 0.1+0.2) ; `reserveTotale` non arrondie — testée avec `toBeCloseTo` uniquement.
- **Date invalide + récurrence** : `new Date("...T00:00:00Z")` invalide → `versCle` appelle `toISOString()` qui **throw RangeError** (non testé ; mitigé par `dateSchema` à l'écriture).
- **`recurrence` inconnue** (hors `mensuelle|trimestrielle|annuelle`) : `ajouterIntervalle` n'avance pas → la boucle pousse la **même occurrence jusqu'à 500 fois** (garde-fou anti-boucle présente, mais duplication possible). Le formulaire ne propose que les 3 valeurs → risque faible, API/DB reste exposée.

### INFO — Points conformes

- **Aucun `TODO`/`FIXME`/`HACK`/`XXX`**, **aucun `console.log`** dans le module ni son test.
- **Conventions AGENTS.md respectées** : logique pure séparée (`projeterOccurrences`, `calculerPrevisionnel`, `calculerJaugeReserve`) et testable, couche DB isolée dans `obtenir*`/`enregistrer*` (3 requêtes Drizzle, `Promise.all`), pas de logique métier dans les routes.
- Réutilisation de `normaliserSens` (`src/lib/export-fec.ts:90`) au lieu d'une vérification de rôle/ad hoc dupliquée — cohérent avec l'export FEC.
- `src/app/api/parametres-financiers/route.ts` : `verifierDroit(request, "parametresFinanciers", …)` en tête des 2 routes, `validerCorps` + schéma zod → conforme à la convention API.
- Consommateurs : `src/app/pilotage/page.tsx:20,82`, `src/app/parametres-financiers/page.tsx:4`, route API ci-dessus.

---

## Questions pour COORD1

1. **Périmètre Bug B** : ouvrir une tâche distincte (ex. `T-041b`) avec son propre lock couvrant `src/lib/validation.ts` + `src/app/api/echeances/route.ts` + `src/app/api/echeances/[id]/route.ts`, ou élargir T-041 (enfreint la règle 1 fichier = 1 agent) ?
2. **Message de commit** : documenter dans `coord-tasks.md` que `2c2993a` ne couvre que Bug A (pas de rewrite d'histoire), ou laisser le sujet tel quel avec une note ?
3. **Statut T-041** : le maintenir `EN_COURS` jusqu'à Bug B, ou le passer « partiellement livré » + création explicite de la suite ?
4. **Réserve QA 4/4** : faut-il exiger `lint → test → tsc → build` verts sur HEAD avant clôture, sachant que la suite globale est rouge à cause du WIP des autres slots (faut-il un gel des commits pendant la QA) ?
5. **Revue des cas limites P3** (montant négatif, date invalide en récurrence, duplication si `recurrence` inconnue) : à intégrer au périmètre du correctif Bug B ou à backlog séparé ?
