# Audit P1 lecture seule — Pages UI questionnaires : `src/app/questionnaires/page.tsx` + `src/app/questionnaires/[id]/statistiques/page.tsx` (2026-12-30)

- **Mode** : LECTURE SEULE — aucun fichier `src/` modifié, aucun lock posé ni libéré, aucun commit, aucune commande npm, aucune question utilisateur. **Seul fichier créé : `docs/coord-audit-ff3b-pages-questionnaires.md`** (ce rapport).
- **Branche** : `phase-2-conception-design` (`git status --porcelain -- src/app/questionnaires` → **propre** au démarrage).
- **Modèle** : `docs/coord-audit-statistiques-20261230.md` (sévérités P1/P2/P3/INFO, `fichier:ligne`, constat + preuve + recommandation, chiffres exacts en fin).
- **Légende** : **P1** = exploitable sans condition rare · **P2** = faille réelle sous conditions précises · **P3** = robustesse/convention/sécurité défensive · **INFO** = conforme ou comportement assumé.
- **Classe de constat imposée (rétractation DF3, `coord-20261230-160431-c411-report.md:378-386`)** : « accessible sans session » est invalidé (`src/proxy.ts:81-91` exige une session pour toute page) → les écarts relevés ici sont classés **bypass de rôle / défaut de défense en profondeur**, jamais « fuite anonyme ».

---

## Périmètre

### Étape 0 — prérequis

| Contrôle | Résultat |
|---|---|
| Mémoire (`wmic OS get FreePhysicalMemory /Value`) | **8 560 376 Ko libres** (≈ 8,2 Go) — largement au-dessus du seuil 2 500 000 Ko |
| Re-scan locks (`grep -i "questionnaire" docs/lock-*.md` → 26 matches, 15 lignes `statut: locké`) | **Aucun lock `locké` ne cite `src/app/questionnaires/page.tsx` ni `src/app/questionnaires/[id]/statistiques/page.tsx`** (grep ciblé `questionnaires/(page\|\[id\]/statistiques)` dans `docs/lock-*.md` → **0 match**) |
| `lock-audit-4b17-questionnaire-stats` | **`libéré`** confirmé (`docs/lock-rapport-bus-horodatages-20261230.md:43`, cible = `src/lib/questionnaire-stats.ts`) |
| `lock-audit-hdz4-questionnaires-id` | **`libéré`** confirmé (`docs/lock-rapport-bus-horodatages-20261230.md:81` — lock orphelin purgé automatiquement ; cible = `src/app/api/questionnaires/[id]/route.ts`) |
| Locks actifs listés au scan (hors périmètre) | `lock-t025` (drizzle/0022), `lock-t024` (limiteur.ts), `lock-t055` (api/erreurs), `lock-t056` (lib/erreurs.ts), `lock-coord-git`, `lock-drizzle`, `lock-audit-23vr-artiste-form`, `lock-audit-4b17-page-mes-evenements`, `lock-audit-hdz4-communaute`, `lock-p1b-materiel-form-version`, `lock-audit-4b17-page-billets-nouveau`, `lock-audit-ff3b-pages-publiques` (liste interne) — **0 ne couvre le périmètre** |
| `git status --porcelain -- src/app/questionnaires` | **vide** (aucun WIP concurrent sur les cibles) |
| `docs/coord-tasks.md` — tâche `EN_COURS` sur ce périmètre ? | **Aucune** (T-023/T-024/T-025/T-049/T-050/T-054/T-055/T-056 ciblent d'autres fichiers) |
| **STOP** | **Non déclenché** — 0 lock actif, 0 tâche concurrente |

### Arbre exact retenu (2 fichiers, 85 lignes)

```
src/app/questionnaires/
├── page.tsx                                     53 l.  liste (RSC)
└── [id]/
    └── statistiques/
        └── page.tsx                             32 l.  coquille (RSC)
```

### Contexte lu en lecture seule (non modifié, non recompté)

`src/app/questionnaires/[id]/page.tsx` (déjà noté eaa3:59-86, **0 P1 — non refait**), `src/app/questionnaires/nouveau/page.tsx` (95 l., preuve du constat P3-3), `src/app/questionnaires/[id]/statistiques/statistiques-questionnaire.tsx` (85 l., composant client enfant), `src/db/schema-metier.ts` (tables `questionnaires` L526-535, `reponses_questionnaire` L553-561 dont `repondantNom`/`repondantEmail` L558-559), `src/lib/autorisation.ts` (MATRICE `questionnaires` L135-141, `estAutorise` L277-279, `verifierDroit` L286-302), `src/proxy.ts` (L8-63, L81-101), `src/app/pilotage/page.tsx:63-77` (patron de garde), `src/app/erreurs/page.tsx:14-22` (variante du patron), `src/components/barre-navigation.tsx:50-52,139`, `src/app/api/questionnaires/route.ts` + `src/app/api/questionnaires/[id]/statistiques/route.ts` (API homologues), `docs/coord-audit-questionnaires-20261230.md` (routes A-F), `docs/coord-audit-statistiques-20261230.md:62` (mes pages citées en contexte), `docs/coord-20261230-160415-eaa3-report.md` (baseline), `docs/coord-20261230-160431-c411-report.md:378-400` (sweep 111 pages + rétractation DF3), `docs/coord-arbitrage-e06-pages.md:48,80`.

**Zones interdites non ouvertes** : contacts, documents, prospection, support, sav, webhooks, vitrine, store, finance lot25, `src/app/layout.tsx`, `src/lib/auth.ts`, `src/app/api/**` (routes déjà auditées — lues uniquement pour la cohérence UI/API).

### Axe 1 — qui a `questionnaires:lecture` et qui lit en URL directe ce que l'API refuse ?

- **MATRICE `questionnaires` (`autorisation.ts:135-141`)** : `administrateur` = L/E/S · `gestionnaire` = L/E · **`mc` = lecture** · **`pilotage` = lecture** (« uniquement ce droit dans tout l'ERP »). **`artiste` et `editeur` absents** → deny-by-default (`estAutorise`, `:277-279`, `?? false`).
- **Proxy = session seulement** : `proxy.ts:81-91` teste la présence d'une session (redirect `/login` sinon), **jamais le rôle** ; le filet RBAC `proxy.ts:96-99` ne couvre que `pathname.startsWith("/api/")` → **les 2 pages RSC ne sont jamais filtrées par rôle** (E06).
- **Lecteurs non autorisés en URL directe** : **`artiste`** et **`editeur`** (et tout rôle futur ajouté à la MATRICE sans y être inscrit) ouvrent `/questionnaires` et `/questionnaires/{uuid}/statistiques` alors que l'API homologue leur renvoie **403** (`api/questionnaires/route.ts:9-10` → `verifierDroit(…, "lecture")` ; `api/questionnaires/[id]/statistiques/route.ts:19-20`, même refus). Seule défense = le lien masqué dans la navigation (`barre-navigation.tsx:50-52` section `{ href: "/questionnaires", table: "questionnaires" }`, filtrée `estAutorise(…, "lecture")` `:139`).
- **Cohérence avec l'audit eaa3 sur `[id]/page.tsx`** : exactement le même défaut, gradué **P2-1** côté fiche (eaa3:69-78) et **P3-5 « voisin »** côté 2 pages sœurs (eaa3:86) — mes 2 cibles sont donc les **sœurs jamais corrigées** du même motif ; 0 P1 sur `[id]/page.tsx` et 0 P1 ici (classe DF3 rétractée).

---

## Constats

### P1 — aucun (0)

**Justification du 0 P1** : le proxy exige une session pour les 2 pages (`proxy.ts:81-91`, E06) ; aucun contenu sensible n'est servi anonymement ; la classe DF3 (« sans session ») est rétractée. Les écarts de rôle réels sont **confirmés et non recomptés** (section Dédup : CONF-1, CONF-2) — ils sont notés depuis eaa3:86 et le sweep c411.

### P2 — aucun nouveau (0)

Le candidat P1/P2 le plus fort (bypass de rôle sur la page `statistiques`, **« à confirmer par re-scan »** selon `coord-arbitrage-e06-pages.md:48,80`) est traité en Dédup CONF-2 : le re-scan confirme le **bypass** mais **invalide le critère « donnée sensible rendue en HTML serveur »** pour ce fichier (contenu serveur = `titre` uniquement, cf. I1) → pas de promotion, pas de nouveau constat P2.

### P3 — 4 constats

| # | Fichier:ligne | Constat + preuve + justification | Recommandation |
|---|---|---|---|
| **F1** | `src/app/questionnaires/[id]/statistiques/page.tsx:14,16-20` | **`params.id` jamais validé en UUID avant `eq(questionnaires.id, id)`** alors que la clé est `uuid("id")` (`schema-metier.ts:527`) : `/questionnaires/abc/statistiques` déclenche l'erreur Postgres **`22P02`** (« invalid input syntax for type uuid ») hors try → **500** (page d'erreur Next) **au lieu du `notFound()` 404** déjà présent `:22-24` pour l'absence de ligne. Fail-closed, aucune donnée exposée ; **motif système déjà noté sur d'autres fichiers** (eaa3 P3-1 sur `[id]/page.tsx:15-21`, `coord-audit-statistiques` C2 sur l'API, e9ad B4 lieux) **mais jamais sur ce fichier** → nouveauté localisée. | Valider `id` en UUID en tête de handler (`z.string().uuid()` ou helper partagé) → `notFound()` ; idéalement un helper unique pour les ~30 pages `params.id` (chantier Q8/Q10 eaa3). |
| **F2** | `src/app/questionnaires/page.tsx:15-18` | **`db.select()` sans projection** : les **8 colonnes** de la table `questionnaires` sont lues (`schema-metier.ts:526-535` : `id`, `titre`, `description`, `statut`, `accesPublic`, `modele`, `createdBy`, `createdAt`) alors que le rendu n'utilise que **3** (`titre` `:42`, `statut` `:45`, `accesPublic` `:46`) + `id` (`:39,41`) → `description`, `modele`, `createdBy`, `createdAt` interrogés pour rien. Lecture serveur seule (le flight ne contient que le JSX, pas l'objet ligne — contrairement à `lieux/[id]` V-P1-1) → coût = sur-interrogation DB + PII `createdBy` (UUID d'un utilisateur) en mémoire. eaa3 P3-2 avait noté le même défaut **sur `[id]/page.tsx`**, pas sur la liste. | Projection minimale : `.select({ id, titre, statut, accesPublic })`. |
| **F3** | `src/app/questionnaires/page.tsx:28` | **Lien « Nouveau questionnaire » rendu inconditionnellement sans droit `ecriture`** : MATRICE réserve `ecriture` à `administrateur`/`gestionnaire` (`autorisation.ts:136-137`) → **`mc` et `pilotage` (lecture seule)** cliquent, ouvrent `/questionnaires/nouveau` (composant client **sans garde**, `nouveau/page.tsx:1-7`) et échouent à la soumission : `POST /api/questionnaires` → **403** (`route.ts:20-21`) affiché en alert (« Non autorisé », `nouveau/page.tsx:24-27`). Aucune donnée ni écriture ne passent → **affordance trompeuse + parcours cassé**, pas de faille. Motif identique noté sur lieux (eaa3 L-P3-3), **jamais sur ce fichier**. | Rendre le lien conditionnel : `estAutorise(session.role, "questionnaires", "ecriture")` (et idem sur la page `nouveau`). |
| **F4** | `src/app/questionnaires/page.tsx:37-49` | **Aucun état vide** : si `liste` est vide, le `<tbody>` reste strictement vide (aucune ligne, aucun message) → page nue sous l'en-tête. Même défaut que lieux (eaa3 L-P3-2). | Rendre `<tr><td colSpan={3}>Aucun questionnaire.</td></tr>` si `liste.length === 0`. |

**Contrôle P3** : F1 + F2 + F3 + F4 = **4 P3**.

### INFO — 6 notes

| # | Fichier:ligne | Note |
|---|---|---|
| **I1** | `statistiques/page.tsx:16-29` vs `statistiques-questionnaire.tsx:20-41` | **Hypothèse « ligne complète sérialisée dans le flight avec PII répondants » : NON FONDÉE sur ce fichier.** Le RSC ne passe que 2 **primitives** : `questionnaire.titre` (`:28`) et `questionnaire.id` (`:29`) — l'objet ligne n'est jamais sérialisé ; les colonnes `repondantNom`/`repondantEmail` (`schema-metier.ts:558-559`) ne sont **jamais lues** par ces pages. Les statistiques sont chargées **côté client** via `fetch("/api/questionnaires/{id}/statistiques")` (`statistiques-questionnaire.tsx:30`), route qui applique `verifierDroit(…,"lecture")` (`route.ts:19-20`) et `select({ id })` (`:31`) — donc **zéro PII d'identité dans les 2 fichiers**. Rôles effectivement exposés au **contenu** : `administrateur`, `gestionnaire`, `mc`, `pilotage` (conforme MATRICE) ; les autres reçoivent le message d'accès (`statistiques-questionnaire.tsx:32-35`). |
| **I2** | `page.tsx:15-18` | Requête **sans `.limit()`** mais **tri déterministe** (`desc(createdAt)` `:18`) et table de faible volume (quelques dizaines de lignes) → scan non borné sans conséquence réelle ; même motif gradué **Info** sur la page lieux (eaa3 L-I-1), P3 sur l'API (A2). Pas de bornage artificiel à imposer ici. |
| **I3** | `page.tsx:8-12,45` | `LIBELLES_STATUT[questionnaire.statut]` sans défaut → cellule **vide** si un statut hors table apparaît (l'enum `questionnaireStatutEnum` est fermé `brouillon/publie/archive` → risque théorique seul). Robustesse d'affichage, pas de fuite. |
| **I4** | `statistiques-questionnaire.tsx:31-35,40` | **Tout `!reponse.ok` confondu** (401/403/500/réseau) → un unique message « Vous n'avez pas accès à ces statistiques. » : un 500 serveur est présenté comme un refus d'accès → diagnostic utilisateur faussé. Aucune fuite d'information (à l'inverse : pas de code HTTP divulgué). |
| **I5** | les 2 pages | Conformité : Server Component `async`, `export const dynamic = "force-dynamic"` (`page.tsx:6`, `statistiques/page.tsx:7`), libellés et commentaires en français, **0 `dangerouslySetInnerHTML`**, 0 lecture d'en-tête `Host`, 0 secret/stack, JSX échappé ; session exigée par le proxy (E06) ; navigation filtrée par MATRICE (`barre-navigation.tsx:50-52,139`). |
| **I6** | `statistiques/page.tsx:22-24` | **`notFound()` propre sur ligne absente** (404) — meilleur contrat que l'API homologue qui renvoie `200 { nombreReponses: 0 }` sur id inconnu (`coord-audit-statistiques` C3) : la page UI est **plus stricte** que sa route. |

**Contrôle Info** : I1..I6 = **6 Info**.

---

## Points forts

1. **Défense en profondeur réelle sur les données de statistiques** : la page ne sert qu'une coquille (`titre` + `id`) et tout le contenu passe par l'API qui applique `verifierDroit` (`statistiques/route.ts:19-20`) + sélect `{ id }` (`:31`) → `repondantNom`/`repondantEmail` **ne transitent nulle part** ; le client gère le refus sans casser le rendu (`statistiques-questionnaire.tsx:31-40`).
2. **Aucun PII dans le flight RSC des 2 pages** : ni `description`, ni `createdBy`, ni répondant — le rendu limite la sérialisation aux primitives utilisées (I1).
3. **`notFound()` sur la page statistiques** (`:22-24`) + absence d'`id` en dur (uuid distribué seulement par la liste) → pas d'énumération facile.
4. **Liste : tri déterministe** (`desc(createdAt)` `:18`) — pas d'ordre indéfini contrairement à l'API homologue (`route.ts:15` a `orderBy`, mais sans `.limit()` — déjà noté T8/A2 côté API, non recompté).
5. **Barrière d'écriture intacte** : les 2 pages sont 100 % lecture ; toute écriture passe par `POST/PATCH /api/questionnaires*` → `verifierDroit` + `validerCorps` + `PREFIXES_RBAC` (`rbac-middleware.ts:39`) — testé (`route.test.ts:109,111,130,155`, cité `coord-audit-questionnaires-20261230.md:75,84`).
6. **Cohérence UI/API sur le refus de contenu** : pour `artiste`/`editeur`, l'API refuse (403) et le client affiche un message d'accès plutôt qu'un contenu vide ou un crash.

---

## Recommandations (patron `src/app/pilotage/page.tsx:64-77`)

1. **Garde de rôle sur les 2 pages, avant tout accès à `db`** (correctif unique, 2 fichiers, 1 agent par fichier — R4) :
   ```ts
   const magasinCookies = await cookies();
   const session = verifierJetonSession(magasinCookies.get("session")?.value ?? "");
   if (!session || !estAutorise(session.role, "questionnaires", "lecture")) {
     redirect("/");
   }
   ```
   - `page.tsx` : à insérer **avant** la ligne 15 (`db.select()`), cf. commentaire du patron `pilotage/page.tsx:69-71` (« défense en profondeur, même principe que /erreurs ») ;
   - `statistiques/page.tsx` : à insérer **avant** la ligne 16 ;
   - variante équivalente : `src/app/erreurs/page.tsx:14-22` (déjà le motif recommandé par eaa3:76-78).
2. **Projection minimale sur la liste** (F2) : `.select({ id, titre, statut, accesPublic })`.
3. **Lien « Nouveau » conditionné à `ecriture`** (F3) : `estAutorise(session.role, "questionnaires", "ecriture")` (nécessite la session lue en 1 — même lecture de session, aucun coût supplémentaire).
4. **Validation UUID de `params.id`** (F1) → `notFound()` ; rattacher au helper transverse des pages `[id]` (Q8/Q10 eaa3) plutôt que corriger 30 fois.
5. **État vide** (F4) : message « Aucun questionnaire. ».
6. **Arbitrage e06** : ne **pas** promouvoir `questionnaires/[id]/statistiques` en P1 sur la foi de `coord-arbitrage-e06-pages.md:48,80` sans nouveau critère — le re-scan (I1) montre que la page ne rend que `titre` ; la PII réelle (réponses texte/e-mail brutes) est côté API et reste notée **C1 P2** dans `coord-audit-statistiques-20261230.md:140` (non corrigé).
7. **Tests** : aucun test React possible (pas de jsdom, `AGENTS.md`) → seule garantie = garde + logique pure ; le fix d'UUID peut être testé en `src/lib/` si le helper y est extrait.
8. **QA exigée après correctif** (ordre CI) : `npm.cmd run lint` → `npm.cmd test` → `npm.cmd run build` — **non exécutées ici** (lecture seule, aucune modification).

---

## Dédup

### Déjà noté → confirmé, **non recompté**

| ID | Constat | Où c'est déjà noté | État revérifié sur le code actuel | Mon gré |
|---|---|---|---|---|
| **CONF-1** | Page liste **sans garde de rôle** : `page.tsx:14-18` lit et rend la liste avant tout contrôle de rôle ; `artiste`/`editeur` lisent `titre`/`statut`/`accesPublic` par URL directe alors que `GET /api/questionnaires` → **403** (`route.ts:9-10`) ; seule barrière = nav masquée (`barre-navigation.tsx:50-52,139`) | **eaa3:86** (« P3-5 sœurs », citant `questionnaires/page.tsx:14-18`) ; **sweep c411 `c411-report.md:397`** (`questionnaires` ×3 dans les 29 P3 « données non identifiantes/structure, protection mono-couche ») | **Confirmé, non corrigé** (0 changement depuis) | **P3** (2 grils antérieurs convergents : eaa3 P3 + c411 P3 ; contenu non sensible) |
| **CONF-2** | Page **statistiques sans garde de rôle** : `statistiques/page.tsx:16-20` sans `cookies`/`verifierJetonSession`/`estAutorise`/`redirect` ; ouvre la coquille (titre) à tout rôle ; contenu protégé par l'API seule (mono-couche) | **eaa3:86** (P3-5 sœurs) ; **sweep c411 `c411-report.md:396`** (classée **P2** « données personnelles rendues en HTML serveur, protection mono-couche ») ; **candidat P1 « à confirmer par re-scan »** `coord-arbitrage-e06-pages.md:48,80` | **Confirmé, non corrigé** ; **re-scan = le critère « donnée sensible en HTML » n'est PAS rempli** (contenu serveur = `titre` seulement, I1 — les stats viennent d'une fetch API protégée) | **P2 confirmé** (gré c411) ; **promotion P1 e06 : NON confirmée** sur ce fichier — arbitrage COORD1 |
| **CONF-3** | `[id]/page.tsx` sans garde (P2-1) + payload complet + id non validé (P3-1..3) — **contexte, non refait** | **eaa3:59-86** (brief : ne pas refaire) | Non réexécuté (hors périmètre) | inchangé |

### Nouveautés de cet audit → comptées

- **F1** (uuid non validé, `statistiques/page.tsx:14-20`), **F2** (sans projection, `page.tsx:15-18`), **F3** (lien « Nouveau » sans `ecriture`, `page.tsx:28`), **F4** (aucun état vide, `page.tsx:37-49`) → **4 P3**.
- **I1-I6** → **6 Info** (dont I1 qui **réfute** l'hypothèse PII-flight du brief, et I6 qui note un avantage UI sur l'API).

### Recoupements écartés (non recomptés)

- `docs/coord-audit-questionnaires-20261230.md` = **routes API A-F uniquement** (arbre :9-30, « Routes `src/app/api/questionnaires/**` » titre `:1`) → **0 recouvrement** avec les 2 pages UI ; ses C2 (uuid) / T8 (non borné) / T4 (réponses texte) s'appliquent aux routes, pas à mes fichiers.
- `docs/coord-audit-statistiques-20261230.md:62` cite `statistiques/page.tsx` (32 l.) et `statistiques-questionnaire.tsx` (85 l.) **en imports de preuve**, sans constat dédié sur ces fichiers → **0 recomptage**.
- Motifs transverses déjà inventoriés ailleurs et **non recomptés ici** : « pages `[id]` sans garde » (Q8/Q10 eaa3, ~30 fichiers), « id non validé → 500 » (F1 = empreinte **locale** d'un motif déjà posé sur d'autres fichiers, comptée car ce fichier n'était jamais listé), `request.json()` non protégé / GET non borné côté API (T6/T8, `coord-audit-questionnaires`).

---

## Bilan (chiffres exacts)

- **Périmètre** : **2 fichiers `page.tsx`**, **85 lignes** (53 + 32) ; 0 lock actif sur le périmètre, 0 tâche `EN_COURS` concurrente, arbre propre, **STOP non déclenché** ; mémoire 8 560 376 Ko.
- **Confirmations non recomptées** : **3** (CONF-1 liste, CONF-2 statistiques dont promotion P1 e06 non confirmée, CONF-3 `[id]/page.tsx` hors périmètre).
- **Constats nouveaux de cet audit : 10 → 0 P1 / 0 P2 / 4 P3 / 6 Info.**
  - **P1 (0)** : classe DF3 rétractée ; session exigée par `proxy.ts:81-91` ; aucun contenu sensible servi anonymement.
  - **P2 (0)** : le candidat de promotion (e06:48,80) est écarté par le re-scan I1 (contenu serveur = `titre`, pas de PII répondant) ; la PII réelle reste côté API (C1 P2 antérieur, non recompté).
  - **P3 (4)** : F1 uuid→500, F2 projection absente, F3 lien « Nouveau » sans `ecriture`, F4 état vide.
  - **Info (6)** : I1 réfutation PII-flight + rôles exposés, I2 non borné mais trié/faible volume, I3 libellé de statut sans défaut, I4 erreurs API confondues côté client, I5 conformité E06/conventions, I6 `notFound()` plus strict que l'API.
- **Contrôle** : 0 (P1) + 0 (P2) + 4 (P3) + 6 (Info) = **10 constats**, + 3 confirmations explicites = 10 + 3 lignes de dedup.
- **Aucun fichier `src/` modifié, aucun lock posé ni libéré, aucun commit, aucune commande npm, aucune question utilisateur, aucune zone interdite ouverte.**

**0 P1 / 0 P2 / 4 P3 / 6 Info**
