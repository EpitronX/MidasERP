# Vérification post-fix (2ᵉ passe) — `src/lib/erreurs-postgres.ts` (2026-12-31)

## Périmètre

- **Lecture seule** : `src/lib/erreurs-postgres.ts` (19 lignes, lu intégralement), `src/lib/erreurs-postgres.test.ts` (22 lignes, lu intégralement).
- **Grep** : `DrizzleQueryError|\.cause` et `cause|DrizzleQueryError` dans `src/` (tout répertoire, sans filtre puis avec `*.ts`).
- **Git** : `git status --porcelain -- <2 fichiers>`, `git log --oneline -15 -- <2 fichiers>`, `git log --all` sur le même chemin, `git show 3623579` (partiel), `git show 3abcbb3 -s`, `git merge-base --is-ancestor`, `git show HEAD:package.json` (grep drizzle).
- **Contexte** : `docs/coord-tasks.md` (T-055/T-056), `docs/lock-*.md` (grep `erreurs-postgres.ts`), `node_modules/drizzle-orm/errors.js` (preuve de forme d'erreur, lecture seule), `wmic OS get FreePhysicalMemory /Value`.
- **Mémoire libre au lancement** : `FreePhysicalMemory=8388392` (≈ 8,0 Go).
- **Aucune écriture de code**, aucun npm/test, aucun fichier modifié hors ce rapport.

## États de contrôle

- `git status --porcelain -- src/lib/erreurs-postgres.ts src/lib/erreurs-postgres.test.ts` → **vide** (working tree propre sur les 2 fichiers ; aucun fix en cours non committé).
- Locks : grep `erreurs-postgres.ts` dans `docs/lock-*.md` → **0 résultat** ; glob `docs/lock-*erreurs*` → 4 fichiers (`lock-t033-erreurs.md`, `lock-t037-erreurs.md`, `lock-t055-erreurs-route.md`, `lock-audit-c411-suivi-erreurs-client.md`) qui ciblent tous `src/lib/erreurs.ts` ou `src/app/api/erreurs/route.ts`, **fichiers différents**. → **aucun lock actif sur la cible : pas de STOP.**
- `docs/coord-tasks.md` : aucune tâche ne cible `src/lib/erreurs-postgres.ts`. T-055 (`:150`) = `src/app/api/erreurs/route.ts` (limiteur + `lireCorpsJson`), T-056 (`:151`) = `src/lib/erreurs.ts` (message/pile) — **ni l'une ni l'autre ne touche les prédicats**.

## Verdict P1 (audit ff3b, finding C1) : **TOUJOURS OUVERT**

**Aucun correctif n'a été livré depuis l'audit ff3b (2026-12-30).** Preuves :

1. **Contenu inchangé, prédicats toujours morts.**
   - `src/lib/erreurs-postgres.ts:6` : `!("code" in erreur)` → teste le **premier niveau uniquement**, aucune descente en `.cause`.
   - `src/lib/erreurs-postgres.ts:13-15` et `:17-19` : les deux prédicats (`23503` FK, `23505` unicité) passent toujours par `estErreurPostgres` inchangé.
   - `node_modules/drizzle-orm/errors.js:10-19` : `DrizzleQueryError` n'expose que `query`, `params`, `cause` — **jamais `code`** ; `package.json` (HEAD) → `"drizzle-orm": "^0.45.4"`. Donc `("code" in erreur)` = `false` sur toute erreur réelle → `estViolationContrainteFk`/`estViolationUniciteEmail` = `false` **systématiquement**.
2. **Aucun handling `DrizzleQueryError` / `.cause` nulle part.** grep `DrizzleQueryError|\.cause` dans `src/` → **0 occurrence** ; grep élargi `cause|DrizzleQueryError` dans `src/` → 7 occurrences, toutes des **mots français dans des commentaires** (`whatsapp.ts:94`, `feature-flags.ts:51`, `universign.ts:273,284`, `universign.test.ts:261`, `notification-feedback.test.ts:69`, `push.ts:13`) — **zéro accès à la propriété `.cause`**.
3. **Tests toujours faux verts.** `src/lib/erreurs-postgres.test.ts:6-7,11-12,16` : seuls des littéraux `{ code: "23503" | "23505" | "23502"}` plats ; `:17-21` : valeurs sans `code`. **Aucun cas `{ cause: { code } }`, aucune simulation de `DrizzleQueryError`, aucune instance `Error` postgres.js.** La CI continue de prouver la logique du prédicat, jamais son applicabilité (finding C3, inchangé).
4. **Aucun commit.** `git log --oneline -15 -- src/lib/erreurs-postgres.ts` → **1 seul commit : `3623579`** (2026-12-28 00:25 +0100, « Ajoute le journal d audit immuable et le verrouillage optimiste ») — qui est le commit de **création** du fichier (diff `new file mode`, 19 lignes identiques au contenu actuel). Idem pour le test (même commit). `git log --all` sur le même chemin ajoute `3abcbb3` (2026-12-27, branche distante `origin/claude/project-thread-qeaxhe` / `ux-exploitation`, **non ancêtre de HEAD** — `git merge-base --is-ancestor` = false). **Dernier commit touchant le fichier = `3623579`, soit antérieur à l'audit ff3b : aucun commit de fix.**
5. **Les 3 familles restent non couvertes** (aucune correction, donc zéro couverture) :
   - **DELETE FK → 409** : `supprimerParId` (`src/lib/api.ts`) → `ecriture-auditee.ts` rethrow ne détecte plus jamais `23503` → **500 au lieu de 409** sur les ~23 routes DELETE ;
   - **doublon d'e-mail → 409** : POST/PATCH `utilisateurs` + inscription communauté → **500 au lieu de 409** ;
   - **`documents` en 500 non-JSON** : `documents/route.ts` ne mappe plus la FK → rethrow → **500**.

## Constats restants

- **P1 (C1) toujours ouvert** — voir ci-dessus. Aucune évolution depuis `docs/coord-audit-ff3b-erreurs-postgres.ts.md:20`.
- **P2 (C2) ouvert** : couverture réduite à 2 SQLSTATE (`erreurs-postgres.ts:2-3`) ; `22P02` (uuid malformé, atteignable sur les DELETE `[id]`) toujours non classifié.
- **P2 (C3) ouvert** : tests `erreurs-postgres.test.ts:5-21` toujours limités à la forme théorique `{code}` — la CI reste aveugle à l'enveloppe Drizzle.
- **P3 (C4, C5, C6, C7) ouverts** : nom `estViolationUniciteEmail` trompeur (`:17-18`), mapping HTTP réinventé par appelant, aucun compteur de codes non classifiés, `DrizzleQueryError.message` (requête + params, ex. hash scrypt) toujours potentiellement stocké/télémétré sans `masquerSecrets`.
- **Info (I1, I2) ouverts** : duplication `api.test.ts`/`erreurs-postgres.test.ts`, `code` non-string écarté silencieusement (`:9-10`).
- **Point de vigilance** : le working tree est globalement sale (autres agents, ~80 fichiers) mais **aucune modification ne concerne le périmètre** ; rien à redouter d'un fix concurrent non committé.
- **Dette de documentation** : l'audit ff3b concluait à une décision attendue « GO .cause erreurs-postgres » (`docs/coord-20261230-024941-lcln-report.md:306`) — **ce GO n'a manifestement pas été exécuté** ; aucune tâche `coord-tasks.md` n'a été ouverte pour le porteur.

## Recommandations

1. **Ouvrir une tâche dédiée** dans `docs/coord-tasks.md` (nouveau ID, ex. T-0xx « déballage `.cause` erreurs-postgres ») avec GO COORD1 — aujourd'hui le sujet n'est porté par ni T-055 ni T-056 (fichiers différents) ni par aucun lock.
2. **Correctif minimal (P1/C1)** : dans `estErreurPostgres` (`erreurs-postgres.ts:5-11`), boucler sur la chaîne de causes (niveau 1 borné, ex. 5 paliers) pour lire `code` à chaque niveau ; fail-closed inchangé sur le reste.
3. **Couvrir les 3 familles d'un coup** : le déballage unique répare DELETE FK → 409, doublon e-mail → 409 et `documents` → 4xx JSON, sans toucher aux routes (point d'entrée unique confirmé : grep `23503|23505` = 0 hors module).
4. **Tests (P2/C3) au moment du correctif** : ajouter `{ cause: { code: "23503" } }`, une simulation `DrizzleQueryError(query, params, cause)` fidèle à `errors.js:10-19`, et un cas de chaîne profonde ; sinon la CI restera verte pendant que les branches `true` sont inatteignables.
5. **Reporter P2/P3 restants** (couverture SQLSTATE élargie, renommage `estViolationUnicite*`, `masquerSecrets` sur le message Drizzle) en tâches distinctes pour ne pas bloquer le P1.

---

**Verdict : P1 C1 TOUJOURS OUVERT (aucun correctif depuis l'audit ff3b ; dernier commit sur le chemin = `3623579`, création du fichier 2026-12-28).**
**1 P1 / 2 P2 / 4 P3 / 2 Info** (9 findings ff3b tous ouverts, 0 corrigés).
