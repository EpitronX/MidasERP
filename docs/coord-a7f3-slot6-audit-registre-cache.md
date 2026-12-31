# Audit de régression lecture seule — `src/lib/registre-cache.ts`

- **Horodatage (ISO UTC)** : 2026-12-30T20:07:24Z
- **Slot** : 6/10 — Vague 1, coordinateur COORD2 (`coord-20261230-194902-a7f3`)
- **Branche** : `phase-2-conception-design` (aucun changement de branche, aucun commit)
- **Cible** : `src/lib/registre-cache.ts` (+ consommateurs et tests liés)
- **Contrainte locks** : `lock-t030-registre-cache.md` et `lock-audit-registre-cache-postfix.md` libérés, mais `git status --porcelain` affiche ` M src/lib/registre-cache.ts` = **WIP non committé d'un autre agent** → strictement en lecture, **zéro écriture de code**.
- **Statut** : **AUDIT FAIT**

---

## 1. Périmètre et éléments observés

| Élément                       | Constat                                                                                                                                                                                                                                                                                                                                                      |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Dernier commit (`git log -1`) | `c0f1acb Wed Dec 30 20:55:36 2026 +0100 fix(licence): T-048a — retrait du hunk T-030 embarqué par f6251ce + doc minimale`                                                                                                                                                                                                                                    |
| Historique récent du fichier  | `f6251ce` (T-048a, x-cle-interne + hunk T-030 embarqué), `5c5e90d` (C1-C6), `8fa390f` (P1 fail-open : borne de grâce + invalidation 403/404)                                                                                                                                                                                                                 |
| État WIP                      | ` M src/lib/registre-cache.ts` — 54 insertions / 10 suppressions ; `registre-cache.test.ts` **non modifié**                                                                                                                                                                                                                                                  |
| Consommateurs                 | `src/lib/vitrine-portfolio.ts:8` (`portfolioActif`), `src/lib/ged-activation.ts:13` (`gedActive`) — singletons module                                                                                                                                                                                                                                        |
| Appels en aval                | 14 sites : `src/app/vitrine/**`, `src/app/vitrine-informations/page.tsx:10`, `src/app/documents/page.tsx:21`, `src/app/mes-documents/page.tsx:21`, `src/app/parametres-vitrine/page.tsx:10`, routes `src/app/api/documents/**`, `src/app/api/moi/documents/route.ts:19`, `src/app/api/vitrine-informations/route.ts:23` — tous en `await` **sans try/catch** |
| Route registre opposée        | `src/app/api/licence/verifier/route.ts` (S2S `x-cle-interne`, quota 600/min, 404/403/429/503)                                                                                                                                                                                                                                                                |
| Tests                         | `src/lib/registre-cache.test.ts` — **18 tests, exécutés : `npx.cmd vitest run src/lib/registre-cache.test.ts` → 1 fichier / 18 tests PASSENT** (196 ms)                                                                                                                                                                                                      |

---

## 2. Réponse point par point (demandes du coordinateur)

### (1) Dégradation silencieuse — **CONFORME**

`registre-cache.ts:99-103` : `REGISTRE_URL` ou `CLIENT_ID` manquant → `{ type: "indisponible", raison: "non_configure" }`, **aucun fetch, aucune exception**. URL non-https/malformée → refus avant tout appel réseau (`:106-108`). Corps invalide / JSON cassé / extracteur en échec / champ absent → indisponible (`:134-155`). Aucun chemin du module ne peut lever : `verifier()` renvoie toujours un `boolean`.

### (2) Délais / timeout — **CONFORME MAIS AVEC RÉSERVE (voir P2-2)**

`registre-cache.ts:122` : `AbortSignal.timeout(3000)` — timeout borné à 3 s couvrant en-têtes + corps (le signal annule aussi la lecture du body). Après échec : repli immédiat. Réserve : l'état **sans aucune valeur en cache** n'a aucun backoff → un fetch (jusqu'à 3 s) est refait à **chaque** appel pendant une panne (P2-2).

### (3) Cohérence du cache / isolation — **CONFORME (INFO-1)**

Le cache est une **closure par instance** (`dernierResultat` / `dernierAppel` / `dernierSucces`, `:87-96`), pas une map partagée : instances = singletons module (`vitrine-portfolio.ts:8`, `ged-activation.ts:13`). TTL borné : défaut 5 min (`:28`), plafond 30 min (`:29`), normalisation `bornerDureeCache` (`:73-78`). `CLIENT_ID` lu à chaque interrogation (`:100`) mais **pas inclus dans la clé de cache** : sans effet dans l'architecture « un conteneur = un client » (isolation par infrastructure, AGENTS.md), résiduel seulement si `CLIENT_ID` changeait en cours de vie du process.

### (4) Comportement 5xx / timeout — **DÉFAUT (P2-1)**

- **Timeout / erreur réseau** → `indisponible` : une valeur `true` en cache est resservie au maximum **5 min** (`DUREE_GRACE_MS`, `:33`, contrôle `:206-214`), puis bascule **fail-closed `false`** (`:217-219`). Une valeur `false` en cache est resservie au-delà (dernierAppel repoussé à chaque échec `:204`) → dégradation « fail-closed prolongée », acceptable côté sécurité.
- **5xx (et 429/404/403… tout non-2xx)** → classement `refus` (`:128-130`) : **invalidation immédiate du cache** (`dernierResultat = false`, `:194-200`), aucun repli, aucun cache périmé servi — une panne de la base du registre (qui répond **503**, `licence/verifier/route.ts:153-161`) coupe les options payantes de tous les conteneurs clients instantanément, alors que la route elle-même documente l'inverse.

### (5) Erreurs non attrapées — **CONFORME (INFO-2)**

Tous les points d'échec sont dans des `try/catch` : `fetch` (`:119-126`), `reponse.json()` (`:133-137`), `safeParse` zod (`:142-145`), appel à `extraire` (`:148-152`). Aucun `await` non protégé côté module ; les 14 consommateurs qui font `await portfolioActif()` / `await gedActive()` sans `try/catch` sont donc sûrs (la promesse ne peut pas rejeter). Pas de risque d'erreur 500 causée par ce module.

### (6) Tests existants — **18/18 verts, couverture partielle (P2-3, P3-1)**

Couverts : garde https/malformée, validation zod (3 cas), TTL défaut/plafond/durées hors bornes, repli réseau, refus 403, repli « pas de config », en-tête `x-cle-interne` (présent/absent).
**Non couverts** : expiration de la grâce `DUREE_GRACE_MS`, classement 5xx/429, timeout réel (`AbortSignal`), raisons `json_invalide` / `extraction` / `champ_absent`, **et toute la logique du WIP** (`DUREE_REPLI_MANUEL_MS` non importée dans le test).

### (7) `git log` — voir tableau §1.

---

## 3. Findings

### P2-1 — Les 5xx/429 du registre sont classés « refus » : coupure immédiate de licence, en contradiction avec la route registre

- **Fichier : ligne** — `src/lib/registre-cache.ts:128-130` (+ `:194-200`) vs `src/app/api/licence/verifier/route.ts:154-157` et `:30-31`.
- **Explication** — `if (!reponse.ok) return { type: "refus", statut: … }` traite **tout** non-2xx (donc 502/503/504/429) comme un refus explicite : le cache `true` est invalidé (`dernierResultat = false`, `dernierSucces = 0`) et l'option est coupée **immédiatement**, sans fenêtre de grâce. Or la route registre déclare à la ligne 154-157 : « Un 503 JSON signale une indisponibilité transitoire (à distinguer d'un refus 4xx) : le consommateur (registre-cache) bascule alors sur son repli borné **plutôt que de couper la licence pour une panne de base** » — le code ne fait pas cela. Les deux commentaires de la route (`:30-31` « désactivation immédiate » vs `:154-157` « repli borné ») se contredisent, et seul le premier décrit le code réel. Impact : panne DB du registre → tous les clients perdent portfolio/GED/… malgré un cache `true` frais (< 5 min) ; un pic qui déclenche le quota 429 (`route.ts:83-91`) a le même effet.
- **Correction recommandée** — Distinguer statuts : `4xx` (401/403/404/409/410…) → `refus` (comportement actuel conservé, fail-closed) ; `5xx` et `429` → `indisponible` (grâce bornée 5 min puis fail-closed). Aligner les deux commentaires de `route.ts`. Alternative minimale : ne classifier `refus` que pour `status < 500 && status !== 429`. Ajouter les tests associés.

### P2-2 — Aucun backoff dans l'état « jamais eu de valeur » : un fetch (≤ 3 s) par requête utilisateur pendant la panne

- **Fichier : ligne** — `src/lib/registre-cache.ts:170-181` (branche cache exige `dernierResultat !== undefined`) vs `:204` (`dernierAppel = maintenant` jamais consulté dans cet état) et `:221-244` (branche `undefined`).
- **Explication** — Le commentaire « backoff (dernierAppel mis à jour) » (`:202-203`) ne s'applique que si une valeur a déjà été stockée. Dans l'état `dernierResultat === undefined` (registre configuré mais injoignable/invalid depuis le démarrage), **chaque appel** relance `interrogerRegistre()` → un `fetch` avec timeout 3 s. Tous les `await portfolioActif()/gedActive()` en tête de page/route (`src/app/vitrine/page.tsx:54`, `src/app/documents/page.tsx:21`, `src/app/api/documents/route.ts:38`, …) s'accumulent donc une latence de jusqu'à ~3 s **par appel** pendant la panne (pire cas : blackhole réseau ; ECONNREFUSED échoue vite). Cela contredit l'esprit D13 (« non bloquant ») bien que le timeout soit borné. Les retours du repli manuel (`:232-234`) ne stockent rien → l'état reste `undefined` → le phénomène persiste pendant toute la fenêtre de 30 min du WIP.
- **Correction recommandée** — Appliquer le backoff aussi dans l'état `undefined` : si `maintenant - dernierAppel < dureeCache` (état `undefined`), ne pas re-fetcher et servir directement le repli manuel/`false`. Ou introduire un « negative cache » court (ex. 30-60 s) distinct du TTL nominal.

### P2-3 — WIP T-030 sans aucune couverture de test (règle QA avant commit)

- **Fichier : ligne** — `src/lib/registre-cache.ts:41, :90-96, :163-166, :221-244` ; `src/lib/registre-cache.test.ts` (non modifié dans le WIP — `git diff --stat` ne montre que `registre-cache.ts`).
- **Explication** — Le WIP introduit `DUREE_REPLI_MANUEL_MS` (exporté), l'amorce `debutRepli`, l'avertissement unique `repliManuelSignale` et le fail-closed borné : **aucun test** ne les exerce (le test n'importe ni `DUREE_REPLI_MANUEL_MS` ni ne manipule cette fenêtre). Or c'est précisément le correctif d'un audit P1 (T-030) : le risque de régression silencieuse est élevé, et la règle projet impose QA avant commit.
- **Correction recommandée** — Ajouter dans `registre-cache.test.ts` (faux timers `Date`) : (a) `repliEnvVar=true` + registre injoignable → `true` dans la fenêtre ; (b) au-delà de `DUREE_REPLI_MANUEL_MS` → `false` + exactement un `console.warn` ; (c) la fenêtre n'est jamais réarmée ; (d) un `refus` 403 prime sur le repli manuel.

### P3-1 — Lacunes de couverture restantes

- **Fichier : ligne** — `src/lib/registre-cache.test.ts` (globalement).
- **Explication** — Non testés : expiration de la grâce 5 min sur cache `true` (bascule fail-closed, `:206-219`), un 5xx (aujourd’hui classé refus — test figeant le comportement à revoir avec P2-1), timeout `AbortSignal` réel, raisons `json_invalide`/`extraction`/`champ_absent`, refus 404 vs 403, non-réarmement du backoff.
- **Correction recommandée** — Compléter après arbitrage P2-1 (les tests 5xx doivent suivre la décision).

### P3-2 — Pas de déduplication des appels en vol

- **Fichier : ligne** — `src/lib/registre-cache.ts:161-183`.
- **Explication** — Deux requêtes concurrentes (pages parallèles ou 2 vérificateurs sur une même requête) déclenchent 2 `fetch` identiques : en phase de panne (état `undefined`, cf. P2-2) cela multiplie les attentes de 3 s et la charge sur le registre (quota 600/min côté serveur, `licence/verifier/route.ts:59-60`).
- **Correction recommandée** — Mémoriser la promesse en cours (`inFlight`) et la partager entre appelants.

### INFO-1 — Isolation du cache / `CLIENT_ID`

Cache par closure, singletons module ; pas de fuite inter-clients dans l'architecture « conteneur dédié par client » (jamais de `client_id` applicatif, AGENTS.md). Réserve : `CLIENT_ID` (`:100`) n'entre pas dans la clé — si la variable changeait en cours de vie (tests, redémarrage de process partagé), une valeur TTL resterait servie. Aujourd'hui non applicable (env figée au démarrage du conteneur) ; à documenter si le module devait jamais tourner multi-tenants.

### INFO-2 — Aucun risque de promesse rejetée non catchée

Tous les chemins de `interrogerRegistre()` sont protégés (voir §2-(5)) ; les consommateurs sans `try/catch` sont donc sûrs. `console.warn` ne peut pas faire rejeter.

### INFO-3 — Duplication du garde-fous https

`estUrlRegistreSecurisee` (`registre-cache.ts:63-69`) est recopiée dans `src/lib/modules-client.ts:78` (commentaire « Copie de estUrlRegistreSecurisee »), cf. aussi `sav-registre.ts`. Candidat à facteurisation unique dans un `src/lib/` — hors périmètre de cet audit (aucune écriture).

### INFO-4 — Cohérence historique du WIP

`c0f1acb` a retiré « le hunk T-030 embarqué par f6251ce » ; le WIP ré-introduit volontairement ce correctif fail-closed borné de façon isolée et documentée → cohérent avec la levée des locks T-030. Aucune trace de stash/checkout effectué par ce sous-agente.

---

## 4. Analyse du WIP (`git diff -- src/lib/registre-cache.ts`, lecture seule)

**Nature des modifications** (+54 / −10) :

1. Commentaires de tête enrichis (documentant le fail-closed borné T-030, lignes 9-27 du fichier).
2. Nouvelle constante exportée `DUREE_REPLI_MANUEL_MS = 30 min` (`:41`) + commentaire.
3. Nouveaux états de closure : `debutRepli` (amorcé au premier appel, jamais réarmé, `:90-96`, `:163-166`) et `repliManuelSignale` (avertissement unique, `:96`).
4. Remplacement de `return process.env[repliEnvVar] === "true";` par la fenêtre bornée + avertissement unique + `return false` (`:221-244`).
5. Reformataage cosmétique d'un `if` (`:176-180`) — aucun changement sémantique.

**Verdict : AMÉLIORE les points audités, sans les dégrader.**

- **Point 1 (dégradation silencieuse)** : améliore — toujours aucune exception levée, toujours aucun appel réseau ajouté (vérifié : aucun `fetch` nouveau) ; le repli manuel devient fail-closed **borné** au lieu d'un « oui » permanent du process (ferme le P1 T-030 « repliEnvVar=true réactive le droit sans jamais avoir joint le registre »).
- **Point 2 (timeout)** : neutre — timeout 3 s inchangé ; le défaut de backoff (P2-2) est **préexistant** (l'ancien code avait le même état `undefined`), le WIP ne l'introduit pas mais l'expose 30 min de plus via la fenêtre manuelle.
- **Point 3 (cache)** : neutre — structure de cache identique.
- **Point 4 (5xx)** : neutre — classement `refus` inchangé (P2-1 préexistant).
- **Point 5 (rejets)** : neutre/conforme.
- **Point 7 (tests)** : **aggrave transitoirement** le défaut — le WIP ajoute de la logique testable sans un seul test (P2-3) : à compléter avant commit.
- **Effet de bord dev à documenter** : sans registre, `VITRINE_PORTFOLIO_ACTIVE=true` / `MODULE_GED_ACTIF=true` cesse de valoir après 30 min d'uptime du process (avertissement unique en log) ; comportement voulu T-030, mais à mentionner dans le runbook/dev README.

**Aucune régression détectée dans le WIP.**

---

## 5. Questions pour COORD1

1. **Arbitrage P2-1** : faut-il traiter `5xx`/`429` comme `indisponible` (grâce 5 min puis fail-closed) au lieu de `refus` ? C'est un changement de comportement de licence sous panne du registre — qui tranche : biz-logic ou architect ? (Les commentaires de `licence/verifier/route.ts:30-31` et `:154-157` se contredisent et devront être alignés dans le même task.)
2. **Ordre de reprise du WIP** : le commit du correctif T-030 doit-il attendre l'ajout des tests (P2-3) dans le même commit, ou un commit de code suivi immédiatement d'un commit de tests ?
3. **P2-2 (backoff état `undefined`)** : à corriger dans le même task que le WIP, ou task séparé ? Impact latence 3 s/reqête en cas de panne du registre, concernant les pages vitrine/documents.
4. **P3-1/P3-2** : à placer en dette technique (backlog) ou ignorés pour la vague 1 ?
5. Confirmation que le lock `lock-audit-registre-cache-postfix.md` couvre bien le diff WIP observé (54+/−10) — l'auteur du WIP doit déclarer son lock avant reprise d'écriture sur ce fichier (règle R4 : 1 fichier = 1 agent).

---

**Statut : AUDIT FAIT** — lecture seule respectée : aucune écriture de code, aucun lock/bus modifié, aucun commit/push/checkout/stash, aucun question à l'utilisateur. Seul fichier créé : ce rapport (`docs/coord-a7f3-slot6-audit-registre-cache.md`). Commandes exécutées : `git status/log/diff` (lecture), `npx.cmd vitest run src/lib/registre-cache.test.ts` → **18/18 verts**.
