# Audit P1 LECTURE SEULE — pages `src/app/whatsapp-groupes/**` (2026-12-30)

**Agent** : subagent audit P1 lecture seule (COORD1 → ff3b). **Branche** : `phase-2-conception-design`.
**Aucun fichier `src/` modifié, aucun npm/test, aucun commit.** Seul fichier écrit : ce rapport (création, absent au démarrage — glob `docs/coord-audit-ff3b-whatsapp-groupes-pages.md` → 0 résultat).

## Périmètre

### Fichiers audités (3/3, lus intégralement)

| # | Fichier | Type | Lignes |
|---|---------|------|--------|
| 1 | `src/app/whatsapp-groupes/page.tsx` | Server Component (`db.select`) | 41 |
| 2 | `src/app/whatsapp-groupes/[id]/page.tsx` | Server Component (`db.select`) | 32 |
| 3 | `src/app/whatsapp-groupes/nouveau/page.tsx` | Client Component (`"use client"`, aucun `db`) | 77 |

### Contexte lu (lecture seule, hors décompte)

- `src/lib/autorisation.ts:122-126` (MATRICE `whatsappGroupes` = `administrateur` seul, commentaire « service tiers externe ») et `:219` (mention « secrets vers un service tiers »).
- `src/app/pilotage/page.tsx:63-77` (patron de garde de référence).
- `src/proxy.ts:8-63, 70-106` (exemptions publiques + session obligatoire + filet RBAC `/api/` uniquement).
- `src/lib/rbac-middleware.ts:17-46, 92-113` (préfixe `/api/whatsapp-groupes` à `:44` ; filet API-only).
- `src/db/schema-metier.ts:690-715` (table `whatsapp_groupes`).
- Routes API : `src/app/api/whatsapp-groupes/route.ts` (30 l.), `src/app/api/whatsapp-groupes/[id]/route.ts` (45 l.) — asymétrie documentée ci-dessous.
- Composant de formulaire rendu par la fiche : `src/app/whatsapp-groupes/[id]/groupe-whatsapp-form.tsx` (96 l.) — lu comme dépendance de la page 2 (écriture via `PATCH /api/whatsapp-groupes/{id}` + `BoutonSuppression` sur `DELETE`).
- `src/components/barre-navigation.tsx:56-58` (lien de nav filtré par MATRICE).
- Docs : `docs/coord-audit-whatsapp-20261230.md` (audit des **routes API** de la famille), `docs/coord-coord-20261230-020354-r9en-report.md:538-552` (idem), `docs/coord-20261230-160431-c411-report.md:394-400,570`, `docs/coord-coord-20261230-140008-m7wq-report.md:455-484` (inventaire des pages).

### Zones non ouvertes (interdits respectés)

- `src/app/layout.tsx` (modifié dans le working tree) — **non lu** ; voir ambiguïté A1 en fin de rapport.
- Zones `contacts|documents|prospection|support|sav|webhooks|vitrine`, `src/lib/auth.ts` — non ouverts.
- Aucune commande npm/test, aucun commit, aucun `git` d'écriture.

### Mémoire & preuves anti-conflit (étape obligatoire)

- **`wmic OS get FreePhysicalMemory /Value` → `FreePhysicalMemory=8603204`** (**8 603 204 KB ≈ 8,2 Go libres**) → lancement autorisé.
- Grep `whatsapp-groupes` dans `docs/lock-*.md` → **0 occurrence** ; grep élargi `whatsapp` dans les locks actifs → **0 occurrence** → aucun lock sur la famille.
- `git status --porcelain -- src/app/whatsapp-groupes` → **vide** (working tree propre sur les 3 pages + le formulaire).
- `docs/coord-tasks.md` : aucune tâche sur la famille (seule occurrence `whatsapp` = ligne 203, simple mention du rapport d'audit des **routes API** dans une liste de livrables, pas une tâche `A_FAIRE`).
- Livrable `docs/coord-audit-ff3b-whatsapp-groupes-pages.md` absent au démarrage → ni STOP ni collision.

### Antériorité (déduplication)

- `docs/coord-20261230-160431-c411-report.md:397` : les 3 pages classées **P3** (« données non identifiantes/structure, SANS GARDE PROPRE ») après réfutation du volet « accessible sans session » (`:570`, `/whatsapp-groupes` bien redirigé par `proxy.ts:84-91`).
- `docs/coord-coord-20261230-140008-m7wq-report.md:475` : `whatsapp-groupes` classé **P2** (« SANS_CONTROLE », données deny-by-default non-P1 dans son inventaire de 111 pages ; preuves `:457-458` : le filet RBAC central ne couvre jamais les pages).
- Audits **API** : `r9en-report:538-552` (0 P1, garde conforme) + `coord-audit-whatsapp-20261230.md` (0 P1/2 P2/15 P3/14 INFO sur les routes) → l'asymétrie page/API n'a **jamais** été relevée : **constat nouveau ici**.
- Écarts de sévérité assumés et justifiés dans les constats (voir P1-1).

---

## Constats

### P1 (2)

**[P1-1] `src/app/whatsapp-groupes/page.tsx:8` — aucune garde (session + rôle) avant `db.select` : la liste admin-only est rendue à tout rôle authentifié.**

- **Justification** : la page exécute `const liste = await db.select().from(whatsappGroupes);` (`page.tsx:8`) sans lire la session, sans `verifierJetonSession`, sans `estAutorise`. Or la MATRICE réserve `whatsappGroupes` à `administrateur` seul (`autorisation.ts:124-126`, commentaire `:122-123` « réservé à l'administrateur, ça écrit vers un service tiers externe »). La session est bien exigée par `proxy.ts:84-91` (chemin hors `CHEMINS_PUBLICS`), mais **aucun contrôle de rôle n'existe sur les pages** : le filet RBAC centralisé n'est appliqué qu'à `pathname.startsWith("/api/")` (`proxy.ts:96-99`). Conséquence démontrable : un `gestionnaire`, `mc`, `artiste`, `pilotage` ou `editeur` saisissant `/whatsapp-groupes` obtient **200 + les lignes**, alors que le même rôle sur `GET /api/whatsapp-groupes` reçoit **403** (`route.ts:8-9` + `rbac-middleware.ts:44,108-110`). C'est exactement le contournement de RBAC par les Server Components avéré sur `/utilisateurs` (P1 transverse) : ici le rôle deny-by-default est `administrateur` seul, donc **tous les autres rôles** sont concernés.
- **Données rendues** : `nom`, présence/absence de `groupeId` (statut « Connecté / En attente de création »), `actif` (`page.tsx:28-36`). Pas de PII personne, mais configuration d'un service tiers (identifiants et actifs d'intégration Meta) que la MATRICE explicitement restreint — c'est la **violation du contrôle**, pas la sensibilité intrinsèque, qui fonde la sévérité. Divergence assumée avec c411 (P3) et m7wq (P2) : ni l'un ni l'autre n'a comparé page ↔ 403 API ; la preuve d'asymétrie ci-dessus justifie le reclassement en P1 (bypass d'autorisation démontré, même si l'impact informationnel reste modéré — d'où la mention honnête de la fourchette P1-haute/P2-basse).
- **Recommandation** : reproduire le patron `pilotage/page.tsx:63-77` en tête de la page, **avant** tout `db.select` :
  `const session = verifierJetonSession((await cookies()).get("session")?.value ?? ""); if (!session || !estAutorise(session.role, "whatsappGroupes", "lecture")) redirect("/");` (défense en profondeur, même commentaire que `pilotage/page.tsx:69-71`).

**[P1-2] `src/app/whatsapp-groupes/[id]/page.tsx:16-24` — aucune garde avant `db.select` sur la fiche : ligne complète (dont `groupeId`) rendue et sérialisée dans les props du formulaire client.**

- **Justification** : même absence totale de session/rôle que P1-1 (`[id]/page.tsx:9-24`). La requête filtre par `id` (`:16-20`) et `notFound()` (`:22-24`) ne couvre que l'absence de ligne — **pas** le rôle. Toute la ligne est passée en prop au Client Component (`:29` → `groupe-whatsapp-form.tsx:11-25`) : `nom`, **`groupeId` (identifiant de groupe Meta, la donnée d'intégration la plus sensible de la table)**, `actif`, les 3 drapeaux `notifie*`, `createdAt` — sérialisés dans le payload RSC/HTML. Symétrie API : `PATCH /api/whatsapp-groupes/{id}` renvoie 403 au même rôle (`[id]/route.ts:13-14`), `DELETE` idem (`api.ts:23-24` via `supprimerParId`).
- **Impact** : `artiste`/`editeur` (aucun droit table-wide) et `pilotage` (lecture seule sur ses tables) obtiennent par l'URL une donnée que la MATRICE leur refuse même en lecture.
- **Recommandation** : même patron que P1-1, avec `estAutorise(session.role, "whatsappGroupes", "lecture")` **avant** la requête (`[id]/page.tsx:14`), puis `redirect("/")` (ou `notFound()` si on préfère ne pas révéler l'existence — cohérent avec `pilotage` qui utilise `redirect`).

### P2 (2)

**[P2-1] `src/app/whatsapp-groupes/nouveau/page.tsx:1-77` — page d'écriture rendue à tout rôle authentifié ; l'écriture elle-même est bien bloquée côté serveur.**

- **Justification** : composant 100 % client (aucun `db`, `:1`), donc aucun `db.select` — pas de fuite de données. Il est rendu (et le lien `page.tsx:18` pointe vers lui) à n'importe quel rôle authentifié : un `gestionnaire` saisit `/whatsapp-groupes/nouveau`, remplit le formulaire (nom, `groupeId`, 2 drapeaux de déclencheur, `:43-75`) et soumet. **Le formulaire est bloqué côté serveur** : `fetch POST /api/whatsapp-groupes` (`:20-29`) → `verifierDroit(…, "ecriture")` (`route.ts:16-17`) → **403**, doublé du filet central `rbac-middleware.ts:44` (`proxy.ts:96-99`) → message générique « Impossible de créer le groupe. » (`:31-34`). Aucune écriture possible, donc **pas** P1 — mais aucune garde de page ni renvoi propre non plus : formulaire trompeur, asymétrie avec l'API, et si la route API régresse un jour le double filet reste le seul rempart (la page n'apporte rien).
- **Recommandation** : même patron de garde en Server Component (ou wrapper la route en `page.tsx` serveur + formulaire enfant) avec `estAutorise(session.role, "whatsappGroupes", "ecriture")` avant rendu ; optionnellement distinguer 403 (« Réservé à l'administrateur ») du cas réseau côté client (`nouveau/page.tsx:31-34`).

**[P2-2] Transverse — aucun helper de garde partagé : 3 pages = 3 comportements, la correction dépend de la mémoire de chaque auteur.**

- **Justification** : dans le périmètre, `page.tsx` et `[id]/page.tsx` n'ont aucune garde, `nouveau` est client-only ; ailleurs, seules 7 pages sur 111 ont une garde propre (`c411-report:394` : `pilotage`, `erreurs`, `retours-utilisateurs`, `parametres-financiers`, `mes-*`). Le patron existe en 3 exemplaires copiés-collés (`pilotage/page.tsx:63-77`, `parametres-financiers/page.tsx:11-19` cité par `m7wq:479-483`) mais aucun helper central : c'est la cause racine du P1 transverse (m7wq:457-458 a posé la même analyse). Le risque est structurel : la prochaine page admin-only sera nue par défaut.
- **Recommandation** : helper partagé type `verifierAccesPage(tables[], droit)` (lecture des cookies + `estAutorise` + `redirect`), posé en tête des pages serveur, + test unitaire du helper (le projet ne teste que des fonctions pures de `src/lib/` — ce helper rentre dans ce cadre).

### P3 (3)

**[P3-1] `src/app/whatsapp-groupes/page.tsx:8` — `db.select()` non borné ni ordonné.** Aucun `.limit()` ni `.orderBy` : réponse non bornée (table de config à faible volume aujourd'hui, mais convention « GET borné » violée, même constat que l'API `route.ts:11` — dédupliqué côté API dans `coord-audit-whatsapp-20261230.md:70`). → Rec : `.orderBy(asc(whatsappGroupes.nom)).limit(200)`.

**[P3-2] `src/app/whatsapp-groupes/[id]/page.tsx:16-19` — `id` de route non validé en UUID : erreur PG `22P02` → 500 au lieu de `notFound()`.** `id` brut passé à `eq(whatsappGroupes.id, id)` ; `erreurs-postgres.ts` ne couvre que 23503/23505 → un `/whatsapp-groupes/pas-un-uuid` déclenche une exception non interceptée = **500** (le `notFound()` `:22-24` n'est atteint que si la requête réussit et retourne 0 ligne). Même constat que l'API (Q130 r9en, ouverte), ici sur le HTML. → Rec : `z.string().uuid().safeParse(id)` → `notFound()` avant requête.

**[P3-3] Aucun test ne verrouille la garde de ces pages (0 fichier `*.test.ts` sous `whatsapp-groupes/`).** Le caractère admin-only de la MATRICE `whatsappGroupes` et le comportement « non-admin → redirect » ne sont testés nulle part côté pages (les tests du projet sont unitaires, colocalisés, sur logique pure — un helper de garde partagé, cf. P2-2, serait le point d'ancrage naturel ; dédup partiel avec les tests de route manquants de l'API, `coord-audit-whatsapp-20261230.md:72`). → Rec : tester le helper de garde (rôles, table inconnue, session absente).

### Info (7)

- **[Info-1] Session bien exigée sur les 3 pages** : aucun chemin n'est dans `CHEMINS_PUBLICS` (`proxy.ts:8-63`) → anonyme = redirect `/login` (`proxy.ts:88-90`), confirmé par exécution dans `c411-report:570` (`/whatsapp-groupes` testé, 302). Le constat P1 porte **uniquement** sur le rôle, pas sur l'authentification.
- **[Info-2] Écritures intégralement bloquées côté serveur (double filet)** : POST `api/whatsapp-groupes/route.ts:16-17` (`ecriture`), PATCH `[id]/route.ts:13-14` (`ecriture`), DELETE `api.ts:23-24` via `supprimerParId` (`suppression`) + préfixe `rbac-middleware.ts:44` appliqué par `proxy.ts:96-99` (MATRICE deny-by-default `autorisation.ts:124-126`). Le formulaire de la fiche (`groupe-whatsapp-form.tsx:31-41,90-93`) et celui du nouveau (`nouveau/page.tsx:20-29`) ne peuvent donc rien écrire en dehors d'un administrateur. La **lecture** est le seul vecteur ouvert (P1-1/P1-2).
- **[Info-3] Masquage UI correct mais insuffisant** : le lien « Groupes WhatsApp » de la barre n'est rendu que si `estAutorise(role, "whatsappGroupes", …)` (`barre-navigation.tsx:56-58` + filtre `:70+`) → les non-admins ne voient pas le lien, mais l'URL directe fonctionne (c'est précisément le angle mort que la navigation ne peut pas couvrir).
- **[Info-4] Aucune PII personne, aucune injection** : les pages rendent `nom`, statut, `actif`, drapeaux (aucun email/nom de contact/téléphone) ; `groupe.nom` est échappé par React (pas de XSS, pas de `dangerouslySetInnerHTML` dans le périmètre) ; requêtes Drizzle paramétrées (`eq`, `:19`), aucune interpolation SQL. `groupeId` = identifiant d'intégration Meta (sensible au sens MATRICE, pas au sens RGPD).
- **[Info-5] Dérive fonctionnelle connue non exposée par les formulaires** : `notifieRelanceProspectionBloquee` (`schema-metier.ts:709-713`) n'apparaît ni dans `nouveau/page.tsx:20-28`, ni dans `groupe-whatsapp-form.tsx:34-40`, ni dans le zod `whatsappGroupeSchema` → déclencheur non administrable depuis l'UI. **Dédupliqué** avec Q129 r9en et `coord-audit-whatsapp-20261230.md:197` (déjà ouvert côté API).
- **[Info-6] Antériorité et écarts de sévérité tracés** : c411 `:397` (P3 ×3, « non identifiant »), m7wq `:475` (P2), audits API r9en/whatsapp (0 P1 — car routes conformes). Ce rapport ne redécouvre rien de corrigé (working tree propre) ; il ajoute la comparaison page ↔ 403 API jamais faite. Le regrade en P1 de P1-1/P1-2 est argumenté (bypass démontré) et l'écart est laissé à l'arbitrage COORD1 (P1-haute/P2-basse acceptable si la convention retient la sensibilité des données plutôt que la violation du contrôle).
- **[Info-7] Ambiguïtés de zone (honnêteté)** :
  - **A1 — `src/app/layout.tsx` non lu (interdit d'ouverture, modifié dans le working tree)** : je ne peux pas prouver à 100 % qu'aucune vérification de rôle n'y figure. Deux éléments indirects excluent un rôle-guard là-haut : le commentaire de `pilotage/page.tsx:69-71` présente sa garde comme « défense en profondeur » sur l'accès direct à l'URL (inutile si le layout filtrait), et `m7wq:457` (audit antérieur) établit « `layout.tsx:44` lit la session sans contrôler de rôle ». Si le layout a été modifié depuis pour ajouter un contrôle, P1-1/P1-2 devraient être revus — **à revalider par qui a accès au fichier**.
  - **A2 — `src/lib/whatsapp.ts` (lib d'envoi Meta) est historiquement classée à cheval entre la famille whatsapp et le support** (`support/tickets/route.ts` et `paiements/route.ts` l'appellent, l'audit `coord-audit-whatsapp-20261230.md` l'a traitée en contexte ; `RIAT-report.md:151-164` l'a audité séparément). Elle est **hors périmètre ici** (aucune écriture, aucun envoi dans les 3 pages) et n'a pas été ré-auditée ; rien dans ce rapport ne dépend de son contenu.
  - **A3 — le composant `groupe-whatsapp-form.tsx` (4ᵉ fichier de la fiche) a été lu comme dépendance de la page 2** pour évaluer ce qui est sérialisé en props et le chemin d'écriture ; il n'est pas compté comme page audité et n'a pas de constat propre au-delà de ce qui est dit en P1-2/Info-2/Info-5.

---

## Points forts

1. **Écritures 100 % protégées** : `verifierDroit` sur les 4 méthodes API (`route.ts:8,16`, `[id]/route.ts:13`, `api.ts:23-24`) **+** filet central (`rbac-middleware.ts:44`, `proxy.ts:96-99`) → double indépendant, MATRICE deny-by-default admin-only (`autorisation.ts:124-126`). Aucun scénario d'écriture hors administrateur n'est ouvert depuis ces pages.
2. **Authentification inattaquable sur les 3 pages** : hors `CHEMINS_PUBLICS`, redirect `/login` prouvé par exécution (`c411-report:570`).
3. **Navigation filtrée par MATRICE** (`barre-navigation.tsx:56-58`) : les non-admins ne découvrent même pas l'existence de la section (masquage UI correct, complémentaire — pas substitut — du contrôle serveur).
4. **Zéro donnée perso et zéro vecteur d'injection** : rendu React échappé, Drizzle paramétré, aucune `dangerouslySetInnerHTML`, aucune interpolation SQL, aucun secret dans le HTML.
5. **Formulaires sans logique métier côté client** : `nouveau` ne fait qu'un `fetch` vers l'API gardée (aucun `db`, aucune écriture locale) ; la fiche délègue tout à `PATCH`/`DELETE` gardés → le Client Component ne constitue pas une porte arrière.
6. **Qualité de code** : `force-dynamic` explicite sur les 2 pages serveur (`page.tsx:5`, `[id]/page.tsx:7`), `notFound()` sur ligne absente, français cohérent, commentaires métier justifiant les colonnes de déclencheurs.
7. **Propre sur locks/git/tasks** : 0 lock, working tree vierge, aucune tâche concurrente sur la famille → constats non contredits par un travail en cours.

---

## Recommandations priorisées

1. **(GO, P1-1 + P1-2)** Poser le **patron `pilotage/page.tsx:63-77`** en tête des deux pages serveur, avant tout `db.select` :
   ```ts
   const magasinCookies = await cookies();
   const session = verifierJetonSession(magasinCookies.get("session")?.value ?? "");
   // Défense en profondeur : la nav est déjà filtrée par MATRICE, mais on
   // vérifie l'accès direct à l'URL (même principe que /pilotage).
   if (!session || !estAutorise(session.role, "whatsappGroupes", "lecture")) {
     redirect("/");
   }
   ```
   - `page.tsx` : insérer aux lignes 7-8 (avant `db.select`).
   - `[id]/page.tsx` : insérer aux lignes 14-15 (avant la requête `:16`), en conservant `notFound()` pour l'absence de ligne.
2. **(GO, P2-1)** Même garde en écriture sur `nouveau` (droit `ecriture`), idéalement en refactorant la page en Server Component wrapper + formulaire client inchangé ; distinguer le 403 du cas réseau dans le message d'erreur (`nouveau/page.tsx:32`).
3. **(P2-2)** Extraire un helper partagé `verifierAccesPage(session, table, droit)` dans `src/lib/` (+ son test unitaire) pour supprimer la copie-collure et rendre la garde testable dans le cadre « tests unitaires sur logique pure » du projet.
4. **(P3-1/P3-2)** Bornage/ordre du select de liste ; validation UUID de `id` → `notFound()` avant requête (alignement sur Q130 r9en, à appliquer de façon cohérente côté API le moment venu).
5. **(P3-3)** Test de non-régression sur le helper : tout rôle ≠ `administrateur` → `redirect`, session absente → `redirect`, `whatsappGroupes` bien déclaré dans la MATRICE.
6. **(Arbitrage COORD1)** Statuer sur le regrade P1 vs P2 de P1-1/P1-2 (Info-6) et sur l'ambiguïté A1 (layout.tsx non vérifiable ici) avant lancement du correctif.

---

**Bilan : 2 P1 / 2 P2 / 3 P3 / 7 Info (14 constats).** Lecture seule : 0 fichier `src/` modifié, 0 npm/test, 0 commit — seul ce rapport a été écrit (UTF-8).
