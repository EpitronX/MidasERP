# Rapport SLOT 3/10 — T-048h (P1-C16) — Scope + plafond `demandes-amelioration`

- **Session** : sous-agent COORD2, `coord-20261230-194902-a7f3`, Vague 1, SLOT 3/10
- **Tâche** : T-048h (P1-C16) — scope + plafond sur `src/app/api/public/demandes-amelioration/route.ts`
- **Branche** : `phase-2-conception-design`
- **Horodatage ISO UTC** : `2026-12-30T20:08:44Z`
- **Locks** : `docs/lock-t048h-demandes-amelioration.md` **LIBÉRÉ** (livré commit `b2f4f45`), `docs/lock-t048h-audit-d37d292e.md` **LIBÉRÉ** → édition autorisée sur les 2 fichiers cibles.

---

## 1. Étape 1 — Analyse du WIP existant : P1-C16 est DÉJÀ COUVERT ?

### 1.1 État git relevé (avant toute action)

`git status --porcelain` : ` M src/app/api/public/demandes-amelioration/route.ts` et ` M src/app/api/public/demandes-amelioration/route.test.ts` (WIP non committé d'un autre agent).

### 1.2 Contenu des deux diffs (lus intégralement)

**`route.ts` (+7/−3 lignes)** :

- Import `DEFAUT_ECRITURE` depuis `@/lib/limiteur-api-publique`.
- POST : `verifierDebit(request, "public:demandes-amelioration:ecriture", DEFAUT_ECRITURE)` — le 3ᵉ argument explicite remplace le défaut de module (`DEFAUT_LECTURE`, 120/min) par le quota d'écriture **30 requêtes / 60 s**.
- Commentaire mis à jour en cohérence (« quota d'écriture explicite DEFAUT_ECRITURE »).

**`route.test.ts` (+9/−6 lignes)** :

- Import `DEFAUT_LECTURE` → `DEFAUT_ECRITURE`.
- Le test « 429 au dépassement du plafond d'écriture » boucle maintenant sur `DEFAUT_ECRITURE.maxRequetes` (30) au lieu de `DEFAUT_LECTURE.maxRequetes` (120), la 31e requête est attendue en 429 + `retry-after: 60` + `{ error }` sans fuite d'IP.

### 1.3 Verdict étape 1 : **OUI, couvert**

| Volet P1-C16                                                | Couvert ?                                                                     | Preuve                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Plafond / quota** avec erreur propre                      | ✅ OUI **par le diff**                                                        | `route.ts:51-56` : `verifierDebit(..., DEFAUT_ECRITURE)` = 30/60 s, 429 + `retry-after` en 1ʳᵉ instruction, avant parse et avant auth ; test `route.test.ts:118-136` (31e requête → 429, `{ error: "Trop de requêtes, réessayez plus tard" }`, pas de fuite d'IP). C'est exactement le correctif P2-1 de l'audit T-048h (« plafond effectif 120/min au lieu de 30/min »).                                                                                                                                       |
| **Scope des champs acceptés** (pas d'injection hors schéma) | ✅ OUI **par le code préexistant** (inchangé par le diff, donc déjà en place) | `route.ts:66-69` : `validerCorps(demandeAmeliorationSchema, lecture.corps)` → zod v4 `z.object` **strippe les clés inconnues** (comportement par défaut) et refuse tout écart → 400 `{ error }` ; `route.ts:96-102` : l'`insert` ne lit **que** `validation.donnees.titre/description/page` + `origine`/`utilisateurId` positionnés côté serveur — aucun champ du corps n'est passé tel quel à Drizzle. Schéma fermé : `titre` (1-200), `description` (≤5000), `page` (≤300) — `src/lib/validation.ts:431-435`. |
| **Validation zod `validerCorps`** (convention AGENTS.md)    | ✅ OUI                                                                        | `route.ts:17,66-69` + `src/lib/validation.ts:739-751` → 400 `{ error }`                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| **MATRICE d'autorisation** (la route a une session)         | ✅ OUI                                                                        | `route.ts:75-80` : `estAutorise(session.role, "demandesAmelioration", "ecriture")` sur le chemin session ; chemin jeton = validation Ed25519 + `CLIENT_ID` local (fail-closed), D5 documenté                                                                                                                                                                                                                                                                                                                    |

**Conclusion : le WIP existant couvre P1-C16** (plafond : le diff ; scope : déjà livré + validé). Aucun écart résiduel nécessitant une écriture.

---

## 2. Actions faites : **LECTURE SEULE** (aucune édition)

Conformément à la procédure (étape 2 : « SI couvert : TU N'ÉDITES RIEN ») :

- Aucune ligne ajoutée, modifiée ou supprimée par moi dans les 2 fichiers cibles.
- Aucun autre fichier touché (surtout pas `src/lib/limiteur-api-publique.ts` ni les routes T-048e).
- **Aucun** `git checkout` / `restore` / `stash` / `commit` / `push` / changement de branche.
- WIP d'origine **conservé tel quel** en vue du commit par COORD2.

### Diff résumé (tel qu'il sera commité — non modifié par moi)

```diff
--- route.ts
+ import { DEFAUT_ECRITURE, lireCorpsJson, verifierDebit } from "@/lib/limiteur-api-publique";
- const debit = verifierDebit(request, "public:demandes-amelioration:ecriture");
+ const debit = verifierDebit(request, "public:demandes-amelioration:ecriture", DEFAUT_ECRITURE);

--- route.test.ts
- import { DEFAUT_LECTURE, ... } from "@/lib/limiteur-api-publique";
+ import { DEFAUT_ECRITURE, ... } from "@/lib/limiteur-api-publique";
- for (let i = 0; i < DEFAUT_LECTURE.maxRequetes; i += 1) {
+ for (let i = 0; i < DEFAUT_ECRITURE.maxRequetes; i += 1) {
```

---

## 3. Résultats QA (Windows : `npm.cmd` / `npx.cmd`)

| #   | Commande                                                                    | Résultat                                                                                                                                                                                                                                                                                                                                      |
| --- | --------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `npx.cmd vitest run src/app/api/public/demandes-amelioration/route.test.ts` | ✅ **VERT** — 1 fichier, **8/8 tests passés** (366 ms)                                                                                                                                                                                                                                                                                        |
| 2   | `npm.cmd run lint`                                                          | ⚠️ **2 erreurs, toutes hors périmètre** : `Parsing error: Merge conflict marker encountered` dans `src/app/api/store/commandes/[id]/rembourser/route.ts` et `src/app/layout.tsx` (conflits de merge préexistants, WIP d'autres agents). **Fichiers T-048h vérifiés séparément : `npx.cmd eslint <les 2 fichiers>` → exit 0, aucun problème.** |
| 3   | `npx.cmd tsc --noEmit`                                                      | ⚠️ 51 erreurs, **toutes** `TS1185 Merge conflict marker encountered` dans les **mêmes 2 fichiers** en conflit. **Filtre `demandes-amelioration` : 0 erreur** (mon périmètre est typé proprement).                                                                                                                                             |

**Lecture QA** : mon périmètre est 100 % vert (tests, eslint, tsc). La non-verticalité globale de lint/tsc est causée par 2 fichiers en conflit de merge non committés appartenant à d'autres agents — hors de mon périmètre (interdiction d'éditer d'autres fichiers), signalé ci-dessous.

---

## 4. Questions pour COORD1

1. **Q1 (bloquante pour le commit global)** : `src/app/layout.tsx` et `src/app/api/store/commandes/[id]/rembourser/route.ts` contiennent des **marqueurs de conflit de merge non résolus** dans le working tree (`git status` : ` M`). Tant qu'ils ne sont pas résolus, `npm run lint` et `npm run build` échouent — y compris sur le commit de T-048h. Faut-il que COORD2/COORD1 les résolve avant commit, ou sont-ils en cours de traitement par leurs owners ?
2. **Q2 (non bloquante)** : aucun test ne prouve explicitement la **non-injection** de champs hors schéma (ex. `statut`, `utilisateurId` dans le corps → 201 mais jamais persistés). La propriété est assurée par le strip zod + l'insert whitelisté (constat §1.3), mais un test dédié serait un bon candidat P3. À traiter dans une passe ultérieure ou à ajouter ici sur demande ?
3. **Q3 (info)** : le WIP que je préserve vient d'un autre agent (P2-1 de l'audit T-048h, cohérent avec `evenements` et `billets` qui ont aussi reçu `DEFAUT_ECRITURE`). Je n'ai aucune visibilité sur son owner/session — confirmer qu'aucun agent n'est encore en cours d'écriture sur ces 2 fichiers avant commit (R4 : 1 fichier = 1 agent max).

---

## 5. Statut

# ✅ LIVRÉ — diff existant couvre P1-C16, commit à faire par COORD2

- Verdict étape 1 : **P1-C16 couvert** (plafond 30/min par le diff ; scope fermé par le code préexistant validé zod).
- Actions : **lecture seule**, zéro édition de ma part, WIP conservé intact.
- QA périmètre : **8/8 tests, eslint 0, tsc 0 erreur** sur les fichiers T-048h.
- Réserve : lint/build globaux bloqués par 2 conflits de merge préexistants hors périmètre (Q1).
