# Arbitrage E06 — Pages RSC : 9 P1 (coord-audit-pages-rsc) vs 0 P1 (c411, 111 pages)

- **Agent** : subagent reconnaissance (lecture seule) — **aucun fichier `src/**` ni `docs/**` modifié**, seul ce rapport créé ; **aucun commit**, aucune commande lint/build/test.
- **Branche** : `phase-2-conception-design` (non committé).
- **Règle COORD1 à appliquer** : `P1` = page exposant des données métier **sans vérification de droit ET sans garde de rôle** ; `P2` sinon.
- **Rapports départagés** : `docs/coord-audit-pages-rsc-20261230.md` (9 P1 / 16 pages) vs `docs/coord-20261230-160431-c411-report.md` VAGUE 5 (0 P1 / 111 pages, 23 P2, 29 P3, ~31 Info, DF3 rétracté — lock `docs/lock-audit-c411-pages-gardes.md:6` libéré).

---

## 1. FAITS (vérifiés dans le code, pas dans les rapports)

1. **Les 9 pages P1 listées par `coord-audit-pages-rsc-20261230.md:61` existent toutes et sont toutes relues ici** : `releves-bancaires/page.tsx`, `paiements/page.tsx`, `paiements/[id]/page.tsx`, `echeances/page.tsx`, `echeances/[id]/page.tsx`, `financements/page.tsx`, `financements/[id]/page.tsx`, `consentements/page.tsx`, `consentements/[id]/page.tsx`. **Aucune** ne lit la session, ne vérifie un rôle, ni ne redirige (lectures complètes des 9 fichiers : ni `cookies()`, ni `verifierJetonSession`, ni `redirect`/`notFound()` de garde — `notFound()` ne concerne que l'absence d'id).
2. **La garde globale `src/proxy.ts` EXISTE et est ACTIVE** (contrairement à ce qu'affirme le rapport 9 P1 : « 0 garde serveur », « lisibles par tout visiteur anonyme » = **faux**). Preuves :
   - `src/proxy.ts:81-91` : lecture du cookie `session` → `verifierJetonSession` → **401 JSON pour `/api/*`, `redirect /login` pour toute page non publique** ;
   - `src/proxy.ts:104-106` : `config.matcher = ["/((?!_next/static|_next/image|favicon.ico).*)"]` ;
   - `src/proxy.ts` est le seul fichier de ce type (`src/middleware.ts` **absent**) et `package.json:45` → `"next": "16.5.3"` : convention **Next 16 `proxy.ts` (ex-`middleware.ts`, export `proxy`)** — vérifié par recherche web (nextjs.org « Renaming Middleware to Proxy ») ;
   - **preuve d'exécution sur le build présent dans l'arbre** : `.next/server/functions-config-manifest.json` contient `functions["/_middleware"]` (`runtime: nodejs`, matcher identique à `config.matcher`) ; le chunk compilé `.next/server/chunks/[root-of-the-server]__1tw6d8iqvh5w5._.js` contient littéralement la fonction `"proxy"`, le tableau `CHEMINS_PUBLICS` compilé (`cH=["/login",...,"/api/public"]`) et `config.matcher`.
   - **artefact trompeur confirmé (analyse de c411 exacte)** : `.next/server/middleware-manifest.json` **et** `.next/server/middleware/middleware-manifest.json` affichent `"middleware": {}` ; tout auditeur ne lisant que ce manifest conclut à tort « pas de middleware ».
3. **Aucun des 10 chemins de l'échantillon n'est dans `CHEMINS_PUBLICS`** (`src/proxy.ts:8-63`, test `startsWith` ligne 73) : `/releves-bancaires`, `/paiements`, `/echeances`, `/financements`, `/consentements` (≠ `/confidentialite`), `/billets` → **tous redirigés vers `/login` si anonyme**.
4. **Le proxy ne contrôle JAMAIS le rôle sur les pages** : `src/proxy.ts:81-91` ne teste que la validité du jeton ; le filet RBAC (`verifierRbacCentralise`, lignes 93-99) n'est appelé que si `pathname.startsWith("/api/")`, et `src/lib/rbac-middleware.ts:18-45` ne liste que des préfixes `/api/*`. **Conséquence : toute session authentifiée de n'importe quel rôle (`artiste`, `mc`, `editeur`…) peut charger les 9 pages.**
5. **Le seul contrôle de rôle côté nav est côté client** : `src/components/barre-navigation.tsx:139` (`estAutorise(role, section.table, "lecture")`) — lien masqué, URL directe ouverte. `src/app/layout.tsx:55-59` rend les enfants sans session, mais le layout n'est jamais atteint sans session (proxy en amont).
6. **Seule page de l'échantillon avec vraie garde de rôle en dehors : aucune** — le bon pattern reste `src/app/pilotage/page.tsx:64-77` (`cookies()` → `verifierJetonSession` → contrôle `["administrateur","gestionnaire","pilotage"]` → `redirect("/")` **avant** toute requête DB).
7. **MATRICE (`src/lib/autorisation.ts`) confirme l'exclusion de rôles** sur les tables des 9 pages : `relevesBancaires:257-261` (admin/gestionnaire/pilotage), `paiements:54-58`, `echeances:64-69` (…+mc), `financements:70-74`, `consentements:113-116` (**admin/gestionnaire seulement**), `billets:48-53` (admin/gestionnaire/mc/pilotage). Un rôle exclu par la MATRICE lit donc la donnée via la page, alors que l'API refuse (`verifierDroit` + RBAC proxy).
8. **Aucun test de non-régression sur `src/proxy.ts`** : grep `proxy` dans `src/**/*.test.ts` → 0 hit (les 11 hits sont des commentaires sur le proxy Drizzle `src/db`).
9. **Échantillon 10 (page « 0 P1 » de c411 choisie = `billets/page.tsx`)** : c411 l'a classée **P2** (c411-report:340, « contactNom, prix ») ; relecture : aucun contrôle de session/rôle en page, rend `contactNom` (PII), `prix`, `dateAchat`, `source` — confirmé sensible et non protégé par rôle.
10. **Découverte hors échantillon** : `consentements/nouveau/page.tsx:8-10` charge la **table `contacts` entière** (`id, nom`) sans garde → le rapport 9 P1 l'a classée **P2 à tort** (sous-classification : PII de tous les contacts).
11. **Recoupement c411 ↔ rapport 9 P1** : c411 a couvert `consentements ×3` et `releves-bancaires` (classées **P2 « mono-couche »**), mais **pas** `paiements`, `echeances`, `financements` (exclues « finance/lot25 ×15 », c411-report:337) — le « 0 P1 » de c411 **ne porte donc pas sur 6 des 9 pages** signalées P1.

---

## 2. TABLEAU — échantillon de 10 pages

Lecture retenue (règle proposée, §3) : **le proxy est une garde d'AUTHENTIFICATION, pas une garde de ROLE** → il ne satisfait ni « vérification de droit » ni « garde de rôle » au sens littéral de la règle COORD1.

| #   | Page                                     | Session/rôle lus en page ? | Garde serveur présente ?  | Données sensibles ?                                                                      | Verdict                                    | Justification                                                                                                                                      |
| --- | ---------------------------------------- | -------------------------- | ------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `src/app/releves-bancaires/page.tsx`     | Non (db dès l.17)          | Proxy auth **uniquement** | **Oui** : montants, libellés bancaires, table `contacts` entière (l.48-50)               | **P1**                                     | MATRICE `relevesBancaires` exclut `mc`/`artiste`/`editeur` ; aucun contrôle de rôle → tout rôle non autorisé lit les relevés + l'annuaire contacts |
| 2   | `src/app/paiements/page.tsx`             | Non (l.8-20)               | Proxy auth                | **Oui** : `montantSaisi`/`montantCalcule`                                                | **P1**                                     | MATRICE `paiements` exclut `mc`/`artiste` ; montants rendus sans contrôle                                                                          |
| 3   | `src/app/paiements/[id]/page.tsx`        | Non (l.15-30)              | Proxy auth                | **Oui** : `select()` **ligne complète** (l.17-21) + listes événements/artistes + Chatter | **P1**                                     | idem ; payload RSC complet transmis au formulaire client                                                                                           |
| 4   | `src/app/echeances/page.tsx`             | Non (l.8-12)               | Proxy auth                | **Oui** : `select()` table entière, `montant` (l.36)                                     | **P1**                                     | MATRICE `echeances` ; aucun contrôle de rôle                                                                                                       |
| 5   | `src/app/echeances/[id]/page.tsx`        | Non (l.14-20)              | Proxy auth                | **Oui** : ligne complète (l.16-20)                                                       | **P1**                                     | idem                                                                                                                                               |
| 6   | `src/app/financements/page.tsx`          | Non (l.7-8)                | Proxy auth                | **Oui** : `montantDemande`/`montantObtenu` (l.31-32)                                     | **P1**                                     | MATRICE `financements` ; aucun contrôle de rôle                                                                                                    |
| 7   | `src/app/financements/[id]/page.tsx`     | Non (l.15-20)              | Proxy auth                | **Oui** : ligne complète (l.16-20)                                                       | **P1**                                     | idem                                                                                                                                               |
| 8   | `src/app/consentements/page.tsx`         | Non (l.8-19)               | Proxy auth                | **Oui** : **PII + RGPD** (`contactNom` l.15/l.38, type d'accord)                         | **P1**                                     | MATRICE `consentements` = admin/gestionnaire **seulement** (`:113-116`) : même `pilotage`/`mc` sont censés être exclus                             |
| 9   | `src/app/consentements/[id]/page.tsx`    | Non (l.13-28)              | Proxy auth                | **Oui** : ligne complète + table `contacts` entière (l.26-28)                            | **P1**                                     | idem                                                                                                                                               |
| 10  | `src/app/billets/page.tsx` _(c411 : P2)_ | Non (l.8-21)               | Proxy auth                | **Oui** : `contactNom` (PII), `prix`                                                     | **P1** (P2 sous lecture « proxy = garde ») | MATRICE `billets:48-53` exclut `artiste`/`editeur` ; aucun contrôle de rôle — **même critère que les 9**                                           |

**Corrections dérivées (hors échantillon, non re-vérifiées individuellement)** : `consentements/nouveau` → **P1** (contacts entier, fiche 10) au lieu de P2 ; les 23 P2 de c411 dont `utilisateurs ×2` (emails, MATRICE admin seul), `adherents ×3`, `dons ×2`, `sav ×2`, `artistes/[id]`, `mouvements ×2`, `echanges ×3`, `questionnaires/[id]/statistiques` remplissent le **même critère** (sensible + proxy seul) → promotion à confirmer par re-scan.

---

## 3. RÈGLE DE GRÉ À RETENIR (proposition motivée)

**Règle E06 (lecture littérale de la consigne COORD1, retenue) :**

> **P1** = page exposant des **données sensibles** (montants, PII, RGPD, emails, données bancaires) **sans vérification de droit ni garde de rôle côté serveur**. La barrière d'**authentification** globale `src/proxy.ts` (session HMAC valide) **ne compte pas** comme garde de rôle : elle ne lit jamais le rôle pour les pages (RBAC proxy limité à `/api/*`, `proxy.ts:93-99`). Elle compte comme _barrière d'accès_ au sens P3/Info.
> **P2** = donnée sensible **avec** contrôle de rôle en page (ou donnée **non** sensible en mono-couche proxy).
> **P3** = structurel / non sensible, aucun montant ni PII.
> **Info** = publique par design (`CHEMINS_PUBLICS`) ou garde complète en page.

**Pourquoi cette lecture plutôt que l'inverse :**

- C'est le **texte même** de la règle COORD1 : « sans vérification de droit **ET** sans garde de rôle » — le proxy ne fait ni l'un ni l'autre (preuve §1.4).
- Le modèle de sécurité du projet est **deny-by-default par rôle** (AGENTS.md : MATRICE obligatoire, `verifierDroit` sur chaque route) : un rôle que la MATRICE exclut (`artiste` sur les relevés bancaires, `mc` sur les consentements, `editeur` sur les emails utilisateurs) lit la donnée par la page alors que l'API le refuse → **bypass d'autorisation réel**, exactement le cas « lien masqué / URL directe » que le projet qualifie de P1 récurrent (`coord-audit-pages-rsc:13`).
- c411 lui-même recommande un `exigerSession()` en tête de ses 23 P2 « défense en profondeur » (c411-report:344) : il constate la faiblesse, il ne l'avalise pas comme suffisante.

**Lecture alternative (si COORD1 tranche « toute barrière serveur = garde »)** : les 9 → **P2 mono-couche**, `0 P1` de c411 validé, rapport 9 P1 à corriger sur ses faits (« 0 garde serveur » = faux). C'est le seul point de bifurcation — **Q1 ci-dessous**.

**Corrections factuelles obligatoires quel que soit le tranchage :**

- `coord-audit-pages-rsc-20261230.md:12` (« pages lisibles par tout visiteur anonyme ») et `:7` (« 0 garde serveur trouvée ») sont **faux** : `src/proxy.ts` redirige les anonymes vers `/login` (preuve build §1.2) — le rapport a ignoré `proxy.ts` (piège de l'artefact manifest vide, déjà documenté par c411).
- Le `0 P1 / 111 pages` de c411 est **factuellement exact** (faits) mais **ne couvre pas 6 des 9 pages** (exclues lot25) et repose sur l'équivalence auth = garde, non sur le critère « garde de rôle ».

---

## 4. LISTE CORIGÉE (sous la règle E06 proposée)

**P1 confirmés par re-vérification (11)** : les 9 du rapport `coord-audit-pages-rsc` **+ `billets/page.tsx`** (promotion depuis P2 c411) **+ `consentements/nouveau/page.tsx`** (promotion depuis P2 rapport 9 P1 — table `contacts` entière).

**P1 dérivés du tableau c411, à confirmer par re-scan avant fix (~16)** : `utilisateurs` ×2, `adherents` ×3, `dons` ×2, `sav` ×2, `echanges` ×3, `mouvements` ×2, `artistes/[id]`, `questionnaires/[id]/statistiques` (c411-report:340 — mêmes caractéristiques : sensible + proxy seul). Total potentiel ≈ **27 P1**.

**P2 maintenus (6)** : `lieux` ×3 (non sensible), `paiements/nouveau`, `echeances/nouveau`, `financements/nouveau` (formulaires, écriture bloquée côté API). **Info** : les 7 pages à garde propre (`pilotage`, `erreurs`, `retours-utilisateurs`, `parametres-financiers`, `mes-*`) et les 21 pages publiques par design.

**Réponse aux deux questions de départ :**

- **Les 9 P1 tiennent-ils ? → OUI comme verdict** (les 9 réunissent bien « sensible + aucun droit + aucun rôle »), **NON comme justification** (leur argument central « aucun garde-fou, lisible en anonyme » est réfuté par `src/proxy.ts`).
- **Le `0 P1` de c411 est-il défendable ? → partiellement** : ses faits sont exacts et sa rétractation DF3 est **validée** (preuve build re-trouvée), mais sa conclusion généralisée **n'est pas défendable sous la règle littérale COORD1** (ni sous « garde de rôle ») et son périmètre excluait 6 des 9 pages.

---

## 5. PREUVES (citations)

- `src/proxy.ts:70-91` : `if (CHEMINS_PUBLICS.some(...)) return NextResponse.next();` → `const jeton = request.cookies.get("session")?.value; const session = jeton ? verifierJetonSession(jeton) : null; if (!session) { … pathname.startsWith("/api/") ? 401 : redirect /login }` — **auth uniquement, aucun test de rôle**.
- `src/proxy.ts:93-99` : `if (pathname.startsWith("/api/")) { const refusRbac = verifierRbacCentralise(request, session.role); … }` — RBAC **API seulement**.
- `src/proxy.ts:104-106` : `export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] }`.
- `src/proxy.ts:73` : `pathname.startsWith(chemin)` (risque `/storeX` public — constat c411).
- `.next/server/functions-config-manifest.json` : `functions: { "/_middleware": { runtime: "nodejs", matchers: [...] } }` → proxy **actif au build**.
- `.next/server/middleware-manifest.json` et `.next/server/middleware/middleware-manifest.json` : `"middleware": {}` → **artefact trompeur** (cause de l'erreur DF3).
- `.next/server/chunks/[root-of-the-server]__1tw6d8iqvh5w5._.js` (230 Ko) : `a.s(["config",0,{matcher:[…]},"proxy",0,function(a){… cH=["/login",…,"/api/public"] …}])` → code proxy compilé + liste des publics.
- `package.json:45` : `"next": "16.5.3"` (convention `proxy.ts` = ex-`middleware.ts`, confirmée par recherche web nextjs.org).
- `src/app/pilotage/page.tsx:64-77` : pattern de garde de rôle attendu (`cookies()` → `verifierJetonSession` → liste de rôles → `redirect("/")` avant DB).
- `src/lib/autorisation.ts:48-58, 64-74, 113-116, 257-261` : MATRICE des 6 tables de l'échantillon (exclusions de rôles).
- `src/components/barre-navigation.tsx:139` : seul filtre de rôle = nav côté client.
- `src/app/layout.tsx:55-59` : `session ? <SuiviErreursClient>{children}</SuiviErreursClient> : children` (jamais atteint sans session grâce au proxy).
- `src/lib/rbac-middleware.ts:18-45` : tous les préfixes RBAC commencent par `/api/`.
- Lectures intégrales des 10 pages de l'échantillon : **zéro** `cookies`/`verifierJetonSession`/`redirect`/`estAutorise` dans les handlers ; `consentements/nouveau/page.tsx:8-10` : `db.select({ id, nom }).from(contacts)` **table entière**.
- `src/middleware.ts` : **absent** (glob) ; aucun `*.test.ts` ne couvre `src/proxy.ts` (grep).

---

## 6. AUCUN COMMIT

Aucun fichier `src/**` modifié, aucun fichier `docs/**` modifié hors création de ce rapport, **aucun `git commit`**, aucune commande `lint`/`build`/`test` lancée, aucun bus touché. Seule écriture : `docs/coord-arbitrage-e06-pages.md`. (Les artefacts `.next/**` ont été **lus** seulement.)

---

## 7. RISQUES

1. **Bifurcation non tranchée** : si COORD1 valide l'lecture « proxy = garde », les 9 redeviennent P2 → **ne lancer aucune vague de fixes sur la base de ce rapport avant le Q1**.
2. **~16 promotions P1 dérivées** (inventaire c411) non re-vérifiées une par une : les corriger sans re-scan risque des faux positifs (ex. une page `sav` qui aurait une garde non relevée).
3. **Zéro test sur `src/proxy.ts`** : la seule barrière globale peut casser silencieusement (refactor Next, renommage, `startsWith` maladroit) sans que CI ni audits ne le voient.
4. **Piège d'artefact manifest** : tout nouvel auditeur relisant `.next/server/middleware-manifest.json` conclura à nouveau « 0 middleware » (à documenter dans `master-directives.md`, proposition déjà ouverte par c411).
5. **Rapport 9 P1 contient une fausseté factuelle consolidée** (`:7`, `:12`) : si la synthèse consolide cette phrase, elle induira la prochaine vague en erreur.
6. **`startsWith` sur `CHEMINS_PUBLICS`** (`proxy.ts:73`) : une future route `/vitrineX`, `/storeX`, `/communauteX` serait publique par accident (constat c411 non corrigé).
7. **6 des 9 pages n'ont jamais été vues par c411** (exclues lot25) : le « 0 P1 » ne les couvre pas — ne pas le présenter comme une validation de ces pages.

---

## 8. PROCHAINE ACTION

1. **Soumettre Q1 (QCM) à COORD1** — définition de « garde de rôle » : (a) contrôle du rôle serveur (proxy exclu) → **11 P1 re-vérifiés + ~16 promotions à confirmer**, ou (b) toute barrière serveur (proxy inclus) → **0 P1, les 9 passent P2**, rapport 9 P1 à corriger sur ses faits.
2. Selon la réponse : soit lancer la **vague E-pages** (helper `verifierAccesPage(roles)` copié sur `pilotage/page.tsx:64-77`, rôles listés depuis la MATRICE, appelé **avant** toute requête DB) sur les 11 P1 confirmés, puis re-scan des ~16 dérivés ; soit, en lecture (b), se limiter à un **test de non-régression sur `src/proxy.ts`** + helper en défense en profondeur (option déjà posée par c411, question 33).
3. Dans les deux cas : corriger/documenter la fausseté « 0 garde serveur » du rapport `coord-audit-pages-rsc` et valider la rétractation DF3 (preuves re-trouvées ici).

---

## 9. QUESTIONS POUR COORD1

- **Q1 (QCM — bloquante)** : « garde de rôle » = **contrôle serveur du rôle** (proxy exclu → les 9 = P1, `0 P1` c411 rejeté) **OU** **toute barrière serveur dont le proxy d'auth** (→ les 9 = P2, `0 P1` c411 validé) ?
- **Q2** : valider le qualificatif **« sensibles »** dans « données métier » (montants/PII/RGPD/emails/bancaire) ? Sans lui, la règle littérale classerait P1 les ~53 pages sans garde, y compris `lieux`, `evenements` (absurde).
- **Q3** : valider la promotion **`consentements/nouveau` → P1** (table `contacts` entière sans garde) au lieu du P2 du rapport 9 P1 ?
- **Q4** : autoriser un **re-scan dédié des ~16 pages P2 de c411** (utilisateurs, adherents, dons, sav, echanges, mouvements, artistes/[id], statistiques) pour confirmer les promotions avant toute vague de fixes ?
- **Q5** : créer un **test de non-régression sur `src/proxy.ts`** (aucun aujourd'hui) dans les deux cas de figure — GO ?
- **Q6** : corriger `startsWith` → comparaison par segment exact dans `CHEMINS_PUBLICS` (question 34 de c411, toujours ouverte) — GO ?

_Fin du rapport — lecture seule, création de `docs/coord-arbitrage-e06-pages.md` uniquement, aucun commit._
