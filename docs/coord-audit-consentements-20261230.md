# Audit P1 READ-ONLY — Routes `consentements` + `adherents` (2026-12-30)

- **Agent** : sous-agent reconnaissance (COORD1), branche `phase-2-conception-design`.
- **Mode** : lecture seule stricte — 0 modification de code, 0 commande npm, 0 commit. **Seul fichier créé : ce rapport.**
- **Modèle** : `docs/coord-audit-brevo-20261230.md` / `docs/coord-audit-cotisations-20261230.md`.
- **Contexte RGPD** : consentement = preuve de recueil (horodatage, source, objet) ; retrait aussi simple que le don (art. 7 RGPD) ; compte rendu d'interactions avec `contacts` **sans toucher à ses fichiers** (audit en cours ailleurs).

---

## Étape 0 — Inventaire exact + locks (volatile, rescanné 2×)

### Arbre exact du périmètre

```
src/app/api/consentements/route.ts            29 l.  (GET, POST)
src/app/api/consentements/[id]/route.ts       91 l.  (GET, PATCH, DELETE)
src/app/api/adherents/route.ts                33 l.  (GET, POST)      ← LOCKÉ, EXCLU
src/app/api/adherents/[id]/route.ts           58 l.  (GET, PATCH, DELETE)
```

4 fichiers, 211 lignes, 10 handlers au total ; **retenus : 3 fichiers / 8 handlers** (2 handlers exclus avec la route `adherents` racine).

### Scans `docs/lock-*.md` (résilience : volatils)

- Scan initial : **89** fichiers lock ; scan final (immédiatement avant rédaction) : **91** fichiers lock → 2 locks créés pendant l'audit.
- Occurrences `consentement|adherent|adhésion|api/adherents|api/consentements` dans TOUS les locks : **2 occurrences, 1 seul fichier, 1 seule cible** :
  - `docs/lock-audit-c411-adherents-route.md:1,4` — cible `src/app/api/adherents/route.ts`, owner `coord-20261230-160431-c411`, **statut : locké** (créé pendant l'audit, 17:56) → **exclue du périmètre** (règle « lock actif = exclusion »).
- Locks couvrant `src/app/api/consentements/**`, `src/app/api/adherents/[id]` ou l'UI `src/app/{consentements,adherents}/**` : **0** → périmètre **non entièrement locké → pas de STOP**.
- **`docs/coord-audit-consentements-20261230.md` absent** (vérifié 2×, `Test-Path = False`) → pas de STOP ; c'est le seul fichier créé ici.
- Limite à trancher par COORD1 : le lock c411 nomme explicitement le fichier racine (`adherents/route.ts`) et pas `adherents/[id]/route.ts` ; ce rapport conserve donc `[id]` en l'analysant, mais **signale le risque de recouvrement** si le lock visait la famille entière (cf. INFO-10).

### Antériorité (ne pas re-doubler)

- `docs/coord-coord-20261230-135708-9swh-report.md:413-443` : audit des **2 routes consentements** (P1 append-only, P2 preuve sans source, P2 DELETE, P3 ×3, Q37-Q39 ouvertes) — **confirmé et étendu** ici, pas re-découvert.
- `docs/coord-coord-20261230-135708-9swh-report.md:175-205` : audit de `adherents/[id]` (P1 IDOR à requalifier Q12, P2 écrasement, P3 ×3) — confirmé.
- `docs/coord-20261230-160415-eaa3-report.md:158-168` : **UI** `adherents` (P1 pas de garde de rôle, P2 PATCH sans `version`) — le même pattern **existe aussi sur l'UI `consentements`, non couverte par eaa3** → nouveau P1-5 ci-dessous.
- `docs/constats-securite-routes-29-2026-12-28.md:4-7` : constats conformité de base (confirmés).
- `docs/coord-audit-auth-20261230.md:38` : listait déjà familles `consentements`/`adherents` sans lock actif.

---

## A. `src/app/api/consentements/route.ts` (29 l., GET + POST) — RETENUE

| Sév. | Réf. | Constat (fichier:ligne) | Recommandation |
|---|---|---|---|
| **P1-1** | A1 | **GET liste sans scoping portefeuille** : `route.ts:13` renvoie **toutes** les preuves (`contactId`, `type`, `accorde`, `date`) alors que `gestionnaire` est un rôle RLS filtré (`rls.ts:18` `ROLES_FILTRES`) et que la table `contacts` est bien filtrée pour lui (`contacts/route.ts:26` `clauseResponsable`) — **contournement du portefeuille** : un gestionnaire lit le statut RGPD de tous les contacts de l'organisation, y compris hors son portefeuille, et ré-identifie via l'UI join (cf. P1-5). `consentements` n'a **aucune colonne de périmètre** (`schema-metier.ts:435-444`) → pas de `conditionAcces` possible en l'état. Même classe que le P1 `echanges` (Q40 ouverte). | Jointure `contacts.responsable_id` dans le `where` (colonnes `contacts` déjà porteuses de `responsableId`, `schema-metier.ts:115`) avec 404 hors-périmètre, **ou** acter « historique partagé » comme choix explicite documenté (requalification P1→INFO via question COORD1, cf. Q-C1). |
| **P2-1** | A2 | **GET non borné** : `route.ts:13` — aucun `limit`, aucune pagination, aucune projection : toutes les preuves de consentement en un appel (minimisation RGPD, table qui ne fait que croître). | `.limit()` + pagination (`?cursor=`/`?page=`), projection colonnes utiles. |
| **P2-2** | A3 | **`request.json()` non protégé** : `route.ts:21` → corps non-JSON = exception non capturée = **500** au lieu de 400 `{ error }` (convention AGENTS.md). Le PATCH sœur a le garde-fous (`consentements/[id]/route.ts:47-55`) : dette incohérente. | try/catch identique au sœur → 400 `{ error: "Corps de requête invalide (JSON attendu)." }`. |
| **P2-3** | A4 | **Violation FK `contactId` → 500** : `route.ts:26` `creerAvecAudit` ne rattrape pas `estViolationContrainteFk` (seul `supprimerAvecAudit` le fait, `ecriture-auditee.ts:152`) → uuid valide mais contact inexistant = erreur Postgres 22P03 → 500. Dette identique sur le PATCH sœur (`:66-73`) et confirmée par l'audit `echanges` (P2-2). | Pré-vérification d'existence du contact **ou** rattrapage FK dans `creerAvecAudit`/`modifierAvecAudit` → 409 `{ error }`. |
| **P2-4** | A5 | **Preuve RGPD sans source ni finalité ni agent** : `schema-metier.ts:435-444` (`id, contactId, type, accorde, date, version`) — **aucune colonne `source`/canal, `finalite`, `cree_par_id`, IP** ; `type` = texte libre 1-100 (`validation.ts:247-251`), aucun enum (seule valeur typée : `"email_newsletter"`, `consentement-email.ts:5`). `route.ts:17-28` : n'importe quel `contactId` + `accorde:true` fabrique une « preuve » (art. 5(2)/7 RGPD : traçabilité du recueil insuffisante). Atténuations : audit transactionnel (`route.ts:26`) + `date` non rétro-datable (INFO-1). | Migration **additive** `source text`, `finalite text`, `creer_par_id uuid` + `enum` de `type` ; restreindre la création manuelle (flux automatisé seul pour `email`). Cf. Q-C2. |
| **P2-5** | A6 | **`id` non validé uuid** (routes sœures `[id]`) : `consentements/[id]/route.ts:24-28` (GET), `:45` (PATCH), `:89` (DELETE) → `eq(col, "abc")` → cast Postgres 22P02 → **500** au lieu de 404/400. Pattern uuid déjà en place dans le projet (`contacts/[id]/anonymiser/route.ts:10`, `documents/route.ts:23`). | `const idSchema = z.string().uuid()` sur `params.id` → 400/404 `{ error }` avant requête. |
| **P3-1** | A7 | **Pas d'idempotence au double POST** : `route.ts:17-28` — aucune contrainte unique (`contactId`+`type`+état) → double-clic/retry = **doublons de preuves** (le helper `fautIlEnregistrerConsentement`, `consentement-email.ts:10-15`, protège uniquement le flux contacts, pas l'API). | Contrainte unique ou upsert conditionnel ; désactiver le bouton en soumission côté UI. |
| **P3-2** | A8 | **Aucun `Cache-Control` sur le GET** : `route.ts:9-15` — liste de preuves RGPD stockable en cache navigateur/proxy. | `Cache-Control: no-store`. |
| INFO | A9 | `verifierDroit(request,"consentements","lecture"/"ecriture")` **en tête** des 2 handlers (`:10-11`, `:18-19`), **avant** toute lecture DB ; écriture **authentifiée uniquement** (session cookie) — aucune écriture publique ; scopes API publique **0** occurrence `consentements` (`api-publique-scopes.ts`). | — |
| INFO | A10 | `POST` conforme : `validerCorps` + zod **strip** (pas de mass-assignment : `version`/`date` rejetés du corps, `validation.ts:739-751`), 201, audit transactionnel (`creerAvecAudit`, `ecriture-auditee.ts:34-52`). | — |

---

## B. `src/app/api/consentements/[id]/route.ts` (91 l., GET + PATCH + DELETE) — RETENUE

| Sév. | Réf. | Constat (fichier:ligne) | Recommandation |
|---|---|---|---|
| **P1-2** | B1 | **PATCH réécrit une preuve** : `:38-83` + `validation.ts:247-251` exposent `contactId`/`type`/`accorde` modifiables, alors que le module documente un **append-only** (`consentement-email.ts:17-21` : « jamais de réécriture de l'historique existant »). Un **gestionnaire** (MATRICE `ecriture`, `autorisation.ts:113-116`) peut : **inverser un retrait** (`accorde:false→true`), **réattacher une preuve à un autre contact** (falsification d'identité, `:57-73` accepte tout `contactId` uuid), **changer l'objet** de la preuve. La dérivation du consentement courant (`consentement-email.ts:26-36`, `orderBy(date desc)`) devient fausse. Seul compensateur : `consignerAudit` avant/après (`ecriture-auditee.ts:107-113`) — **détectable a posteriori, jamais bloqué**. *(Antériorité 9swh P1/Q37 — confirmé.)* | Supprimer le `PATCH` au profit d'une **nouvelle ligne de révocation en POST** (retrait = ajouter, pas modifier), ou au minimum : `contactId`/`type`/`date`/`accorde` **immutables** + écriture réservée `administrateur`. Cf. Q-C3. |
| **P1-3** | B2 | **DELETE efface physiquement la preuve** : `:85-91` → `supprimerParId` → `supprimerAvecAudit` (droit `suppression` = **admin seul**, `api.ts:23-24` ; `avant` journalisé, `ecriture-auditee.ts:138-166`) — mais **hard delete sans motif RGPD exigé** : un admin peut faire disparaître un **refus** ou « restaurer » un état antérieur ; rien ne réclame de justification (art. 5(2) accountability). Rien non plus ne référence `consentements` en FK → **jamais de 409 possible**, la suppression réussit toujours. *(Antériorité 9swh P2-2/Q38.)* | Suppression **logique** (colonne additive `supprime_le`/`annule_le` + `motif`, ou table `consentements_annulations`) **ou** documenter le hard delete comme exception auditée avec motif obligatoire dans le corps. Cf. Q-C4. |
| **P1-4** | B3 | **IDOR / pas de `conditionAcces` sur les 3 verbes** : `:25-29` (GET), `:66-73` (`modifierAvecAudit` 6e arg omis), `:90` (`supprimerParId` where `id` seul) — le gestionnaire **filtré RLS** lit/modifie/supprime des preuves **de contacts hors de son portefeuille** (`contacts` est filtré pour lui, `contacts/[id]/route.ts:55`). Aucune session/`obtenirSession` n'est lue ici → aucun filtre possible actuellement. | Même arbitrage que P1-1 (jointure `contacts.responsable_id` → 404 hors périmètre, ou choix « historique partagé » documenté). |
| **P2-6** | B4 | **JSON malformé → 500** : `consentements/route.ts:21` (POST, cf. P2-2) ; côté `[id]`, le PATCH **est** protégé (`:47-55`) → bonne référence à propager. | Voir A3. |
| **P2-7** | B5 | **FK `contactId` → 500 en PATCH** : `:66-73` (uuid contact absent → 22P03 non rattrapé, `ecriture-auditee.ts:70-117`). | Voir A4. |
| **P3-3** | B6 | **PATCH full-object, pas partiel** : `:57-60` exige `contactId`+`type`+`accorde` présents — usage, pas sécurité (le front envoie tout, `consentement-form.tsx:37`). | Documenter le contrat (remplacement total) ou passer en patch par clés présentes. |
| INFO | B10 | **Bon point** : `date` **absente** du schema zod → toujours `defaultNow()` (`schema-metier.ts:442`) : **aucun rétro-dating possible**, ni via POST ni via PATCH (zod strip). | — |
| INFO | B11 | `GET` par id borné `.limit(1)` + 404 JSON (`:25-35`) ; verrouillage optimiste correct (`champVersion` exigé `:57-63`, 409 avec `actuel` `:78-80`) ; audit transactionnel sur les 3 mutations. | — |
| INFO | B12 | `DELETE` sans `verifierDroit` **littéral en tête** (`:85-91`) : contrôle délégué et **correct** à `supprimerParId` (`api.ts:23-24`, appelé avant toute DB). | — |
| INFO | B13 | Double filet RBAC : route + `proxy.ts:96-99` → `PREFIXES_RBAC` contient `/api/consentements` (`rbac-middleware.ts:22`) et `/api/adherents` (`:18`) ; 401/403 sans oracle pré-auth (`proxy.ts:84-91`, `autorisation.ts:286-302`). | — |
| INFO | B14 | Exposition : aucune PII **directe** dans les réponses (uuid `contactId` seul, pas de jointure `contacts`) ; `mc`/`artiste`/`editeur` **deny-by-default** ; `pilotage` n'a **aucun** droit `consentements` (contrairement à `adherents` lecture, `autorisation.ts:75-79` vs `:113-116`) — incohérence volontaire ? cf. Q-C5. | — |

---

## C. `src/app/api/adherents/[id]/route.ts` (58 l., GET + PATCH + DELETE) — RETENUE

*(Fichier racine `api/adherents/route.ts` EXCLU par lock actif c411 — cf. Étape 0.)*

| Sév. | Réf. | Constat (fichier:ligne) | Recommandation |
|---|---|---|---|
| **P1-5** | C1 | **IDOR / pas de `conditionAcces` sur les 3 verbes** : `:15` (GET), `:36` (`modifierAvecAudit` sans 6e arg), `:57` (`supprimerParId` where `id` seul) — ni `clauseResponsable` ni `accesAutorise` alors que `contacts` (FK `contactId`) **est** filtré pour le gestionnaire (`contacts/[id]/route.ts:55`) → un gestionnaire hors portefeuille lit/modifie/supprime l'adhésion de contacts qu'il ne voit pas dans l'annuaire. Table sans colonne périmètre (`schema-metier.ts:328-335`). *(Antériorité 9swh P1/Q12 — confirmé + preuve croisée ajoutée : l'incohérence est prouvée par le filtre actif sur `contacts`.)* | Arbitrage COORD1 (Q-C1 bis) : jointure `contacts.responsable_id` ou acter table-wide documenté. |
| **P2-8** | C2 | **PATCH écrase silencieusement les champs omis** : `:36-39` force `contactId: d.contactId ?? null` et `alerte: d.alerte ?? false` alors que `adherentSchema` les déclare `.optional()` (`validation.ts:181-185`) → omission = **détachement du contact + extinction de l'alerte** (traçable via audit, mais dommage fait). *(Antériorité 9swh P2-1/Q13.)* | Clés présentes seulement (`"contactId" in d`) ou remplacement total documenté. |
| **P2-9** | C3 | **`request.json()` non protégé** : `:30` → corps non-JSON = **500** au lieu de 400 (le PATCH `consentements/[id]:47-55` montre la forme attendue). *(Antériorité 9swh P3-3.)* | try/catch → 400 `{ error }`. |
| **P2-10** | C4 | **FK `contactId` → 500 en PATCH** : `:36-40` — `modifierAvecAudit` ne rattrape pas `estViolationContrainteFk` (`ecriture-auditee.ts:70-117`) → uuid contact inexistant = 22P03 → 500 (le DELETE, lui, renvoie bien 409 via `supprimerAvecAudit:152`). | Pré-vérification ou rattrapage FK → 409 `{ error }`. |
| **P3-4** | C5 | **`id` non validé uuid** : `:14`, `:28`, `:56` → 22P02 → **500** au lieu de 404 (pattern uuid existant, `contacts/[id]/anonymiser/route.ts:10`). *(Antériorité 9swh P3-2.)* | `z.string().uuid()` sur `params.id`. |
| **P3-5** | C6 | **`dateAdhesion` regex-only** : `validation.ts:7-9` + `:183` accepte `"2026-99-99"` → le `date` Postgres (`schema-metier.ts:331`) rejette (22007) → **500** ; pas de contrôle de cohérence (date future/absurde). | Validation calendrier (`z.coerce.date()` ou contrôle `Date` + plages) → 400. |
| INFO | C10 | Conformité de base confirmée : `verifierDroit` en tête des 3 handlers (`:11`, `:25` ; DELETE délégué correct à `supprimerParId` `:57`), audit transactionnel, verrou optimiste (`:36-40` + `champVersion`), 404/409 JSON, MATRICE `adherents` admin L/E/S + gestionnaire L/E + **pilotage lecture seule** (`autorisation.ts:75-79`) ; `mc`/`artiste`/`editeur` refusés (données perso). | — |
| INFO | C11 | Suppression FK protégée : `cotisations.adherent_id` → **409** garanti (`api.ts:31-37`, `0000:236`). | — |
| INFO | C12 | Exposition GET : pas de PII jointe (uuid `contactId` seul), `.limit(1)` borné. | — |

---

## D. Interactions UI (hors périmètre strict, mêmes familles — NON auditées par eaa3 pour `consentements`)

| Sév. | Réf. | Constat (fichier:ligne) | Recommandation |
|---|---|---|---|
| **P1-6** | D1 | **UI `/consentements` sans garde de rôle = contournement direct de la MATRICE** : `src/app/consentements/page.tsx:8-19`, `[id]/page.tsx:9-28`, `nouveau/page.tsx:7-11` n'appellent **ni `estAutorise` ni `obtenirSession`**, et le proxy n'exige qu'**une session quelconque** (`proxy.ts:84-91`) → un **`artiste`, `mc` ou `editeur`** ouvre l'URL directement (nav masquée : `barre-navigation.tsx:37` — lien caché ≠ garde) et voit **l'historique de consentement JOINÉ aux noms de contacts** (`page.tsx:15,18` `contactNom`) + la liste des contacts dans le formulaire (`nouveau/page.tsx:8-10`) alors que l'API refuse en 403 (`MATRICE consentements` `autorisation.ts:113-116`). Même classe que `L-ADH-P1-1` (eaa3, porté sur `adherents`) — **cette famille n'a pas été couverte**. | `estAutorise(session.role,"consentements","lecture")` en tête des 3 pages (redirect/404), exactement le correctif recommandé par eaa3 pour `adherents`. |
| **P2-11** | D2 | **Édition cassée : PATCH UI sans `version` → 400 systématique** : `consentement-form.tsx:37` n'envoie que `{contactId,type,accorde}` alors que le PATCH exige `champVersion` requis (`consentements/[id]/route.ts:57-60`, `validation.ts:15-17` non `.optional()`) → message générique `:400-42`. Même dette que `adherent-form.tsx:37-41` (eaa3 `L-ADH-P2-2`, déjà signalé). | Envoyer `version: consentement.version` (+ réessai 409) ou assouplir le contrat. |
| **P2-12** | D3 | **L'UI promeut la réécriture de preuve** : `consentement-form.tsx:68-79` propose la case « Accordé » sur une ligne existante + `BoutonSuppression` (`:82-87`) → l'écran pousse l'utilisateur vers les P1-2/P1-3. | Remplacer « Éditer » par « Ajouter une révocation » (POST) si l'append-only est acté. |

---

## E. Interactions avec `contacts` / autres écritures de `consentements` (lecture seule, fichiers contacts NON touchés)

| Sév. | Réf. | Constat (fichier:ligne) | Recommandation |
|---|---|---|---|
| **P2-13** | E1 | **2e voie d'écriture de `consentements` sans audit** : `src/lib/consentement-email.ts:42-46` fait un **`db.insert(consentements)` nu** (pas `creerAvecAudit`) — appelé par `contacts/route.ts:78`, `contacts/[id]/route.ts:66`, `contacts/import/route.ts:105`, `contacts/[id]/anonymiser/route.ts:44` → les preuves créées par le flux principal (celui qui dérive `contacts.accepteEmails`) **n'ont aucune ligne `audit_log`** (le `consignerAudit` du chemin contacts porte sur `contacts`, pas sur la ligne de preuve). Contraste : toute route homologue utilise `creerAvecAudit` (~20 routes). | Signaler à l'agent `contacts` : `creerAvecAudit(request, consentements, …)` ou `consignerAudit(tx, …)` dans la même transaction. |
| **P2-14** | E2 | **Dual-write désynchronisé (anteriorité 9swh P2-2, rappel)** : `contacts/[id]/route.ts:50-66` et `import/route.ts:86-105` écrivent `accepteEmails` **sans** `dateConsentement` (seul `contacts/route.ts:74` l'écrit) → champ `contacts.dateConsentement` stale/NULL, exposé par l'API publique (`public/v1/contacts`) ; la preuve réelle reste dans `consentements`. | Dérivation à la lecture (dernière ligne `consentements`) ou mise à jour dans la transaction — **décision agent contacts** (audit en cours, non traitée ici). |
| **P3-6** | E3 | **`adherents` insérés nu ailleurs sans audit** (hors périmètre locké) : `configuration-initiale/import/route.ts:102` `tx.insert(adherents)` sans `consignerAudit` (anteriorité 3ouu P2-4) — même famille, à faire traiter avec le lock c411. | Recaler avec l'agent locké c411. |
| INFO | E4 | **Bon point RGPD** : l'anonymisation conserve la preuve de consentement (`anonymisation-contact.ts` hors payload, `consentement-email.ts:44` force `accorde:false` à l'anonymisation) — cohérent art. 17(3) ; preuve intègre documentée dans `docs/coord-20261230-014917-e9ad-audit-anonymisation-contact.md:58`. | — |
| INFO | E5 | **Retrait « aussi simple que le don » (art. 7)** : côté interne, enregistrer un retrait = même POST qu'un accord (`route.ts:17-28`, UI case à cocher) → **parité don/retrait respectée pour le staff** ; **aucun self-service** (`/api/moi/consentements` absent, 0 route publique, 0 scope API publique) — à confirmer comme périmètre produit. | Cf. Q-C6. |

---

## F. Tests & qualité

| Sév. | Réf. | Constat | Recommandation |
|---|---|---|---|
| **P3-7** | F1 | **0 test** sur les routes du périmètre : grep `api/consentements|api/adherents` dans `src/**/*.test.ts` → **0 occurrence**. Seul le helper pur est couvert (`consentement-email.test.ts` : `fautIlEnregistrerConsentement`) ; `adherents` = 0 test route (`donnees-demo.test.ts:29`, `rapprochement-bancaire.test.ts:6-7` ne testent que des données). *Nuance : la convention projet = tests unitaires de logique `src/lib/` uniquement, pas de tests HTTP → pas un écart de convention, mais zéro filet sur les 4 CRUD.* | Extraire la logique testable (ex. garde append-only, filtre portefeuille) dans `src/lib/` et la tester (pattern attendu AGENTS.md). |
| INFO | F2 | Méthodes HTTP : seuls `GET/POST/PATCH/DELETE` exportés → Next renvoie 405 automatiquement sur les autres (aucun `PUT`, aucun verbe inconnu). | — |
| INFO | F3 | Aucun `try/catch` DB global : les 500 listés ci-dessus ressortent en corps non-JSON (convention `{ error }` non respectée sur ces chemins) — aucun handler de conversion identifié (`src/app/global-error.tsx` ne couvre pas les route handlers). | Cf. Q-C7. |

---

## Questions pour COORD1 (arbitrages, aucune exécution ici)

- **Q-C1** — Scoping portefeuille sur `consentements` + `adherents` (P1-1, P1-4, P1-5) : (a) acter « historique partagé au tenant » → requalification P1→INFO, **aucune écriture** (cohérent avec le refus de filtre `client_id` applicatif d'AGENTS.md) ; (b) exiger le filtre → jointure `contacts.responsable_id` (pas de migration) sur 2 routes + UI. Impact : (b) = 5 handlers + 3 pages.
- **Q-C2** — Colonnes de preuve `source`/`finalite`/`creer_par_id` + enum `type` (P2-4) : migration additive maintenant ou report RGPD ? (Le modèle est déjà verrouillé par les audits antérieurs Q29/Q37.)
- **Q-C3** — Append-only de `consentements` (P1-2 + D2/D3) : (a) supprimer `PATCH` + UI « ajouter une révocation » (**recommandé**, acte l'invariant `consentement-email.ts:17-21`) ; (b) PATCH admin seul, champs immuables ; (c) statu quo. Impact : (a) = 1 route + 1 composant.
- **Q-C4** — `DELETE` de preuve (P1-3) : suppression logique (migration additive) vs hard delete admin **avec motif obligatoire** tracé.
- **Q-C5** — `pilotage` : lecture `adherents` accordée mais `consentements` refusée (`autorisation.ts:75-79` vs `:113-116`) : cohérence voulue (donnée de consentement = perso) ou droit manquant ?
- **Q-C6** — Self-service de retrait (art. 7) : hors périmètre produit assumé ? (Aucune route `/api/moi/consentements`.)
- **Q-C7** — Dette transverse 500 (JSON/FK/uuid) : lot unique pour les 3 routes retenues (9 chemins listés A3/A4/A5/B5/C3/C4/C5) ou remontée en dette projet ?
- **Q-C8** — Front `version` absent (P2-11) + garde UI `consentements` (P1-6) : correctifs UI à affecter à quel agent (mêmes fichiers que les correctifs eaa3 sur `adherents`) ?

---

## Chiffres exacts globaux

| Indicateur | Valeur |
|---|---|
| Fichiers `docs/lock-*.md` scannés (scan initial → final) | **89 → 91** (2 créés pendant l'audit) |
| Occurrences de périmètre dans tous les locks | **2** (1 fichier) |
| Locks **actifs** couvrant le périmètre | **1** : `lock-audit-c411-adherents-route.md` → `src/app/api/adherents/route.ts` (statut locké) |
| Locks couvrant `consentements` ou `adherents/[id]` | **0** |
| `docs/coord-audit-consentements-20261230.md` présent avant audit ? | **Non** (→ pas de STOP) |
| STOP global (tout locké) | **Non** (3 fichiers / 8 handlers retenus sur 4 fichiers / 10 handlers) |
| Fichiers de route du périmètre / lignes | **4 / 211** (29 + 91 + 33 + 58) |
| Fichiers retenus / handlers retenus | **3 / 8** ; exclus : 1 fichier / 2 handlers (lock c411) |
| Handlers avec `verifierDroit` en tête littéral | **6 / 8** (`consentements` GET/POST, `consentements/[id]` GET/PATCH, `adherents/[id]` GET/PATCH) + **2 / 8 délégués correctement** aux DELETE via `supprimerParId` (`api.ts:23-24`) = **8/8 couverts** |
| Préfixes `PREFIXES_RBAC` couvrant le périmètre | **2 / 2** (`rbac-middleware.ts:18`, `:22`) |
| Écritures publiques / scopes API publique | **0 / 0** (tout est session cookie) |
| Contrôles RLS (`clauseResponsable`/`conditionAcces`) sur le périmètre | **0** (vs `contacts`, `artistes`, `evenements` : actifs) |
| Constats **P1** | **6** (A1, B1, B2, B3, C1, D1) |
| Constats **P2** | **14** (A2, A3, A4, A5, A6, B4, B5, C2, C3, C4, D2, D3, E1, E2) |
| Constats **P3** | **7** (A7, A8, B6, C5, C6, E3, F1) |
| Constats **INFO** | **14** (A9, A10, B10-B14, C10-C12, E4, E5, F2, F3) |
| Chemins générant un 500 aujourd'hui | **11** (JSON non protégé ×2, FK non rattrapée ×3, `id` non uuid ×6) |
| Tests couvrant les routes du périmètre | **0** |
| Fichiers modifiés / commits | **0 / 0** (seul ce rapport créé) |

*Fin du rapport — lecture seule respectée, aucune question utilisateur, aucun fichier source touché.*
