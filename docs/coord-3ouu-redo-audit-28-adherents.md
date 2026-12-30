# REDO audit 28 — `src/app/api/adherents/route.ts` (P1 lecture seule)

- **ID session** : `coord-20261230-004111-3ouu`
- **ISO exécution** : `2026-12-30T19:41:12Z` (UTC mesuré `[DateTime]::UtcNow` ; locale `+01:00` = `20:41:12`)
- **Cible** : `src/app/api/adherents/route.ts` (33 lignes — GET L8-14, POST L16-33), lue intégralement
- **Mode** : AUDIT P1 **LECTURE SEULE** — 0 fichier code modifié, 0 commande `npm`, 0 `git`, 0 question utilisateur
- **Lock** : `docs/lock-audit-3ouu-adherents-route.md` → `statut: libéré` (résiduel tâche close, relance redo 28)
- **Chiffres** : **0 P1 / 5 P2 / 6 P3 / 6 Info** (11 constats cotés)

---

## 0. Étape 0 — locks (STOP ?)

- Édition du lock 3ouu (`statut: locké` → `libéré`, note « libéré par 3ouu — résiduel tâche close, relance redo 28, ISO courant »). **Aucun autre lock touché.**
- Re-scan `grep adherents docs/lock-*.md` → occurrences dans 5 fichiers dont **1 seul** nomme la cible en dehors du nôtre :
  - `lock-audit-c411-adherents-route.md:1,4` — cible `src/app/api/adherents/route.ts`, owner `coord-20261230-160431-c411`, **`statut : libéré`** (`:6` — « audit P1 livré », rapport `coord-20261230-160431-c411-report.md` §VAGUE 4) → **non actif** ;
  - `lock-audit-3ouu-materiel-route.md:7,19`, `lock-audit-3ouu-cotisations-route.md:27`, `lock-rapport-bus-horodatages-20261230.md:45` → notes historiques, aucune prise de périmètre.
- **0 lock ACTIF (owner ≠ 3ouu) ne couvre `src/app/api/adherents/route.ts` → pas d'abandon, audit mené.**

## 1. Points solides (aucun constat)

| Réf. | Constat (preuve) |
|---|---|
| I-1 | **Double couche RBAC conforme** : `verifierDroit(request,"adherents",…)` en 1ʳᵉ instruction des 2 handlers (`route.ts:9-10` GET, `:17-18` POST), refus retourné tel quel ; filet central `PREFIXES_RBAC` contient `/api/adherents` (`rbac-middleware.ts:18`) avec `droitPourMethode` GET→lecture / POST→ecriture (`:77-90`) **cohérent** avec les droits appelés ; session HMAC exigée (`proxy.ts:84-91`, `adherents` absent de `CHEMINS_PUBLICS`) → 401/403 sans oracle pré-auth. |
| I-2 | **MATRICE `adherents` conforme** (`autorisation.ts:75-79`) : `administrateur [lecture,ecriture,suppression]`, `gestionnaire [lecture,ecriture]`, **`pilotage [lecture]` = lecture seule conforme AGENTS.md** ; aucune entrée `mc`/`artiste`/`editeur` → deny-by-default (`:277-279`). |
| I-3 | **Journal `creerAvecAudit` conforme** : l'unique écriture du fichier y passe (`route.ts:26`) → insert + `consignerAudit` dans la **même transaction** (`ecriture-auditee.ts:34-52`), champs `utilisateurId`/`role`/`ip`/`chemin`/`apres` renseignés (`audit.ts:38-48`). **1/1 écriture auditées.** |
| I-4 | **Pas de mass assignment** : zod strip + 3 champs repris explicitement (`route.ts:27-30`) → `id`, `version`, `rangAlerte` ininjectables ; `adherentSchema` (`validation.ts:181-185`) : `contactId` uuid nullable, `dateAdhesion` requis `dateSchema`. |
| I-5 | **Aucune écriture publique / 0 scope API publique** : `adherents` absent de `src/lib/api-publique-scopes.ts` ; seuls GET/POST exportés → 405 Next natif sur tout autre verbe ; Drizzle entièrement paramétré (`.values()`, `eq()`), aucune query string lue, aucun secret/env touché. |
| I-6 | **0 PII directe dans la réponse** : le GET renvoie `id, contactId, dateAdhesion, alerte, rangAlerte, version` — aucun nom/email, pas de jointure `contacts`. |

## 2. P1 — **0** (confirmé)

**Aucun P1 sur `src/app/api/adherents/route.ts`.**

Le meilleur candidant — **liste non scopée au portefeuille** (un `gestionnaire`, rôle filtré `rls.ts:18`, lit tous les adhérents alors que `contacts` est filtré pour lui `contacts/route.ts:26`) — est **calibré P2 (P2-5)**, pour trois raisons de preuve :

1. **Aucune colonne périmètre n'existe sur la table** : `adherents` = `id, contactId, dateAdhesion, alerte, rangAlerte, version` (`schema-metier.ts:332-339`), alors que le contrat de conception de la RLS est explicite — *« chaque table concernée porte une colonne responsableId »* (`rls.ts:12-13`) ; `clauseResponsable` ne peut s'y appliquer sans jointure `contacts.responsable_id`. **Aucun contrôle implémenté n'est donc contourné : c'est un périmètre absent, pas une faille d'un contrôle existant.**
2. **Arbitrage déjà ouvert** (Q-C1, `coord-audit-consentements-20261230.md`) : option (a) « portefeuille partagé assumé » → INFO, ou (b) jointure → correctif. Trancher une calibration P1 avant l'arbitrage serait prématuré ; **remontée possible en P1 si (b) est retenu.**
3. **Antériorités concordantes** : audit 28 (0 P1), c411 AD6 = P2, `coord--report` §44 = « risque FAIBLE ».

## 3. P2 — **5**

| # | Constat (preuve) | Correctif sous GO |
|---|---|---|
| **P2-1** | **POST non idempotent + 0 unicité `contact_id`** : `route.ts:26-30` insert via `creerAvecAudit` sans select-then-insert, sans clé de rejeu, sans capture `23505` ; **0 index unique en migration** (grep `adherents` dans `drizzle/` → `0000:69-75` CREATE TABLE sans UNIQUE, `0000:232` FK, `0031:17` `version` ; `grep unique(` dans `schema-metier.ts` → aucune occurrence sur `adherents`). **L'intention d'unicité est prouvée par le seed** : `seed-demo.ts:155-168` fait un `select … where eq(adherents.contactId, contactId).limit(1)` **avant** insert (« Adherent existant/créé ») — le code protège l'unicité que la base n'impose pas. UI sans garde double-clic (`adherent-form.tsx:27-51`) → double-clic/onglet/retry = **adhérents en doublon** (stats faussées, cotisation rattachée à la mauvaise ligne → relance d'impayé à tort). | Migration **additive** `CREATE UNIQUE INDEX … ON adherents (contact_id)` (NULL PG distincts → adhérents anonymes préservés) + `estViolationUnicite` → **409**, et/ou garde select-then-insert serveur ; désactiver le bouton pendant l'envoi. **Arbitrage COORD1 possible** (remontée en P1 au motif « référentiel métier sans unicité »). |
| **P2-2** | **`await request.json()` non gardé → 500 au lieu de 400** : `route.ts:20`, aucun try/catch → corps vide/malformé = `SyntaxError` hors handler = **500 Next non-JSON** (violation convention `{ error }` AGENTS.md). **Contre-motif sur le même périmètre** : `contacts/route.ts:37-41` renvoie `400 { error: "Corps JSON invalide" }` ; `modules/[id]/executer/route.ts:30-35` idem. Motif répandu ailleurs (40+ routes) → dette de codebase, mais le bon motif existe. | try/catch → `400 { error }`, ou helper partagé `lireCorps()` sous GO. |
| **P2-3** | **GET non borné + aucun appelant identifié** : `route.ts:12` `db.select().from(adherents)` — **ni `.limit()`, ni `orderBy`, ni pagination** (homologue `contacts/route.ts:28` plafonne à `.limit(500)` + tri). Grep `"/api/adherents"` dans `src/` → 3 occurrences seulement : `rbac-middleware.ts:18` + `adherent-form.tsx:31,87` (**POST/PATCH uniquement**) → **0 appelant du GET** (les pages RSC lisent la DB) → surface API exposée sans usage. | `.limit(500)` + `orderBy` déterministe + projection, **ou** retirer le GET (0 appelant) ; trancher la convention transverse. |
| **P2-4** | **`contactId` inséré sans pré-vérification d'existence ni de périmètre (écriture hors RLS)** : `route.ts:27` accepte tout uuid `contactId` valide et l'insère tel quel (`adherentSchema` ne contrôle que le format uuid, `validation.ts:182`). Or `contacts` **est scopé** pour `gestionnaire` (`rls.ts:31-37` `clauseResponsable`, contre-preuve `contacts/route.ts:26`) → un gestionnaire **rattache un adhérent à un contact hors de son portefeuille**, écriture non détectée (l'`audit_log` trace l'insert, pas le hors-périmètre). Cas réel : liste des contacts figée au rendu `nouveau/page.tsx` → uuid de contact supprimé entre rendu et envoi. | Pré-vérification `contacts` avec `clauseResponsable(session, contacts.responsableId)` → 404/403 hors périmètre, **ou** acter « adhésions non scopées » (recaler avec Q-C1). |
| **P2-5** | **Liste non scopée au portefeuille (lecture)** : `route.ts:12` renvoie **tous** les adhérents (`contactId` + `dateAdhesion` + `alerte`) alors que `gestionnaire` est un rôle **filtré** (`rls.ts:18`) et que `contacts` est filtré pour lui → il lit l'appartenance de membres hors de son portefeuille et ré-identifie via l'UI join (`adherents/page.tsx:14,17` joint `contacts.nom`). Voir §2 : **calibré P2 faute de colonne périmètre, sous arbitrage Q-C1** (remontée en P1 possible). | Jointure `contacts.responsable_id` dans le `where` (option Q-C1(b)), ou documentation « vue globale assumée » (option (a)). |

## 4. P3 — **6**

| # | Constat (preuve) |
|---|---|
| **P3-1** | **FK `contactId` → 500 non-JSON au lieu de 400/409** : 1 FK entrante `adherents.contact_id → contacts.id` (`schema-metier.ts:334`, `drizzle/0000:232`) **non mappée** : `creerAvecAudit` n'a aucun `catch` (`ecriture-auditee.ts:40-52`) ; seul `supprimerAvecAudit` rattrape (`:151-152` `estViolationContrainteFk`) → uuid valide mais contact absent = `23503` → **500**. |
| **P3-2** | **Exceptions DB non mappées → 500 hors format `{ error }`** (GET `:12`, POST `:26-30`) : ni `select` ni `insert` encadrés (panne de base…) → corps non-JSON. Dette structurelle récurrente (motif repris des audits 16-28). |
| **P3-3** | **Lectures non journalisées (RGPD « qui a accès »)** : `route.ts:12-13` sort tous les rattachements de membres sans passer par `consignerAudit` — `ActionAudit` n'autorise que `"creation" \| "modification" \| "suppression"` (`audit.ts:6`). Aucune trace de consultation de données personnelles. Structurel, identique partout (c411 AD10 = P3 concordant). |
| **P3-4** | **0 test** : grep `adherent` dans `src/**/*.test.ts` → **3 occurrences toutes hors route** (`donnees-demo.test.ts:29`, `rapprochement-bancaire.test.ts:6-7`) ; glob `src/app/api/adherents/**/*.test.ts` → 0. Manquent : 401/403 par rôle (`pilotage` lecture seule ; `mc`/`artiste`/`editeur` 403), 400 corps malformé, 409 doublon `contactId`, 400/409 FK. Modèle : logique extraite dans `src/lib/` + test (pattern AGENTS.md). |
| **P3-5** | **`select()` complet sans projection** : `route.ts:12` expose `rangAlerte`, `version` (métadonnées internes, non sensibles) sur la collection. |
| **P3-6** | **`dateAdhesion` regex-only** : `dateSchema` = regex `^\d{4}-\d{2}-\d{2}$` seule (`validation.ts:7-9`), pas de contrôle calendaire → `"2026-99-99"` passe zod, colonne `date` PG (`schema-metier.ts:335`) rejette (`22007`) → **500**. Fix central (même champ sur `consentements`), pas par route. |

## 5. Divergences vs antériorités

- **P1 — connu : AUCUN → confirmé 0 P1.** Concorde avec l'**audit 28** (`coord-20261230-004111-3ouu-report.md:1764-1828` = 0 P1) et **c411** (`coord-20261230-160431-c411-report.md:312` = 0 P1). *Divergence à signaler* : `docs/coord-audit-adherents-20261230.md` (audit COORD1 du même jour) porte **1 P1** (« GET sans scoping portefeuille ») — **non retenu ici**, motifs §2 (table sans `responsableId` = périmètre absent, Q-C1 ouverte, 2 antériorités en P2/P3). **Arbitrage Q-C1 requis** : si option (b) (jointure) retenue → **remontée P2-5 en P1**.
- **P2 — connus : `unicité` + `request.json` + `contactId hors RLS` → les 3 confirmés** (P2-1, P2-2, P2-4), **plus 2 ajoutés** : P2-3 GET non borné (P2 aussi dans l'audit 28, non listé dans le contexte reçu) et P2-5 liste non scopée (calibration propre, cf. divergence P1 ci-dessus).
- **Recouvrements audit 28** : P2-1↔P2-1, P2-2↔P2-2, P2-3↔P2-3, P2-4↔P2-4 ; P3-1↔P3-1, P3-2↔P3-2, P3-3↔P3-3, P3-4↔P3-4, P3-5↔P3-5. **Ajouts** : P3-6 (`dateAdhesion`, vu sur `consentements` C6, non coté par l'audit 28 sur ce fichier), P2-5.
- **Recouvrements c411 (Audit B, 0 P1 / 3 P2 / 3 P3 / 4 Info)** : AD5↔P2-3, AD6↔P2-5, AD7↔P2-4, AD8↔P2-1 (**P3 → P2**), AD9↔P2-2 (**P3 → P2**), AD10↔P3-3 ; AD1-AD4/Info recoupés en I-1..I-6.

## 6. Méthode / preuves

- Lecture intégrale `src/app/api/adherents/route.ts` (33 l.) ; contexte : `autorisation.ts:75-79,277-302`, `rbac-middleware.ts:17-18,77-90`, `proxy.ts:84-101`, `validation.ts:7-9,181-185,739-751`, `ecriture-auditee.ts:34-52,138-167`, `audit.ts:6,24-49`, `rls.ts:12-51`, `schema-metier.ts:332-346`, `contacts/route.ts:19-40` (contre-preuves RLS + `limit(500)` + JSON gardé), `seed-demo.ts:135-168`, `adherents/[id]/route.ts` (dédup, hors périmètre), `adherent-form.tsx` (appelant POST/PATCH).
- Greps : `adherents` dans `docs/lock-*.md` (5 fichiers, 1 lock non actif sur la cible) ; `adherents` dans `drizzle/*.sql` (0 UNIQUE) ; `unique\(` dans `schema-metier.ts` (0 sur `adherents`) ; `adherent` dans `src/**/*.test.ts` (3 hors route) ; `"/api/adherents"` dans `src/` (3 occurrences, 0 appelant GET) ; `estViolationContrainteFk` dans `src/` (jamais dans `creerAvecAudit`).
- Antériorités lues : `coord-20261230-004111-3ouu-report.md:1764-1828` (audit 28), `coord-20261230-160431-c411-report.md:312-353` (Audit B), `coord-audit-adherents-20261230.md` (audit COORD1), `coord-audit-consentements-20261230.md` (base calibration P1 + `[id]` non redoublé).
- **0 fichier hors `docs/` modifié** (lock 3ouu + ce rapport + `coord-log.md` uniquement), 0 commande `npm`, 0 `git`, 0 test exécuté, 0 question utilisateur.

## 7. Chiffres exacts

| Indicateur | Valeur |
|---|---|
| Locks **actifs** couvrant la cible (hors 3ouu) | **0** (`c411-adherents-route` = `libéré`) |
| Fichiers / lignes / handlers audités | **1 / 33 / 2** |
| Handlers avec `verifierDroit` en tête | **2 / 2** |
| Préfixes `PREFIXES_RBAC` couvrant la cible | **1 / 1** (`rbac-middleware.ts:18`) |
| Contrôles RLS (`clauseResponsable`) sur la route | **0** (table sans colonne périmètre) |
| `request.json()` canonné | **0 / 1** (POST `:20` non gardé) |
| GET bornés | **0 / 1** ; appelants GET identifiés : **0** |
| Idempotence / index unique `contact_id` | **0 / 0** (intention prouvée `seed-demo.ts:155-168`) |
| Écritures auditées transactionnellement | **1 / 1** (`creerAvecAudit`) |
| FK entrantes → code réel | **1** (`contacts` → **500**, non 409) |
| Écritures publiques / scopes API publique | **0 / 0** |
| **P1 / P2 / P3 / Info** | **0 / 5 / 6 / 6** |
| Chemins générant un 500 aujourd'hui | **4** (JSON non gardé, FK `contactId`, date calendaire, exception DB) |
| Tests couvrant la route | **0** |
| Fichiers modifiés / commits / commands npm | **0 / 0 / 0** (seul ce rapport créé) |

*Fin du rapport — lecture seule respectée sur le code, écriture limitée au lock 3ouu + ce rapport + `coord-log.md`.*
