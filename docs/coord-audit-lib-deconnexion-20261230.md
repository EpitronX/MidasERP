# Audit P1 (lecture seule) — `src/lib/deconnexion.ts`

- **Date** : 2026-12-30
- **Agent** : sous-agent VAGUE A (audit, GO accordé) — modèle `opencode-go/mimo-v2.6-flash`
- **Branche** : `phase-2-conception-design` (vérifiée `git branch --show-current`)
- **Mode** : **lecture seule** — 0 fichier sous `src/**` modifié, 0 commit, 0 lint/test/build, bus (tasks/registry/log/locks) intact.
- **Écriture** : **ce fichier uniquement** (`docs/coord-audit-lib-deconnexion-20261230.md`).

---

## 0. Contrôles préalables (étapes 1-3 de la mission)

| Contrôle                                                                               | Résultat                                                                 | Preuve                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **GATE MÉMOIRE (R2)**                                                                  | **OK** — `FreePhysicalMemory = 9 252 992 KB` > 1 300 000 KB              | `wmic OS get FreePhysicalMemory /Value` au lancement                                                                                                                                                                                                                                                                                                                                                                                                                      |
| **Étape 1 — liste des « 13 libs sans rapport » dans `docs/synthese-p1-2026-12-30.md`** | **SECTION ABSENTE (écart)**                                              | Le fichier en état fait **75 lignes** (dernier commit `10d9f45`) et ne contient **ni section « zones non couvertes », ni liste de libs** — seulement le tableau consolidé des 17 P1 (l.16-36). `git grep "zones non couvertes\|13 libs" -- docs` → **0 résultat**. Variante plus longue citée par `docs/coord-audit-webhooks-stripe.md:37` (« synthèse :86, :173, :282 ») **n'est plus sur le disque**. → Liste reconstituée par **élimination systématique** (voir § 1). |
| **Exclusions de mission respectées**                                                   | OUI                                                                      | `feature-flags`, `modules-sandbox`, `audit.ts`, `export-fec`, `universign-webhook`, `diffusion`, `erreurs`, `brevo-quota`, `modules-client`, `previsionnel-tresorerie`, `csv`, `openreplay` : aucun n'a été retenu comme cible.                                                                                                                                                                                                                                           |
| **4 libs préférées écartées (motif chacune)**                                          | OUI                                                                      | voir § 1 — toutes **déjà couvertes** ou **lockées**.                                                                                                                                                                                                                                                                                                                                                                                                                      |
| **Étape 3 — contrôle lock**                                                            | **LIBRE — aucun lock `statut=locké` ne couvre `src/lib/deconnexion.ts`** | `glob docs/lock-*.md` (100+ fichiers) + `Select-String "deconnexion"` → 2 hits uniquement : `docs/lock-t046a-bouton-deconnexion.md` (cible = `src/components/bouton-deconnexion.tsx`, **`statut : libéré (2026-12-30T19:29:12Z)`**) et `docs/lock-t007bis-logout-revocation.md` (cible = 2 routes logout, **`statut: libéré`**). Aucun lock ne mentionne `src/lib/deconnexion.ts`. Re-vérifié juste avant écriture du rapport.                                            |
| **Zones interdites**                                                                   | NON CONCERNÉES                                                           | `contacts/*`, `documents/[id]/*`, `prospection/`, `support/`, `vitrine-informations/`, `webhooks/*`, finance/lot25, T-007 `auth.ts`, T-010 `panier` : la cible est une lib cliente sous `src/lib/`, 0 recouvrement.                                                                                                                                                                                                                                                       |
| **État du working tree sur la cible**                                                  | PROPRE                                                                   | `git status --porcelain src/lib/deconnexion.ts src/lib/deconnexion.test.ts src/components/bouton-deconnexion.tsx` → vide (les autres lignes `M`/`D` du repo appartiennent à d'autres agents).                                                                                                                                                                                                                                                                             |

---

## 1. Lib choisie + justification

**Cible : `src/lib/deconnexion.ts` (40 lignes, 0 import, + `src/lib/deconnexion.test.ts` 67 lignes + importateur direct `src/components/bouton-deconnexion.tsx`).**

**Pourquoi elle — élimination documentée :**

1. **Les 4 libs « préférées » de la consigne sont toutes indisponibles :**
   - `src/lib/limiteur.ts` → **LOCKÉ** : `docs/lock-t024-limiteur-multi-instance.md` (« Périmètre: `src/lib/limiteur.ts` (fichier cible unique) », statut `locké`) + `docs/lock-t048e-limiteur-api-publique.md` (`statut: locké`). STOP obligatoire (étape 3).
   - `src/lib/rls.ts` → **déjà audité en P1 dédié** : `docs/coord-20261230-001134-q4t9-report.md:20` (« ## Audit P1 lecture seule — src/lib/rls.ts », 5 constats) **et** `docs/coord-coord-20261230-020354-r9en-report.md:291` (« ## Audit P1 lecture seule — src/lib/rls.ts (2026-12-30) »).
   - `src/lib/autorisation.ts` → **audité ≥ 6 fois** : `coord-audit-ff3b-autorisation.ts.md`, `coord-coord-20261229-153000-q7z2-report.md`, `-233815-a7b2`, `-014900-w4n7` (T-021), `-010210-cvc4`, `-133014-az2a`… (`coord-coord-20261230-014900-w4n7-report.md:151` : « audité au moins 4 fois »).
   - `src/lib/api-publique-scopes.ts` → **audité ≥ 5 fois** : `coord-audit-ff3b-api-publique-scopes.ts.md`, T-020 (`w4n7`, FAIT), `JiQe` (0 P1/2 P2), `7k2m` Audit 11, `lcln` audit #3, `az2a`.
2. **Les 12 libs exclues par la mission** : non retenues.
3. **Re-scan des libs restantes de `src/lib/`** (greps `Audit P1.*<lib>` sur `docs/`) : quasi toutes ont une section « Audit P1 — … » ou sont couvertes par un inventaire (`docs/coord--report.md` §§5-38 « risque MODÉRÉ/FAIBLE ») ou par un audit famille (chatter, cles-api, whatsapp, push-health…). Restaient sans couverture : `chatter-tables.ts` (**réservé zone contacts**, arbitrage ouvert `docs/conflits.md:54` et `coord-20261230-160431-c411-report.md:354` → écarté), `sav-quota.ts` / `email-prospection.ts` (**zones interdites** support/prospection), `rapprochement-bancaire.ts` (finance/lot25), `annuaire-quota.ts` (**déjà traité** T-034 FAIT, commit `cf7f511`), `communaute-auth.ts`, `notification-feedback.ts`, `cles-api-registre.ts` (couverts respectivement par `coord--report.md:548`, do0t `:312-327`, RIAT `coord--report.md:553`).
4. **Retenue : `src/lib/deconnexion.ts`** — **0 occurrence de `src/lib/deconnexion.ts` dans `docs/`** (`git grep -n "deconnexion\.ts" -- docs` → 9 hits, **tous** sur `bouton-deconnexion.tsx` / T-046a / la synthèse P1-C09, **aucun** sur la lib). Créée par le commit **`b31001d` (2026-12-30 20:28:01, `fix(t-046a)`)** — **postérieure à quasi tous les rapports d'audit** : elle incarne le correctif du P1-C09 de la synthèse et n'a donc jamais fait l'objet de rapport. Aucun lock, aucune zone interdite, testée (4 tests), fichier isolé et pur (idéal pour un P1 déni-par-défaut propre).

---

## 2. Périmètre exact lu

- **Cible** : `src/lib/deconnexion.ts` (40 l., intégral), `src/lib/deconnexion.test.ts` (67 l., intégral).
- **Imports directs** : **aucun** — la lib n'importe rien (grep : 0 `import`). Elle est donc **entièrement indépendante** de `validation.ts`, `autorisation.ts`, `env.ts`, `rls.ts`.
- **Appelant direct unique** : `src/components/bouton-deconnexion.tsx` (29 l., intégral) → `barre-navigation.tsx:5,174`.
- **Contexte (non audité)** : `src/app/api/auth/logout/route.ts` (20 l., intégral), `src/lib/openreplay.ts:376-398` (`reinitialiserIdentite`), `src/app/api/communaute/auth/deconnexion/route.ts` (grep d'appelants), `src/proxy.ts:11` (`CHEMINS_PUBLICS`), AGENTS.md (session cookie HMAC 12 h).

---

## 3. Constats

### Bilan : **0 P1 · 2 P2 · 3 P3 · 5 Info**

#### P1 — aucun

Vérifications deny-by-default effectuées, toutes non concluantes en P1 :

- **Contournement d'autorisation / IDOR** : N/A — la lib ne touche ni DB, ni session, ni rôle ; elle orchestre 3 callbacks injectés.
- **Fail-open de sécurité distant** : le fail-open existe (P2-1) mais **n'est pas exploitable à distance** — aucun acteur tiers ne peut le déclencher ni en tirer profit ; impact limité au poste du user (cf. P2-1).
- **Fuite d'information** : 0 `console.*`, 0 `process.env`, 0 message d'erreur propagé (les 2 `catch` sont vides) → aucun secret/stack/PII émis.
- **Rejet d'entrée non validé** : la lib n'a **aucune entrée utilisateur** (callbacks typés `EtapesDeconnexion`) → contrôle zod **non applicable** (documenté I1).

#### P2

| ID       | Sévérité | Fichier:ligne                                                                                          | Constat                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Impact                                                                                                                                                                                                                                                | Recommandation                                                                                                                                                                                                                                                                                                                          |
| -------- | -------- | ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **P2-1** | P2       | `src/lib/deconnexion.ts:27-31` + `src/components/bouton-deconnexion.tsx:15`                            | **Fail-open silencieux du logout : le statut HTTP de la réponse n'est jamais lu.** `envoyerLogout: () => fetch(...)` (`bouton-deconnexion.tsx:15`) **résout** pour une réponse `500`/`401` — seul un rejet réseau est capté (`deconnexion.ts:29-31`, `catch` vide). Le type `Promise<unknown>` (`deconnexion.ts:15`) et l'absence de lecture de `response.ok` rendent la distinction impossible. Résultat : l'UI navigue vers `/login` et `router.refresh()` (`bouton-deconnexion.tsx:17-20`) **en faisant croire à une déconnexion réussie** alors que le cookie `session` (HMAC, **12 h**) peut rester valide si le POST n'a jamais été traité (réseau tombé après envoi, reverse-proxy 502, etc.). L'appelant `void executerDeconnexion(...)` (`:14`) **ne reçoit aucun signal d'échec** (`Promise<void>`, `deconnexion.ts:26`) : pas de retry, pas de message, pas de trace. | Scénario : poste partagé / session laissée ouverte — l'utilisateur croit s'être déconnecté, la session reste valide jusqu'à expiration. **Non exploitable à distance** ( SameSite=Lax → pas de logout CSRF ni de forçage distant, I5) → P2 et non P1. | Lire `const reponse = await envoyerLogout()` puis `if (!reponse.ok)` (où typer `envoyerLogout: () => Promise<{ ok: boolean }>`) : **relancer une fois**, ou au minimum propager un booléen `reussi` à l'appelant pour un message/état visible — **sans bloquer la navigation** (l'invariant best-effort du fichier doit être conservé). |
| **P2-2** | P2       | `src/components/bouton-deconnexion.tsx:15` (fetch) + `src/lib/deconnexion.ts:27-31,33-37` (séquentiel) | **Logout non borné (`AbortSignal` absent) alors que c'est un standard du repo.** `fetch("/api/auth/logout", { method: "POST" })` ne porte **aucun `AbortSignal.timeout(...)`** : `grep "AbortSignal.timeout" src/lib` → 8 occurrences (`webhooks.ts:142`, `registre-cache.ts:30`, `cles-api-registre.ts:37,76`, `modules-client.ts:39,76`, `sav-registre.ts:46`, `universign*`…), **0 ici**. Comme les 3 étapes sont **séquentielles et que la 1ʳᵉ est `await`ée avant la 2ᵉ** (`deconnexion.ts:28` puis `:34`), une requête qui pend retarde **indéfiniment la purge d'identité OpenReplay et la navigation** : le correctif P1-C09/T-046a devient inopérant précisément sur un réseau dégradé (cas d'usage exact d'une déconnexion), le bouton semble « mort ».                                                                                                                | Continuité d'identité de replay non purgée + navigation bloquée tant que le fetch pend (timeout TCP/undici pouvant atteindre des centaines de secondes).                                                                                              | `AbortSignal.timeout(5_000)` sur le fetch **et/ou** exécuter `reinitialiserIdentite()` **avant/independamment** du `await` du logout (la purge d'identité n'a aucune dépendance fonctionnelle au succès du POST — elle est d'ailleurs ré-exécutée au parcours `/login`, `openreplay.ts:392-394`).                                       |

#### P3

| ID       | Fichier:ligne                                                                       | Constat                                                                                                                                                                                                                                                                                                                                                                     | Recommandation                                                                                                                                        |
| -------- | ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| **P3-1** | `src/lib/deconnexion.ts:39`                                                         | **L'invariant « chaque étape est en best effort » (l.9-10) ne tient que pour les 2 premières étapes** : `naviguer()` est appelé **hors** `try/catch`. Si `router.push`/`router.refresh` lève, la promesse `executerDeconnexion` rejette, appelée en `void` (`bouton-deconnexion.tsx:14`) → **unhandled rejection** console, aucune trace métier.                            | Envelopper `naviguer()` dans un 3ᵉ `try/catch` vide (cohérent avec `:27-31` et `:33-37`), ou documenter pourquoi la navigation est réputée non lévée. |
| **P3-2** | `src/lib/deconnexion.test.ts` (67 l.)                                               | **Deux chemins d'échec non testés** : (a) réponse HTTP **non-2xx** (le `fetch` résolu sans lecture de statut — comportement actuel non spécifié, cf. P2-1) ; (b) `naviguer` qui **lève** (seul callback non protégé — cf. P3-1). Les 4 tests couvrent l'ordre (`:5-24`), le rejet réseau (`:26-38`), le reset qui lève (`:40-52`), les deux premiers qui lèvent (`:54-66`). | Ajouter les 2 cas dès le correctif P2-1 (test de non-régression du comportement retenu).                                                              |
| **P3-3** | `src/app/api/communaute/auth/deconnexion/route.ts` (hors périmètre strict, remonté) | **Route de déconnexion communauté sans aucun appelant UI** : `git grep "communaute/auth/deconnexion" -- src` → **1 hit = la route elle-même**. Soit la déconnexion communauté est inatteignable (session `session_communaute` jamais fermée côté client), soit elle est morte.                                                                                              | Fait remonté à COORD1 : confirmer l'appelant ou supprimer/instrumenter la route (audit dédié route si ouverture).                                     |

#### Info

| ID     | Fichier:ligne                                                                                      | Constat                                                                                                                                                                                                                                                                                                                                                                                                        |
| ------ | -------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **I1** | `src/lib/deconnexion.ts:1-40`                                                                      | **0 import, 0 entrée utilisateur** : contrôles zod / `validerCorps` / JSON `{ error }` / MATRICE **non applicables** (documenté, pas un défaut).                                                                                                                                                                                                                                                               |
| **I2** | `src/lib/deconnexion.ts`                                                                           | **`grep "console\.\|process\.env\|fetch(" → 0 occurrence`** : aucun `console.*`, aucune variable d'env (donc rien à dégrader silencieusement — règle AGENTS sans objet), le `fetch` est **injecté** (aucune URL codée en dur dans la lib, testable avec stubs — conforme au pattern AGENTS « logique pure + stubs »).                                                                                          |
| **I3** | `src/lib/deconnexion.test.ts:5-66`                                                                 | **Tests colocalisés présents et solides** : 4 tests, dont l'ordre exact `logout → réinitialisation → navigation` (`:23`) qui verrouille le fix P1-C09, et 3 chemins d'échec. Conforme AGENTS.md (Vitest, env node, aucune DB).                                                                                                                                                                                 |
| **I4** | `docs/synthese-p1-2026-12-30.md:28` vs `src/components/bouton-deconnexion.tsx:14-21`               | **Statut P1-C09 à mettre à jour** : la synthèse dit « à corriger (vérifié : aucun `discard`/`resetUserId`) », or le câblage **existe** depuis `b31001d` (`void executerDeconnexion({ … reinitialiserIdentite, … })`) et la lib de l'orchestration est née de ce fix. Le constat v0hf (fait sur l'état d'avant) est **périmé** ; la sous-catégorie « purge effectuée mais best effort » reste ouverte via P2-2. |
| **I5** | `src/app/api/auth/login/route.ts` (cookie `sameSite: "lax"` — cf. audits auth) + `src/proxy.ts:11` | **Logout CSRF impossible** : un POST cross-site n'embarque pas le cookie `SameSite=Lax` → la route ne voit aucun jeton ; aucun impact (elle renverrait 200 + suppression inoffensive). Aucun jeton CSRF à ajouter sur ce POST.                                                                                                                                                                                 |

---

## 4. Preuves (citations)

```ts
// src/lib/deconnexion.ts:9-10 (en-tête)
//   Chaque étape est en best effort : une étape qui échoue (réseau, tracker)
//   ne doit jamais empêcher les suivantes — en particulier la navigation.

// src/lib/deconnexion.ts:15, 22-31
export type EtapesDeconnexion = {
  envoyerLogout: () => Promise<unknown>;   // ← response.ok jamais lu (P2-1)
  ...
export async function executerDeconnexion({ ... }): Promise<void> {
  try {
    await envoyerLogout();
  } catch {
    // Best effort : la déconnexion se poursuit même si l'appel réseau échoue.
  }                                        // ← catch vide, aucun signal (P2-1)

// src/lib/deconnexion.ts:39   ← hors try/catch (P3-1)
  naviguer();
}

// src/components/bouton-deconnexion.tsx:14-20
  void executerDeconnexion({                       // ← void : aucun retour (P2-1)
    envoyerLogout: () => fetch("/api/auth/logout", { method: "POST" }),  // ← pas d'AbortSignal (P2-2), status ignoré (P2-1)
    reinitialiserIdentite,
    naviguer: () => { router.push("/login"); router.refresh(); },
  });

// src/app/api/auth/logout/route.ts:8-19 (contexte — la route elle-même est saine)
  try { if (jeton) revoquerSession(jeton); } catch { /* SESSION_SECRET absent : … dégradation silencieuse */ }
  const response = NextResponse.json({ ok: true });
  response.cookies.delete("session");           // ← toujours 200 : d'où la sévérité P2 et non P1

// src/lib/openreplay.ts:395-398 (contexte)
export function reinitialiserIdentite(): void { identiteCourante = null; void purgerSession(); }
```

- **Locks** : `docs/lock-t046a-bouton-deconnexion.md:7` → `statut : libéré (2026-12-30T19:29:12Z)` (cible : le composant, pas la lib) ; `docs/lock-t007bis-logout-revocation.md:7` → `statut: libéré`. **Aucun lock `locké` sur `src/lib/deconnexion.ts`** (re-scan final avant écriture).
- **Couverture nulle** : `git grep -n "deconnexion\.ts" -- docs` → 0 hit sur la lib elle-même.
- **Standard d'abondement** : `docs/coord-coord-20261230-015556-9310-report.md:98` (« tous les autres appels sortants du repo en posent un (AbortSignal.timeout 3-10 s, 7 occurrences) ») — le fetch du logout en est dérogé.
- **Provenance** : `git show -s --format="%h %ad %s" b31001d` → `b31001d 2026-12-30 20:28:01 +0100 fix(t-046a): deconnexion - reset identite openreplay + orchestration testable` (seul commit du fichier ; `deconnexion.test.ts` créée dans le même commit).

---

## 5. Aucun commit

**Aucun commit effectué.** Aucun fichier sous `src/**` modifié, aucun `npm`/`npx`/lint/test/build exécuté, aucun lock/registry/log/tasks touché. Seul fichier écrit : `docs/coord-audit-lib-deconnexion-20261230.md`.

---

## 6. Risques

1. **P2-1 non corrigé** : déconnexion « apparente » avec session potentiellement encore valide (12 h) sur poste partagé — risque réel mais **local et non distant**.
2. **P2-2 non corrigé** : sur réseau dégradé, purge d'identité + navigation bloquées → régression silencieuse du fix P1-C09 (la synthèse dira « corrigé » alors que le fix peut ne jamais s'exécuter).
3. **Risque de doublon** : la lib est le correctif de T-046a (FAIT, QA 4/4, commit `b31001d`) ; tout GO de correction doit se **séquencer avec le périmètre T-046a déjà livré** (R1/R4) et ne pas re-ouvrir le fix initial.
4. **Statut périmé de la synthèse** (I4) : risque que COORD1 compte encore P1-C09 comme « à corriger » alors que le câblage existe, ou au contraire le croie clos alors que P2-2 le fragilise.

---

## 7. Prochaine action

**Aucune correction sans GO** (mission lecture seule). Proposition de suite, dans l'ordre :

1. **COORD1** répond aux questions Q1-Q3 ci-dessous.
2. Sous GO : mini-tâche **1 fichier** — `src/lib/deconnexion.ts` (+ `deconnexion.test.ts` + `bouton-deconnexion.tsx` pour `AbortSignal`) corrigeant P2-1 (lecture `response.ok` + signal d'échec) et P2-2 (`AbortSignal.timeout(5_000)` / purge d'identité indépendante), avec les 2 tests P3-2. **Lock à poser sur les 3 fichiers avant toute écriture.**
3. Mettre à jour le statut de **P1-C09** dans `docs/synthese-p1-2026-12-30.md:28` (INFO I4) — à faire par COORD1 (hors de mon périmètre d'écriture).

---

## 8. Questions pour COORD1

- **Q1** — La section « zones non couvertes / **13 libs sans rapport** » annoncée dans `docs/synthese-p1-2026-12-30.md` **n'existe pas** dans le fichier en état (75 lignes ; une version plus longue citée par `coord-audit-webhooks-stripe.md` a disparu du disque). **M'enverrez-vous la liste exacte ?** Je l'aurais utilisée comme source primaire ; j'ai dû reconstituer le périmètre par élimination (§ 1). La lib retenue (`deconnexion.ts`) reste couverte par ce raisonnement — à confirmer si elle figure ou non dans votre liste.
- **Q2** — **GO correctif P2-1 + P2-2** sur `src/lib/deconnexion.ts` (+ 2 fichiers satellites) ? Aucun arbitrage produit requis : les 2 constats sont des correctifs techniques sans changement de comportement visible (la navigation reste non bloquée, conformément à l'invariant du fichier).
- **Q3** — **P3-3** : la route `/api/communaute/auth/deconnexion` semble **sans appelant** — faut-il un audit dédié de la déconnexion communauté, ou la considérer comme hors périmètre de la VAGUE A ?
