# Audit P1 lecture seule — `src/app/pages-publiques` (2 pages)

- **ID / owner** : `coord-20261230-160427-ff3b` — lock `docs/lock-audit-ff3b-pages-publiques.md` (statut `locké`).
- **Date** : 2026-12-30 (UTC+1). **Mode** : LECTURE SEULE — aucun correctif, aucune commande npm, aucun commit, seul fichier écrit = ce livrable.

---

## 1. Périmètre

**Audité (2 fichiers, writable = 0) :**

- `src/app/pages-publiques/page.tsx` (69 l.)
- `src/app/pages-publiques/[id]/page.tsx` (42 l.)

**Contexte ouvert en lecture seule (non compté comme périmètre) :** `src/app/pages-publiques/[id]/page-publique-form.tsx`, `src/lib/expiration-pages.ts`, `src/lib/pages-publiques-quota.ts`, `src/db/schema-metier.ts:454-469`, `src/lib/validation.ts:271-279`, `src/proxy.ts:70-102`, `src/lib/autorisation.ts:127-130` (MATRICE `pagesPubliques`), `src/app/pilotage/page.tsx:63-77` (patron), `src/components/barre-navigation.tsx:40-42,138-140`.

**Non ouverts (interdits respectés) :** `src/app/api/pages-publiques/**` (audit k9t4/7k2m), `src/app/layout.tsx`, zones `vitrine|store|contacts|documents|prospection|support|sav|webhooks|finance lot25`, `src/lib/auth.ts`, `src/app/pages-publiques/nouveau/page.tsx` (hors lock ; seul le lien qui y mène, `page.tsx:40`, est constaté).

**Étapes préalables (rapportées) :**

- Mémoire : `wmic OS get FreePhysicalMemory /Value` → **`FreePhysicalMemory=8529804` KB** (~8,1 Go) > seuil 2 500 000 KB.
- Re-scan locks : grep `pages-publiques` / `pages publiques` / `pagesPubliques` sur `docs/lock-*.md` → seules occurrences = **mon lock ff3b** (actif) et `lock-t046b-audit-recon.md` (libéré, périmètre vitrine/login). `lock-audit-c411-pages-gardes.md` toujours présent mais **statut `libéré`** (`:6`) → ré-acquisition conforme. **Aucun autre lock actif ne couvre `src/app/pages-publiques/**`.**
- `git status --porcelain -- src/app/pages-publiques` → **vide** (working tree propre sur le périmètre ; le working tree sale est sur `layout.tsx`, hors périmètre, non touché).

**Cadre (E06 / DF3) :** `src/proxy.ts` exige une **session** pour toute page hors `CHEMINS_PUBLICS` (`proxy.ts:81-91` ; `pages-publiques` **absent** de la liste `:8-63`, grep 0) mais **jamais le rôle** sur les pages (filet RBAC limité à `/api/*`, `proxy.ts:96-99`). Toute revendication « accessible sans session » est donc hors classe de constat (DF3 rétractée) : seuls comptent **bypass de rôle / défense en profondeur**. Constat de base non re-démontré : couche unique = proxy (session présente) + lien de nav masqué (`barre-navigation.tsx:138-140`).

---

## 2. Constats

### P1 — 0

Aucun P1 : aucune des 2 pages n'est atteignable sans session (proxy), aucune donnée identifiant/financière, aucune écriture dans ces fichiers. Le motif DF3 (« accessible sans session ») est rétracté et n'est pas réutilisé ici.

### P2 — 1

#### P2-A — **Bypass de rôle sur les 2 pages RSC : MATRICE `pagesPubliques` (admin + gestionnaire seuls) non appliquée côté page, brouillons `publie=false` inclus** *(confirmé — antériorité c411, non recompté comme nouveauté ; calibration P2 argumentée ci-dessous)*

- **Preuves fichier:ligne** :
  - Aucune garde avant `db` : grep `verifierJetonSession|estAutorise|verifierDroit|redirect(` sur `src/app/pages-publiques/**` → **0 occurrence** (attendu 0, confirmé).
  - Liste lue sans aucun filtre : `page.tsx:11-14` (`db.select().from(pagesPubliques)` — pas de `where`, donc **brouillons `publie=false` et pages expirées inclus**, `schema-metier.ts:462` défaut `publie` et `:467` `expireLe`) ; fiche lue par id : `[id]/page.tsx:19-23`.
  - Rendu des brouillons : `page.tsx:51-57` — la colonne « Publiée » affiche `Non` pour chaque ligne non publiée ; l'UUID de chaque ligne (dont brouillons) est distribué en href `page.tsx:54` → chaîne d'accès direct à la fiche `[id]`.
  - Fiche transmise au client : `[id]/page.tsx:39` (`<PagePubliqueForm page={page} />`) — ligne **complète** (`titre`, `contenu`, `photoUrls`, `publie`, `expireLe`, `createdAt`) dans le flight RSC.
  - MATRICE : `autorisation.ts:127-130` = `administrateur` [lecture/écriture/suppression] + `gestionnaire` [lecture/écriture] **seulement** → `pilotage`, `mc`, `artiste`, `editeur` sont deny-by-default.
  - Couche unique confirmée : `proxy.ts:84-91` (présence de session uniquement), `proxy.ts:96-99` (RBAC réservé à `/api/`), `barre-navigation.tsx:40-42` + `:138-140` (`estAutorise` = filtre de présentation).
- **Justification** : 4 des 6 rôles (dont `artiste`, qui n'a *aucun* droit table-wide et n'accède qu'à `/api/moi/*`) lisent la liste complète et les fiches en saisissant l'URL directement, alors que l'API homologue répond 403. L'audit API affirmait précisément l'inverse : `docs/coord-audit-docs-20261230.md:96` — « MATRICE stricte … aucune lecture de brouillon (`publie=false`) ni de page expirée par un rôle hors équipe » — **vrai côté API (3 niveaux), faux côté UI** : c'est exactement ce que cette page délivre. Aucune PII/montant → la classe reste « bypass de rôle / défense en profondeur », pas une fuite de données.
- **Calibration** : c411 a classé la famille `pages-publiques` ×3 en **P3** (`coord-20261230-160431-c411-report.md:397`, liste « données non identifiantes ») mais a **reclassé la classe transverse en P2** (`:727` PC1 → « lot racine garde de rôle pages RSC »). Je retiens **P2** (aligné :727 + MATRICE stricte 2/6 rôles + exposition des brouillons) et signale la divergence P2/P3 pour arbitrage (§5).
- **Recommandation** : patron `pilotage/page.tsx:64-77` appliqué aux 2 pages (voir §4, R1) ; rattachement au lot ouvert `conflits.md` #31 / #455 (1 fichier = 1 agent, R4).

### P3 — 5 (3 nouveaux + 2 confirmés)

#### P3-1 — `params.id` non validé en uuid avant `eq()` → `22P02` = 500 au lieu de `notFound()` *(NOUVEAU sur ce fichier ; motif transverse connu eaa3)*

- **Preuves** : `[id]/page.tsx:16` (`const { id } = await params` sans contrôle) → `:22` (`eq(pagesPubliques.id, id)`) ; aucun `try/catch` dans les 42 lignes ; `notFound()` présent `:25-27` mais **jamais atteint** pour un id malformé : Postgres lève `invalid input syntax for type uuid` (`22P02`) → DrizzleQueryError → **500 framework** au lieu du 404 attendu. Fail-closed : aucune donnée exposée, requête Drizzle paramétrée (pas d'injection).
- **Justification** : même motif documenté sur les pages sœurs `[id]` par eaa3 (`coord-20261230-160415-eaa3-report.md:138` V-P3-1 lieux, `:153` L-ID-P3-1, `:170` L-ADH-P3-3, `:387` P2-2 ; « helper UUID partagé inexistant (~30 pages `[id]`) ») — **mais aucune occurrence sur `pages-publiques/[id]/page.tsx` dans les rapports** (grep docs sur `22P02|uuid` + `pages-publiques` → 0). Compté P3 (aligné eaa3 V-P3-1, page non sensible, session requise).
- **Recommandation** : `z.string().uuid()` sur `id` → `notFound()` (ou 400) avant toute requête DB ; idéalement le helper d'uuid partagé déjà proposé eaa3 (~30 pages `[id]`).

#### P3-2 — Liste : `select()` table entière sans projection ni bornage alors que 4 colonnes seulement sont rendues *(NOUVEAU)*

- **Preuves** : `page.tsx:11-14` (`select()` = toutes les colonnes, `schema-metier.ts:455-468`, dont `contenu` complet et `photoUrls`), **aucun `.limit()`** (grep `.limit(` → 0 dans `page.tsx`), rendu `page.tsx:51-64` n'utilise que `titre`, `date`, `publie`, `expireLe` + `id` ; `export const dynamic = "force-dynamic"` (`:8`) → round-trip complet à **chaque** requête.
- **Justification** : impact = coût/payload inutiles + **risque latent** (toute colonne ajoutée au JSX plus tard fuira dans le HTML sans revue de sécurité — raisonnement « projection minimale » de `coord-audit-ff3b-page-artistes.md:42` I-1). Frère RSC du constat B2 côté API (`coord-audit-docs-20261230.md:105` : GET liste « toutes les colonnes, dont `contenu` » → reco projection ; sur ce fichier côté page : **non noté**). Aucune PII en plus du HTML déjà rendu → P3.
- **Recommandation** : projection `{id, titre, date, publie, expireLe}` + `.limit(500)` (patron de la reco B2).

#### P3-3 — Affordance « Nouvelle page » rendue sans droit `ecriture` *(NOUVEAU sur ce fichier ; patron = adherents P3-4)*

- **Preuves** : `page.tsx:40` (`<Link href="/pages-publiques/nouveau">Nouvelle page</Link>` rendu inconditionnellement) vs MATRICE `ecriture` = admin + gestionnaire seulement (`autorisation.ts:127-130`).
- **Justification** : `pilotage`/`mc`/`artiste`/`editeur` cliquent, arrivent sur le formulaire (hors périmètre, non audité ici) et échoueront au POST (403 côté route API, déjà conforme B1) → bouton mort, message d'erreur générique. Même classe exacte que `coord-audit-ff3b-page-adherents.md:96-99` (**P3-4**, « affordance d'écriture sans droit `ecriture` », calibré P3) — **non noté sur ce fichier** (grep docs : aucune occurrence). Aucune faille : le serveur refuse → P3 UX seulement.
- **Recommandation** : n'afficher le lien que si `estAutorise(role, "pagesPubliques", "ecriture")` (cohérent avec le filtre de la barre), ou accepter le lien mort et documenter.

#### P3-4 — `headers().get("host")` reflété dans le snippet iframe *(CONFIRMÉ — antériorité m7wq :803, non recompté)*

- **Preuves** : `page.tsx:16-17` (`const origine = \`https://${enTetes.get("host")}\``) → `:18` (snippet `<iframe src="${origine}/widget">`) → rendu `:34` (`<code>{codeIframe}</code>`).
- **Analyse (complément de m7wq)** : le snippet est rendu comme **enfant React** → échappement HTML systématique, **aucune injection XSS/attribut possible** (aucun `dangerouslySetInnerHTML` dans les 2 fichiers, grep 0). `force-dynamic` (`:8`) = pas de cache full-route à empoisonner → cache poisoning **non avéré**. Risque résiduel réel = **hôte d'origine contrôlé par la requête** (Host reçu du client derrière Traefik) → un snippet affichant `https://<hôte-attaquant>/widget` copié-collé par l'utilisateur sur son site = iframe/lien d'apparence légitime (phishing de basse intensité). Déjà noté **P3** par m7wq (`coord-coord-20261230-140008-m7wq-report.md:803` : « en-tête `Host` injecté dans le snippet `<iframe>` affiché (`pages-publiques/page.tsx:17-18,34`) ») → **confirmé, non recompté**.
- **Recommandation** : origine dérivée d'une configuration fixe (env `APP_ORIGIN`/`NEXT_PUBLIC_URL`, repli sur le Host) ou remplacement par un chemin relatif documenté dans l'encadré.

#### P3-5 — Double appel `estExpiree(page.expireLe)` dans le même rendu *(CONFIRMÉ — antériorité 4b17 :277, non recompté)*

- **Preuves** : `page.tsx:60` appelle `estExpiree` dans l'interpolation alors que la condition `page.expireLe ?` `:59` est évaluée en amont — 2 évaluations de `new Date()` (`expiration-pages.ts:20-23`) → recompute + risque théorique de bascule de jour entre les deux (affichage « 2026-12-30 (expirée) » incohérent à minuit). Noté **P3-4** par 4b17 (`coord-coord-20261230-160429-4b17-report.md:277`, cite explicitement `pages-publiques/page.tsx:60`) → **confirmé, non recompté**.
- **Recommandation** : calculer `const expiree = page.expireLe ? estExpiree(page.expireLe) : false;` une seule fois avant le JSX.

### Info — 4

#### I-1 — `?renouvellement=` sans validation de valeur : **vérifié sain** *(réponse à l'axe 4b)*

- **Preuves** : `[id]/page.tsx:17` (lecture du param) → `:32` (`renouvellement === "en_cours"`) et `:38` (`renouvellement === "annule"`). **Égalité stricte sur 2 littéraux** → toute autre valeur (injection HTML, script, chaîne longue) n'affiche **rien** ; la valeur n'est jamais réinterpolée dans le HTML, jamais traitée comme confiance (uniquement deux bannières de texte constant). Aucun XSS, aucun open-redirect, aucune action serveur déclenchée par le param. Aucune note antérieure sur ce point → vérification livrée, **aucune action**.

#### I-2 — Expiration / quota / `notFound()` : comportements **voulus et cohérents** *(axe 5 — confirmés, non défaillants)*

- `notFound()` (`[id]/page.tsx:25-27`) = barrière **correcte et unique** pour une ligne absente ; la seule faiblesse de cette barrière est l'id non uuid (P3-1), pas le principe.
- **Expiration non bloquante sur la fiche = voulu** : la fiche est une page d'administration — elle doit rester éditable et **rénovable** après expiration (le mécanisme de renouvellement vit précisément ici : `page-publique-form.tsx:80-89`, message `role="alert"` + bouton « Renouveler »). La liste expose l'état (`page.tsx:59-61` : `expireLe` + « (expirée) »). Côté public, le filtrage est bien fait ailleurs (`vitrine` : `publie = true` + `estExpiree`, `coord-audit-vitrine-portfolio.md:46`) — hors périmètre, non re-démontré.
- **Quota/palier non vérifié côté page = cohérent** : `pages-publiques-quota.ts` est un helper pur d'évaluation (`:7-22`) appelé **exclusivement** à la création côté API (quota serveur, déjà audité `coord-audit-docs-20261230.md` B4/B5 — routes exclues ici) ; une page liste/fiche n'a aucun motif de re-compter un plafond. Aucune action.

#### I-3 — Échappement et rendu : **sains** *(confirmé)*

- Aucun `dangerouslySetInnerHTML` dans les 2 fichiers (grep 0) ; le snippet passe par enfant React (`page.tsx:33-35`) ; l'unique `dangerouslySetInnerHTML` de la famille passe par `rendreTexteRiche` (échappement avant transformation, `page-publique-form.tsx:126` — audit T2 : « XSS stockée = 0 faille sur tout le périmètre », `coord-audit-docs-20261230.md:188`) ; `force-dynamic` explicite sur les 2 pages (`page.tsx:8`, `[id]/page.tsx:7`) → pas de rendu figé/stale. **Confirmé conforme, aucune action.**

#### I-4 — A11y / UX mineur *(NOUVEAU)*

- **Preuves** : `<table>` sans `<caption>` ni `scope` sur les `<th>` (`page.tsx:41-49`) ; `date` brute `AAAA-MM-JJ` non localisée `fr-FR` (`:56`) ; aucun `metadata`/titre de page sur les 2 pages ;.UUID distribués en href (`:54`) — amplifie P2-A (chaîne d'accès direct admin).
- **Justification** : même classe que I-6 de `coord-audit-ff3b-page-adherents.md:111` (a11y/UX mineur, « non noté ») — **non noté sur ce fichier**. Aucune action sécuritaire ; noté pour complétude.

---

## 3. Points forts

1. **Session exigée en amont sur tout le périmètre** : `pages-publiques` absent de `CHEMINS_PUBLICS` (`proxy.ts:8-63`, grep 0) → redirection `/login` sans session (`proxy.ts:84-91`) ; E06 respecté, aucune zone publique par accident.
2. **Requêtes Drizzle 100 % paramétrées** : `eq(pagesPubliques.id, id)` (`[id]/page.tsx:22`), `.limit(1)` (`:23`) — pas d'injection SQL possible, y compris sur un id malformé (échec = `22P02`, fail-closed).
3. **`notFound()` propre sur ligne absente** (`[id]/page.tsx:25-27`) — pas d'oracle d'existence via différenciation de message.
4. **`force-dynamic` explicite** sur les 2 pages (`page.tsx:8`, `[id]/page.tsx:7`) → pas de cache périmé sur un contenu édité en continu.
5. **Bannière `renouvellement` en égalité stricte** (`[id]/page.tsx:32,38`) — valeur de query jamais réinterpolée ni traitée en confiance (I-1).
6. **État d'expiration visible et actionnable côté admin** : colonne « Expire le » + « (expirée) » (`page.tsx:59-61`) et, sur la fiche, alerte `role="alert"` + bouton « Renouveler » (`page-publique-form.tsx:80-89`) — le renouvellement (et donc le revenu palier gratuit) est sans friction.
7. **Statut de publication explicite** : colonne « Publiée » Oui/Non (`page.tsx:57`) — aucun état masqué à l'administrateur ; le défaut `publie=true` (`schema-metier.ts:462`) est contraire et documenté.
8. **Aucune écriture dans ces 2 pages** : mutations déléguées à l'API qui, elle, est conforme en 3 niveaux RBAC (`coord-audit-docs-20261230.md:95` B1) — la surface d'écriture exposée ici est nulle.
9. **Lien `/vitrine` de contextualisation** (`page.tsx:24-26`) et encadré iframe avec `loading="lazy"` (`:18`) : bonnes pratiques de perfs/accessibilité de base.

---

## 4. Recommandations

**R1 — (P2-A) Garde de rôle en tête des 2 pages, patron `src/app/pilotage/page.tsx:64-77` :**

```ts
// en tête de PagesPubliquesPage() et PagePubliquePage(), avant tout await db
const magasinCookies = await cookies();
const session = verifierJetonSession(magasinCookies.get("session")?.value ?? "");
if (!session || !estAutorise(session.role, "pagesPubliques", "lecture")) {
  redirect("/"); // ou notFound() pour masquer l'existence
}
```

- Variante recommandée : helper partagé `exigerSession("pagesPubliques", "lecture")` (déjà proposé c411 Q33) pour éviter 2 copies.
- Droit `ecriture` exigé sur `/pages-publiques/nouveau` (hors périmètre ici — à affecter séparément, 1 fichier = 1 agent, R4).
- **Ne pas** ouvrir de correctif avant l'arbitrage du lot racine `conflits.md` #31 / #455.

**R2 — (P3-1) Valider `params.id` en uuid** avant `eq()` → `notFound()` ; partager le helper avec les ~30 pages `[id]` (motif eaa3).

**R3 — (P3-2) Projection + bornage sur la liste** : `select({ id, titre, date, publie, expireLe })` + `.limit(500)` (patron reco B2).

**R4 — (P3-4) Origine du snippet** : dériver de `APP_ORIGIN`/`NEXT_PUBLIC_URL` (repli documenté sur Host) ou afficher un chemin relatif ; couvre aussi l'enjeu `Host` connu côté API (y9ra, `coord-audit-docs-20261230.md:50`).

**R5 — (P3-3) Filtre d'affichage du lien « Nouvelle page »** selon `estAutorise(role, "pagesPubliques", "ecriture")` — UX, le serveur refuse déjà.

**R6 — (P3-5) Calcul unique de `estExpiree`** avant le JSX (`page.tsx:60`).

**R7 — Non-régression** : si Q33 (c411) tranche pour un test de non-régression plutôt qu'un helper, inclure explicitement `/pages-publiques` dans le périmètre du test (voir §5 : le lot « 23 P2 » de Q33 ne couvre pas ces pages).

---

## 5. Déduplication (honneteté : confirmé = non recompté comme trouvaille)

| Antériorité | Ce qui est déjà noté | Verdict sur cet audit |
|---|---|---|
| `coord-20261230-160431-c411-report.md:397` | Sweep 111 pages : `pages-publiques` ×3 dans les **29 P3** « mono-couche » | **P2-A confirmé, NON recompté** comme nouveauté. *Divergence de calibration signalée* : c411 :397 = P3 famille, c411 **:727** (PC1) a reclassé la **classe transverse en P2** → j'aligne sur :727 + l'angle nouveau « MATRICE stricte + brouillons » → **arbitrage COORD1 attendu (P2 vs P3)**. |
| `c411-report.md:571, :727` | Proxy ne teste que la *présence* de session ; `estAutorise` jamais appelé sur les pages | Constat de base, **non recompté** (cf. cadre §1). |
| `c411-report.md:413` (Q33) | Question ouverte : helper `exigerSession()` pour **les 23 pages P2** OU test proxy | **Point d'attention nouveau** : ces 2 pages sont dans le lot **P3** (29) de c411 :397 → si Q33 est résolue « helper uniquement pour les 23 P2 », `/pages-publiques` restera **sans défense en profondeur** malgré une MATRICE 2/6 rôles. Demander l'extension du périmètre de Q33. |
| `docs/coord-audit-docs-20261230.md:38, :54, :191` (T5) | UI `pages-publiques` **exclue** de l'audit docs par lock c411 (« constat page RSC sans garde de rôle non relevé ici ») | Explique l'absence de doublon : c411 n'a fait qu'une **classification par famille**, pas d'analyse fichier:ligne. **Cet audit = 1er passage détaillé** sur les 2 fichiers. Lock c411 **libéré** (`lock-audit-c411-pages-gardes.md:6`) → ré-acquisition conforme. |
| `coord-audit-docs-20261230.md:96` | « MATRICE stricte … aucune lecture de brouillon par un rôle hors équipe » (point solide **API**) | **Invalide côté UI** — c'est précisément l'angle nouveau intégré à P2-A (brouillons `publie=false` rendus `page.tsx:51-57`). Compté une seule fois, dans P2-A. |
| `coord-coord-20261230-140008-m7wq-report.md:803` | Host injecté dans le snippet iframe (`page.tsx:17-18,34`), P3 | **P3-4 confirmé, non recompté** ; j'ajoute l'analyse échappement React + `force-dynamic` (pas de XSS ni de cache poisoning avéré). |
| `coord-coord-20261230-160429-4b17-report.md:277, :284` | Double `estExpiree` (`page.tsx:60`) P3-4 ; affichage expiration Info (`page.tsx:6,60`) | **P3-5 et I-2 confirmés, non recomptés.** |
| eaa3 (`eaa3-report.md:138, :153, :170, :387`) | Id non uuid → `22P02` → 500 au lieu de `notFound()` sur les pages `[id]` ; helper inexistant (~30 pages) | Motif **connu** ; occurrence sur **`pages-publiques/[id]/page.tsx` non notée nulle part** (grep docs) → **P3-1 compté comme nouveau** (calibré P3 comme V-P3-1). |
| `coord-audit-ff3b-page-adherents.md:96-99, :111` (P3-4, I-6) | Affordance d'écriture sans droit `ecriture` ; a11y `<table>` sans caption/scope | **P3-3 et I-4 comptés comme nouveaux sur CE fichier** (patrons repris, jamais appliqués à `pages-publiques`). |
| `coord-audit-vitrine-portfolio.md:46` | Côté public : filtre `publie = true` + `estExpiree` sur `/vitrine` | Public OK, **hors périmètre**, non recompté. |
| k9t4 / 7k2m + `coord-audit-docs` Routes B/C/D | Routes API `pages-publiques` : RBAC 3 niveaux, quotas, TOCTOU, env, audit… | **Non rouvertes** (interdit respecté) ; utilisées uniquement comme contexte (B1/B4/B5). |
| `conflits.md` #31, #455 | Chantier transverse « ~70 pages Server Components sans garde de rôle » | P2-A y est **rattaché, non recompté en lot séparé** ; correctif = arbitrage global, pas de PR parallèle ici. |

**Bilan de nouveauté honnête** : **4 constats réellement nouveaux** (P3-1 uuid, P3-2 projection liste, P3-3 affordance, I-4 a11y) + **1 vérification nouvelle** (I-1 `renouvellement` = sain) ; les 5 autres (P2-A, P3-4, P3-5, I-2, I-3) sont des **reconfirmations d'antériorités**, explicitement non recomptées comme trouvailles.

---

## 6. QA / périmètre respecté

Aucun fichier `src/` modifié (lecture seule), aucune commande npm, aucune zone interdite ouverte (`api/pages-publiques/**`, `layout.tsx`, `nouveau/page.tsx`, `auth.ts` non lus), aucun commit. Écriture limitée à ce livrable (UTF-8).

---

**Bilan : 0 P1 / 1 P2 / 5 P3 / 4 Info** — dont nouveautés : 0 P1 / 0 P2 / 3 P3 / 2 Info (I-1 vérification saine) ; 5 reconfirmations explicitement non recomptées (P2-A, P3-4, P3-5, I-2, I-3).
