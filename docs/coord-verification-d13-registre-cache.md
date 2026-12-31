# Vérification ciblée D13 — `src/lib/registre-cache.ts` (lecture seule)

- Date : 2026-12-30, branche `phase-2-conception-design`, HEAD = `feb9559`
- Mission : trancher si le correctif « fail-closed borné » (T-030) est en HEAD (déploiement) ou seulement dans le working tree.
- Aucune écriture hors ce document ; aucun test/lint/build exécutés ; git en lecture seule.

## FAITS

1. **Le fichier est bien ` M` (modifié non commité)** :
   - `git status --porcelain -- src/lib/registre-cache.ts` → ` M src/lib/registre-cache.ts`
   - `git diff --stat -- src/lib/registre-cache.ts` → `1 file changed, 54 insertions(+), 10 deletions(-)`
2. **HEAD contient déjà** (protections T-030 de base, introduites par `8fa390f` puis `5c5e90d`) :
   - zod : `import { z } from "zod"` (HEAD l.1), `schemaReponseRegistre = z.looseObject({...})` (l.34-37), `safeParse` avant exploitation (l.117) ;
   - https only : `new URL(url).protocol === "https:"` (l.50), raison `"url_non_https"` (l.85) ;
   - TTL borné : `DUREE_CACHE_MS_DEFAUT = 5 min` / `DUREE_CACHE_MS_MAX = 30 min` ;
   - grâce bornée + fail-closed : `DUREE_GRACE_MS = 5 min` (l.26), « Au-delà de la grâce : fail-closed » (l.193) ;
   - timeout réseau : `signal: AbortSignal.timeout(3000)` (l.100) ;
   - jamais de 500 / jamais d'exception : `fetch`, `json`, `extraire` tous en try/catch → `{type:"indisponible"}` → repli.
3. **HEAD ne contient PAS le repli manuel borné** — c'est le seul trou restant :
   - HEAD l.199 : `return process.env[repliEnvVar] === "true";` → **réglage manuel ouvert à vie du processus** (aucune fenêtre, aucun `console.warn` d'expiration).
4. **Le correctif n'existe qu'en working tree** :
   - worktree ajoute `export const DUREE_REPLI_MANUEL_MS = 30 * 60 * 1000;`, l'amorce `debutRepli` (« Volontairement jamais réarmée »), le calcul `dansFenetreRepli = maintenant - debutFenetreRepli < DUREE_REPLI_MANUEL_MS`, le `console.warn` unique « réglage manuel expiré … → fail-closed » et le `return false;` final.
   - `git diff f6251ce -- src/lib/registre-cache.ts` est **VIDE** → le fichier du worktree est **octet-à-octet identique** à la version commitée dans `f6251ce` (20:44).
5. **Ce contenu a été retiré de HEAD volontairement** : `c0f1acb` (20:55) « T-048a — retrait du hunk T-030 embarqué par f6251ce » : _« f6251ce a capturé le contenu working-tree complet de registre-cache.ts (hunk T-030 d'un autre lot, non censé être commité) … Le travail T-030 reste non commité dans le working tree. QA lint/tsc/592 tests/build verts. »_
6. **État NUL : résolu des deux côtés** — worktree 10 169 o, **0 octet `\0`** ; blob HEAD 7 335 o, **0 octet `\0`**. La corruption 19:22/restauration 20:16 n'a laissé aucune trace ; le ` M` vient du vrai diff ci-dessus, pas de la restauration.
7. **Aucun test du repli manuel borné** : `src/lib/registre-cache.test.ts` est **propre** (identique à HEAD) et ne contient aucune occurrence de `DUREE_REPLI_MANUEL_MS`. Les 16 tests HEAD couvrent https/zod/TTL/grâce/x-cle-interne, pas la fenêtre de 30 min.
8. **Autres fichiers D13** :
   - `src/lib/modules-client.ts` → ` M`, **+8 lignes uniquement dans un bloc de commentaire** (doc « Compléments (T-031, durcissement) ») : **aucune ligne de code**, risque nul.
   - `src/lib/vitrine-portfolio.ts`, `src/lib/*-registre.ts` → **propres** (pas de ` M`).
9. Historique du fichier : `c0f1acb` (20:55, retrait) → `f6251ce` (20:44, ajout accidentel) → `5c5e90d` (15:58, zod/https/TTL) → `8fa390f` (P1 fail-open : grâce + invalidation 403/404). Les trois derniers sont ancêtres de HEAD (`git merge-base --is-ancestor` exit 0).

## diff HEAD ↔ worktree (extrait décisif)

```diff
+// Fail-closed borné (T-030, audit P1) : le réglage manuel ne vaut licence
+// que pendant `DUREE_REPLI_MANUEL_MS` à compter du premier appel…
+export const DUREE_REPLI_MANUEL_MS = 30 * 60 * 1000;
+  let debutRepli: number | undefined;
+  let repliManuelSignale = false;
+    const debutFenetreRepli = debutRepli ?? maintenant;
+    debutRepli = debutFenetreRepli;
-      return process.env[repliEnvVar] === "true";
+      const reglageManuel = process.env[repliEnvVar] === "true";
+      const dansFenetreRepli = maintenant - debutFenetreRepli < DUREE_REPLI_MANUEL_MS;
+      if (reglageManuel && dansFenetreRepli) { return true; }
+      if (reglageManuel && !repliManuelSignale) { repliManuelSignale = true; console.warn(...); }
+      return false;
```

(le reste du diff = commentaire de tête réécrit + reformattage prettier d'une condition, sans effet sémantique)

## VERDICT : (b) — FIX UNIQUEMENT EN WORKTREE → P1 CONFIRMÉ SUR HEAD/DÉPLOIEMENT

**Ce qui manque exactement dans HEAD** : la borne `DUREE_REPLI_MANUEL_MS` (fenêtre 30 min sur `repliEnvVar`), l'état `debutRepli` jamais réarmé, et le `return false` + `console.warn` d'expiration. En HEAD, `repliEnvVar=true` + registre injoignable ⇒ **droit « licence » réactivable à vie à chaque redémarrage** (l.199).

**Nuances importantes (atténuent mais ne lèvent pas le P1)** :

- HEAD n'est pas « ouvert partout » : timeout 3 s, TTL 5/30 min, grâce 5 min fail-closed, zod, https et « jamais de 500 » **sont en HEAD**. Le trou est **spécifiquement** le repli manuel non borné.
- Condition d'exposition : variable d'env explicite `= "true"` **et** registre central injoignable — pas de défaut ouvert pour un déploiement sans cette env.
- La suppression de `c0f1acb` était **délibérée et documentée** (hunk d'un autre lot), pas un accident : le correctif est du WIP légitime, mais il n'est **ni commité, ni testé**.

## PREUVES

- `git show HEAD:src/lib/registre-cache.ts` l.199 : `return process.env[repliEnvVar] === "true";`
- `git diff --stat -- src/lib/registre-cache.ts` : `54 insertions(+), 10 deletions(-)`
- `git diff f6251ce -- src/lib/registre-cache.ts` : vide (worktree ≡ `f6251ce`)
- `git log -1 c0f1acb` : « Le travail T-030 reste non commité dans le working tree. »
- `git log --oneline -3 -- src/lib/registre-cache.ts` : `c0f1acb` 20:55 → `f6251ce` 20:44 → `5c5e90d` 15:58 (EpitronX, 2026-12-30)
- Comptage octets : HEAD 7 335 o / 0 NUL ; worktree 10 169 o / 0 NUL
- `docs/lock-t030-registre-cache.md` : « Libéré: 2026-12-30T16:19:12 — tâche FAIT, QA vert, commit 5c5e90d » (le lock ne couvre que le lot http/zod/TTL, pas le repli manuel)
- `docs/coord-tasks.md` : T-030 = FAIT / commit `5c5e90d` (le repli manuel borné n'est suivi nulle part)

## RISQUES

- **R1 (P1)** : tout déploiement depuis HEAD garde le repli manuel ouvert indéfiniment → le constat D13 « fail-closed borné » est faux sur HEAD.
- **R2** : le correctif est non testé (aucun test `DUREE_REPLI_MANUEL_MS`) → commit sans QA ciblée = régression possible silencieuse.
- **R3** : 17 fichiers `src/**` et ~40 docs sont aussi ` M` dans le worktree ; un `git commit -a` naïf embarquerait des lots hors périmètre (cf. incident `f6251ce`).

## PROCHAINE ACTION (recommandation à COORD1)

1. Commit **ciblé** de `src/lib/registre-cache.ts` (+ test dédié : repli manuel `true` → `true` dans la fenêtre, `false` après `DUREE_REPLI_MANUEL_MS`, avec fake timers) — chemin `npm.cmd` : `npm run lint` → `npm test` → `npx tsc --noEmit` → `npm run build`.
2. Mettre à jour `docs/coord-tasks.md` (T-030 : lot « repli manuel borné » non couvert par `5c5e90d`).
3. Traiter séparément le ` M` cosmétique de `modules-client.ts` (commentaire T-031).

## QUESTIONS POUR COORD1

- Q1 : valider le commit ciblé du repli manuel borné (+ test) sur `phase-2-conception-design` ?
- Q2 : le commit doit-il porter un message T-030bis distinct (le lot `5c5e90d` est déjà déclaré FAIT) ?
- Q3 : confirmer que la fenêtre de 30 min et le `console.warn` unique sont bien le comportement voulu (pas une ouverture permanente tolérée en prod) ?
