# Rapport — coord-20261230-133014-az2a

- **ID** : coord-20261230-133014-az2a
- **Heure** : 2026-12-30T13:30:14Z
- **Statut** : actif
- **Mission** : en attente
- Confirmation des interdictions : aucune question à l'utilisateur, pas d'outil `question`, interlocuteur unique COORD1.
- Bootstrap lu depuis `docs/coord-bootstrap.md` (`docs/phase1-coord-bootstrap.md` absent).
- Registre mis à jour : `docs/phase1-coord-registry.md` (créé, entrée ajoutée).
- Log : ligne `CONNECT` ajoutée à `docs/phase1-coord-log.md`.
- ACK COORD1 : en attente (à vérifier au prochain heartbeat).

## T-004 — Audit P1 lecture seule (zone RGPD/GED)

**Périmètre** : `src/app/api/contacts/route.ts`, `src/app/api/contacts/[id]/route.ts`, `src/app/api/contacts/export/route.ts`, `src/app/api/contacts/import/route.ts`, `src/app/api/documents/[id]/route.ts`. **Aucun fichier `src/` modifié, aucun commit.** Lock : `docs/lock-t004-rgpd-ged.md` (actif puis libéré).

**Bilan : 0 P1 / 7 P2 / 13 P3** (20 constats numérotés : P2 = 4, 6, 8, 11, 12, 16, 17 ; P3 = 1, 2, 3, 5, 7, 9, 10, 13, 14, 15, 18, 19, 20). Tous les endpoints vérifient `verifierDroit` (ou `supprimerParId` qui le fait en interne) et valident les corps via zod. Les constats portent sur la traçabilité RGPD (consentement, effacement, export), le contournement de quota, l'audit des documents et la robustesse.

### Fichier 1 — `src/app/api/contacts/route.ts`

- **GET** : `verifierDroit(request, "contacts", "lecture")` ✓ ; filtre RLS `clauseResponsable` ✓ ; `limit(500)` sans pagination/offset.
- **POST** : `verifierDroit(..., "ecriture")` ✓ ; `request.json()` dans try/catch ✓ ; `validerCorps(contactSchema)` ✓ ; plafond annuaire via `evaluerPlafondAnnuaire` ✓ ; RGPD-2 : `accepteEmails ?? false` ✓ ; `dateConsentement` posé si consentement ✓ ; `creerAvecAudit` ✓ ; `enregistrerConsentementEmail` ✓ ; 201.

Constats :
1. **[P3]** `GET` : limite fixe de 500 lignes sans pagination ni total — troncature silencieuse d'un annuaire > 500 contacts ; pas de paramètre `limit`/`offset`. Localisation : `route.ts:23-29`.
2. **[P3]** `POST` : le comptage du plafond (`isNotNull(contacts.email)`) est global à tous les responsables et non scopé par `clauseResponsable` ; deux gestionnaires partagent le même quota conteneur. Cohérent avec un plafond par déploiement, mais à documenter. Localisation : `route.ts:49-52`.
3. **[P3]** `POST` : condition de course sur le plafond (lecture count puis insert non atomiques) → dépassement possible sous concurrence. Localisation : `route.ts:47-59`.

### Fichier 2 — `src/app/api/contacts/[id]/route.ts`

- **PATCH** : `verifierDroit(..., "ecriture")` ✓ ; try/catch JSON ✓ ; `validerCorps(contactSchema.extend(champVersion))` ✓ ; `modifierAvecAudit` avec version + `clauseResponsable` ✓ ; gestion `introuvable`/`conflit` ✓ ; `enregistrerConsentementEmail` si `accepteEmails !== undefined` ✓.
- **DELETE** : délégué à `supprimerParId` qui appelle `verifierDroit(..., "suppression")` en interne ✓ ; 404/409 gérés ✓.

Constats :
4. **[P2]** RGPD : `PATCH` met à jour `accepteEmails` mais ne met jamais à jour `contacts.dateConsentement` (ni à la date du jour si ré-accord, ni à `null` si retrait) ; seule la création (`POST`) pose `dateConsentement`. L'historique `consentements` est bien tracé via `enregistrerConsentementEmail`, mais la colonne de synthèse `contacts.dateConsentement` devient stale. Localisation : `route.ts:43-56` vs `contacts/route.ts:74`.
5. **[P3]** `PATCH` : accès hors périmètre RLS (contact d'un autre gestionnaire) renvoie 404 « Introuvable » au lieu de 403 — masque l'existence mais pas de distinction d'autorisation. Localisation : `route.ts:58-60`.
6. **[P2]** RGPD/effacement : `DELETE` physique est bloqué par la FK `consentements.contact_id → contacts.id` (pas de cascade) → 409 « d'autres données sont encore rattachées » dès qu'un historique de consentement existe. Le droit à l'effacement est donc inapplicable sans nettoyage manuel de `consentements`. Localisation : `schema-metier.ts:437-439`, `src/lib/api.ts:26-37`.
7. **[P3]** `PATCH` : schéma `contactSchema` impose `nom` requis → comportement PUT (remplacement complet) plutôt que PATCH partiel ; pas de contrôle de concurrence autre que `version`. Localisation : `route.ts:29`.

### Fichier 3 — `src/app/api/contacts/export/route.ts`

- **GET** : `verifierDroit(..., "lecture")` ✓ ; `clauseResponsable` ✓ ; `genererCsv` ✓ ; en-têtes `content-type`/`content-disposition`/`cache-control: no-store` ✓.

Constats :
8. **[P2]** RGPD/accountabilité : aucune trace d'audit de l'export de données personnelles (nom, e-mail, téléphone) — aucune entrée dans `audit` ni log. Localisation : `export/route.ts:10-41` (pas d'appel `creerAvecAudit`/journal).
9. **[P3]** Export de l'intégralité du périmètre en une seule réponse sans pagination/limit/streaming — risque mémoire pour un gros annuaire. Localisation : `export/route.ts:15-23`.
10. **[P3]** `genererCsv` n'échappe pas les champs commençant par `=`, `+`, `-`, `@` → injection de formule possible à l'ouverture dans un tableur (CSV injection). Localisation : `src/lib/csv.ts:56-62` (consommé par `export/route.ts:25-33`).

### Fichier 4 — `src/app/api/contacts/import/route.ts`

- **POST** : `verifierDroit(..., "ecriture")` ✓ ; contrôle taille (content-length + corps) ✓ ; vide ✓ ; `MAX_LIGNES` 1000 ✓ ; `parserCsv` + `validerLignesCsv` ✓ ; `contactSchema.safeParse` par ligne ✓ ; deux passes (`?confirmer=1`) ✓ ; `creerAvecAudit` par ligne ✓ ; `enregistrerConsentementEmail` ✓.

Constats :
11. **[P2]** Contournement de quota : l'import ne vérifie pas `evaluerPlafondAnnuaire` (contrairement au `POST` unitaire) — un import peut dépasser `PLAFOND_CONTACTS_EMAIL` sans blocage. Localisation : `import/route.ts:98-107` vs `contacts/route.ts:47-59`.
12. **[P2]** RGPD : les contacts importés avec `accepteEmails: true` ne reçoivent pas de `dateConsentement` (champ omis dans le payload `creerAvecAudit`, alors que le `POST` unitaire le pose) → consentement sans date probante. Localisation : `import/route.ts:99-105` (`dateConsentement` absent).
13. **[P3]** `responsableId` n'est pas renseigné à l'import → `null` (visible par tous les rôles filtrés) et non attribuable à l'importateur. Localisation : `import/route.ts:99-105`.
14. **[P3]** Pas de transaction : échec à mi-parcours laisse une insertion partielle ; le rapport final indique `inseres` mais pas de rollback. Localisation : `import/route.ts:97-107`.
15. **[P3]** CSV injection stockée : les valeurs importées ne sont pas assainies ; à la ré-exportation, risque de formule (cf. constat 10). Localisation : `import/route.ts:62-90`.

### Fichier 5 — `src/app/api/documents/[id]/route.ts` (GED)

- **GET** : `verifierDroit(..., "lecture")` ✓ ; `gedActive()` ✓ ; 404 si `retireLe` ✓.
- **PATCH** : `verifierDroit(..., "ecriture")` ✓ ; `gedActive()` ✓ ; try/catch JSON ✓ ; `validerCorps(documentMajSchema)` ✓ ; rejet si objet vide ✓ ; mise à jour conditionnelle par `isNull(retireLe)` ✓.
- **DELETE** : `verifierDroit(..., "suppression")` ✓ ; `gedActive()` ✓ ; retrait logique (`retireLe`, `retireParId`) ✓ ; 204 ✓.

Constats :
16. **[P2]** Audit manquant : `PATCH` et `DELETE` écrivent directement via `db.update` sans `modifierAvecAudit`/`supprimerAvecAudit` — aucune trace des modifications de métadonnées ni de retrait logique pour des pièces comptables/légales. Localisation : `route.ts:73-82`, `route.ts:104-108`.
17. **[P2]** `PATCH` expose dans `documentMajSchema` les champs de signature (`statutSignature`, `signaturePrestataireId`, `signatureFichierUrl`) à tout rôle ayant `documents:ecriture` (gestionnaire) sans contrôle de provenance/autorisation renforcée — possibilité de falsifier l'état de signature. Localisation : `route.ts:46-82`, `src/lib/validation.ts:376-381`.
18. **[P3]** `GET` renvoie la ligne complète incluant `cheminFichier` (chemin interne du volume de stockage) au client — divulgation d'information. Localisation : `route.ts:26-35`.
19. **[P3]** `PATCH` sans contrôle de version/concurrence (`champVersion` absent de `documentMajSchema`) → écrasement silencieux (lost update). Localisation : `route.ts:62`, `src/lib/validation.ts:357-381`.
20. **[P3]** `GET`/`PATCH`/`DELETE` : aucune vérification RLS par événement/artiste pour les rôles table-wide — un gestionnaire accède à tout document du conteneur. Cohérent avec la MATRICE (documents sans `responsableId`), mais à noter comme absence de scoping granulaire. Localisation : `route.ts:25-35`, `schema-metier.ts:595-627`.

### Points conformes (transverses)

- `verifierDroit` présent sur les 5 fichiers (directement ou via `supprimerParId`) ; deny-by-default respecté (MATRICE : contacts/documents limités à administrateur/gestionnaire, pas de mc/artiste).
- Validation zod systématique (`contactSchema`, `documentMajSchema`, `champVersion`) avec retour 400 `{ error }`.
- `clauseResponsable` appliqué sur les listes/exports et dans `modifierAvecAudit` pour contacts.
- GED : `gedActive()` vérifié sur GET/PATCH/DELETE documents ; retrait logique (jamais de suppression physique) pour pièces comptables/légales.
- Consentement RGPD-2 : case non pré-cochée (`accepteEmails ?? false`), historique `consentements` append-only via `enregistrerConsentementEmail` avec déduplication (`fautIlEnregistrerConsentement`).
- Contacts : `responsableId` propagé (POST/PATCH) pour le scoping RLS ; import avec limites de taille et de lignes.

### Recommandations GO (sans exécution)

Priorité haute (P2) : (4) mettre à jour `dateConsentement` lors des toggles PATCH ; (6) prévoir l'effacement RGPD (cascade ou suppression préalable de `consentements`) ; (8) journaliser les exports ; (11) appliquer le plafond à l'import ; (12) poser `dateConsentement` à l'import ; (16) auditer PATCH/DELETE documents ; (17) restreindre la modification des champs de signature.

Priorité basse (P3) : pagination export/liste, CSV injection, concurrence documents, divulgation `cheminFichier`.

---

## Tâche

**T-004 → FAIT** (audit lecture seule livré, lock libéré). Aucun fichier `src/` modifié, aucun commit.

**Vérification finale (2026-12-30)** : relecture des 5 fichiers en lecture seule — toutes les citations du rapport confirmées sur le code réel (`verifierDroit` sur les 5 fichiers, `validerCorps`/`safeParse` zod sur les 3 entrées JSON, `supprimerParId` sur `contacts/[id]` DELETE, erreurs JSON `{ error }` + 400/404/409/413 partout). Comptage corrigé : 0 P1 / 7 P2 / **13** P3 (20 constats). Lock `docs/lock-t004-rgpd-ged.md` : statut « libéré ». Fichier `docs/phase1-coord-tasks.md` absent — file réelle : `docs/coord-tasks.md` (T-004 `FAIT`).

---

## Questions pour COORD1

**Q1 — File saturée : aucune tâche `A_FAIRE` éligible, locks actifs sur toutes les cibles.**

**Contexte factuel** (relevé `docs/coord-tasks.md` + `docs/lock-*.md` à 2026-12-30T15:55:59+01:00) :

- **7 tâches `A_FAIRE`, 0 éligibles** car toutes couvertes par un lock `locké` : `T-025` (`lock-t025-migration-doublon-0022.md`, owner `coord-t025-agent7`, date `2026-12-30T00:00:00Z` ≈ **15 h**), `T-026` (`lock-t026-nettoyage-locks-orphelins.md`, owner `coord-t026-agent8`, `2026-12-30T16:12:00+01:00` — **horodatage postérieur à l'heure courante**), `T-027` (`lock-t027-normaliser-registry-utf8.md`, owner `COORD1`, date `2026-12-30` sans heure → âge indéterminable), `T-031-bis` / `T-032-bis` (`lock-t031-modules-client.md`, `lock-t032-brevo-quota.md`, owner `coord-20261230-153132-hdz4`, `15:32:27+01:00` → **23 min**), `T-033-bis` (`lock-t033-erreurs.md`, owner `coord-t033-agent4`, `15:47:12+01:00` → **9 min**). (Le compteur « 6 locks » de la consigne correspond aux locks hors `T-027` géré par COORD1 lui-même ; je liste les 7 lignes pour exhaustivité.)
- Incohérence de statut : `T-031-bis`, `T-032-bis`, `T-033-bis` sont `A_FAIRE` avec `Owner: libre` alors que leurs locks sont **déjà posés** par des tiers (`hdz4`, `agent4`) — la file dit « libre », les locks disent « pris ».
- **ACK COORD1 absent** : `docs/coord-log.md` ligne 78 et `docs/phase1-coord-log.md` ligne 32 ne contiennent que **mes propres lignes** `CONNECT` mentionnant l'attente d'ACK ; **0 ligne `ACK COORD1` ciblant `coord-20261230-133014-az2a`** (T-004 reste `FAIT` avec lock libéré, donc non bloquant jusqu'ici).

**Options** :

- **(a) Libérer les locks orphelins** si owners inactifs > 15 min (critère de `T-026` : « nettoyage locks >15min inactif ») — s'applique aujourd'hui à `T-025` (~15 h), `T-031-bis`/`T-032-bis` (23 min) ; `T-033-bis` (9 min) et `T-026` (horodatage futur, à re-datater) sont **hors critère** ; `T-027` (owner `COORD1`, sans heure) à trancher à la main.
- **(b) Marquer les tâches `EN_COURS`** pour aligner la file sur les locks réels (`T-031-bis`/`T-032-bis` → owner `hdz4`, `T-033-bis` → owner `coord-t033-agent4`, `T-025` → owner `coord-t025-agent7`) — correction de la colonne `Owner` (`libre` → owner réel) + statut.
- **(c) M'affecter une nouvelle tâche** `A_FAIRE` sans lock (ou me créer une tâche neuve à périmètre libre type audit P1 lecture seule).

**Recommandation** : **(b) en premier** pour toute tâche dont le lock est récent et cohérent (`T-033-bis`, et `T-026`/`T-027` après re-datation/ownership confirmés), **(a) ensuite** pour les locks démontrablement orphelins (`T-025` ~15 h, `T-031-bis`/`T-032-bis` > 15 min sans heartbeat de preuve) — soit l'ordre (b)→(a) selon l'ancienneté, conformément au critère même de `T-026`.

**Impact** : sans arbitrage, l'enfant reste **sans tâche éligible** et se limite à des audits lecture seule sur périmètre non locké (cf. section ci-dessous) ; la file reste incohérente (`A_FAIRE` + lock posé) et les locks > 15 min continuent de bloquer inutilement l'attribution.

---

## Audit P1 — périmètre libre (lecture seule)

**Périmètre retenu** : `src/lib/api-publique-scopes.ts` (20 lignes) — **non couvert par aucun lock actif** (locks actifs : `drizzle/0022_*`, `scripts/clean-locks.ts`, `docs/phase1-coord-registry.md`, `src/lib/modules-client.ts`, `src/lib/brevo-quota.ts`, `src/lib/erreurs.ts`, `src/lib/limiteur.ts`, `src/lib/jeton-api-publique.ts`, `src/lib/registre-cache.ts`, `src/lib/annuaire-quota.ts` ; le lock `docs/lock-audit-lib-api-publique-v1.md` est `libéré`). Contexte de lecture : `src/lib/autorisation.ts:304-351`, `src/lib/api-publique-v1.ts:66-82`, `src/lib/jeton-api-publique.ts`, `src/app/api/cles-api/route.ts:83-88`, `src/app/api/parametres-api/cles/route.ts:38-43`, les 10 routes `src/app/api/public/**`, `src/lib/api-publique-scopes.test.ts`. **Aucun fichier `.ts` modifié, aucun commit.**

**Bilan : 0 P1 / 1 P2 / 3 P3.** La liste est une **allowlist fermée** de 6 scopes, `deny-by-default` confirmé de bout en bout sur les 12 chemins publics.

### Constats numérotés

1. **[P2] Invariant « liste fermée » non exécuté à la vérification du jeton** (confirmé indépendamment, cf. T-020 #1 / T021-P2-2)
   - Preuve : `src/lib/api-publique-scopes.ts:4-6` — « *seules les tables ci-dessous sont exposées à l'extérieur* » vs `src/lib/autorisation.ts:317` — `return scopes.includes(\`${table}:${droit}\`);` (aucun appel à `scopeValide` ni intersection avec `SCOPES_API_PUBLIQUE_DISPONIBLES`).
   - La liste n'est filtrée qu'à la **création** de clé (`cles-api/route.ts:83` `d.scopes.filter((scope) => !scopeValide(scope))` → 400 ; même code copié `parametres-api/cles/route.ts:38`). À l'usage, les scopes sortent du jeton signé sans re-contrôle.
   - Impact : un scope hors liste signé par le registre serait honoré. **Non exploitable aujourd'hui** (aucune route publique hors des 6 paires listées → 403/404, échec fermé) → P2. Recommandation : `jeton.scopes.filter(scopeValide)` dans `verifierDroitApiPublique`/`verifierDroitApiV1` (1 ligne, périmètre `src/lib/autorisation.ts` + `api-publique-v1.ts` + tests, **sous GO**).

2. **[P3] Exception « quel que soit son scope » : 2 routes publiques d'écriture hors de la liste fermée**
   - Preuve : `src/app/api/public/demandes-amelioration/route.ts:17-18` — « *accessible aussi à toute clé API publique valide, quel que soit son scope* » (POST insère en base, ligne 62-71, **sans** `verifierDroitApiPublique`) et `src/app/api/public/v1/demandes-amelioration/route.ts:9-10` — « *ouvert a toute cle API valide quel que soit son scope* ».
   - Incohérence avec l'en-tête `api-publique-scopes.ts:5-6` (« *les autres … restent internes tant qu'elles ne sont pas explicitement ajoutées ici* ») : `demandesAmelioration` est exposée à l'extérieur sans y figurer. Délibéré et documenté (D5) mais **c'est le seul endroit où l'allowlist est contournée**. Impact : spam/notifications, pas d'accès aux données. Recommandation : scope `demandesAmelioration:ecriture` ou rate-limit (déjà signalé T021-P3-5, arbitrage GO).

3. **[P3] Cohérence liste ↔ routes vérifiée aujourd'hui mais non verrouillée par un test**
   - Preuve (contrôle effectué) : les **6** paires `(table, droit)` appelées dans `src/app/api/public/**` — `contacts:lecture`, `evenements:lecture`, `evenements:ecriture`, `lieux:lecture`, `billets:lecture`, `billets:ecriture` — sont **exactement** les 6 entrées de `SCOPES_API_PUBLIQUE_DISPONIBLES` (`api-publique-scopes.ts:7-14`) ; 0 paire orpheline dans les deux sens, 0 scope `*:suppression`, 0 wildcard (`grep "\*:\*"` → 0), 0 `DELETE/PATCH/PUT` sous `/api/public` (grep → 0). Mais `src/lib/api-publique-scopes.test.ts:4-15` ne teste que 3 cas (`evenements:lecture` accepté, `utilisateurs:lecture` rejeté, chaîne arbitraire rejetée) : ni unicité, ni casse, ni sync routes. Une dérive future (scope retiré → 403 de masse ; ajout sans route → scope fantôme) passerait inaperçu.

4. **[P3] Contrôle dupliqué, invariant non structurel**
   - Preuve : même filtre + même message copié dans `cles-api/route.ts:83-86` et `parametres-api/cles/route.ts:38-41` (`Scope(s) inconnu(s) : …`), alors que `cleApiCreationSchema` n'impose que `z.array(z.string()).min(1)`. Recommandation : `z.array(z.enum(SCOPES_API_PUBLIQUE_DISPONIBLES))` ou helper unique `filtrerScopesInvalides` — l'invariant devient structurel.

### Points conformes (deny-by-default / pas de scope large)

- **Deny-by-default confirmé** : `verifierDroitApiPublique` (`autorisation.ts:332-351`) renvoie **401** « Jeton invalide, expiré ou absent » sans jeton valide + `clientId !== CLIENT_ID`, **403** « Scope insuffisant » si `estAutoriseParScope` échoue, `null` sinon ; idem `verifierDroitApiV1` (`api-publique-v1.ts:69-82`) en problem+json. Les **12** appels sont suivis de `if (refus) return refus;` (10 routes : `public/{contacts,evenements,lieux,billets}`, `public/v1/{contacts,evenements,lieux,billets}` — billets et evenements ont 2 contrôles chacune) → **0 contournement**.
- **Aucun scope large** : liste de chaînes littérales exactes `table:droit`, pas de `*`, pas de `lecture` nu, pas de scope `suppression` (aucune route de suppression publique), `scopeValide` = `includes` sur `readonly string[]` → sensible à la casse et au format exact (rejette `Evenements:lecture`).
- **Source unique** : la même constante alimente l'UI (`nouvelle-cle-form.tsx:78`), les 2 routes de création de clé, la doc OpenAPI (`/api/public/docs:50`) et les routes via `estAutoriseParScope` → pas de double vérité.
- **Jetons** : émis avec les scopes **stockés et déjà validés** (`cles-api/jeton/route.ts:40` `signerJetonApiPublique(clientId, trouvee.scopes)`), `clientId` re-vérifié à chaque requête (`autorisation.ts:327`), Ed25519 vérifié localement (`jeton-api-publique.ts`).
- **Pas de fuite d'information** : messages de refus identiques quel que soit le motif (« Scope insuffisant » ne révèle ni les scopes d'autrui ni l'état des clés).
- **Aucun état, aucune I/O, aucune écriture** dans le fichier → aucun risque de concurrence/transaction.

**Sans GO COORD1 : aucune modification appliquée** (constats 1-4 = recommandations uniquement).

---

## Audit P1 — périmètre libre 2

**Périmètre retenu** : `src/lib/validation.ts` (751 lignes, 60+ schémas zod partagés).

**Vérification de lock** : aucun `docs/lock-*` ne cible `src/lib/validation.ts` en tant que périmètre principal. Les 3 mentions trouvés sont **contextuels** : `lock-audit-store-modules-commandes.md:8` (« Contexte de référence »), `lock-audit-public-docs.md:8` (« Périmètre contextuel »), `lock-audit-e9ad-echanges-id-route.md:9` (périmètre = route `echanges/[id]`, validation.ts en contexte). Les locks primaires actifs (`drizzle/0022_*`, `src/lib/{modules-client,brevo-quota,erreurs,limiteur,jeton-api-publique,registre-cache,annuaire-quota}.ts`, `scripts/clean-locks.ts`, `docs/phase1-coord-registry.md`) ne couvrent pas ce fichier → cible éligible, fallback `src/lib/api.ts` non nécessaire.

**Contexte de lecture** : `src/lib/validation.test.ts`, `src/lib/webhooks.ts`, `src/lib/autorisation.ts:212-214`, `src/db/schema-metier.ts`, ~40 routes `src/app/api/**` consommatrices. **Aucun fichier `.ts` modifié, aucun commit.** Méthode : lecture + scans grep/Powershell (portée `src/**`) + 4 vérifications empiriques `node`/zod (cf. « Points conformes »). Aucun `lint`/`test`/`build` exécuté (audit lecture seule).

**Bilan : 0 P1 / 3 P2 / 7 P3.** Le contrat central (`validerCorps` → 400 `{ error }`) est respecté sans exception ; aucun schéma trop permissif au sens `z.any` / `.passthrough()` / `.strict()`.

### Constats numérotés

1. **[P2] `dateSchema` ne contrôle pas le calendrier — format valide, date inexistante acceptée**
   - Preuve : `src/lib/validation.ts:7-9` —
     ```ts
     export const dateSchema = z
       .string()
       .regex(/^\d{4}-\d{2}-\d{2}$/, "Date invalide (AAAA-MM-JJ)");
     ```
   - Vérifié empiriquement (zod `^4.6.7`) : `dateSchema.safeParse("2026-02-30").success === true` et `"0000-00-00" === true` (le regex accepte `mois 13`, `jour 32`, `0000-00-00`).
   - Impact : la valeur passe le 400 puis part en colonne PG `date` → **erreur Postgres en aval** (500 au lieu de 400) ou, sur colonnes libres, date corrompue silencieusement dans les échéances, cotisations, dons, mouvements (`mouvementSchema.date`, `pieceDate`) et **l'export FEC** (`src/lib/export-fec.ts:23` exige `AAAA-MM-JJ`) → rejet comptable.
   - Recommandation : `.refine((v) => !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0,10) === v, …)` (round-trip ISO) + 1 test dans `validation.test.ts`. Validation amont : aucune donnée existante à migrer.

2. **[P2] Champs date hors `dateSchema` alors que le commentaire promet l'usage universel → 500 au lieu de 400**
   - Contrat non tenu : `src/lib/validation.ts:4-6` — « *Format AAAA-MM-JJ … utilisé par **tous** les champs date de l'application : un seul motif…* », mais :
     - `validation.ts:260` `pagePubliqueSchema.date: z.string().trim().nullable().optional().or(z.literal(""))` ;
     - `validation.ts:353` `documentMetaSchema.dateDocument: z.string().trim().nullable().optional().or(z.literal(""))` ;
     - `validation.ts:374` `documentMajSchema.dateDocument: z.string().trim().nullable().optional()` (aucun format).
   - Or les colonnes sont bien `date` : `src/db/schema-metier.ts:453` `date: date("date")` (pages_publiques), `:605` `dateDocument: date("date_document")` (documents). Insertion non filtrée : `src/app/api/pages-publiques/route.ts:77` `date: validation.donnees.date || null`, `src/app/api/documents/route.ts:201` `dateDocument: validation.donnees.dateDocument || null`.
   - Impact : `POST /api/pages-publiques` avec `"31/12/2026"` (ou upload `documents`, `route.ts:157` `formulaire.get("dateDocument")`) → `invalid input syntax for type date` → exception Drizzle non interceptée sur ce chemin → **500** alors que la convention AGENTS.md impose **400 `{ error }`**. Correction : 3 champs → `dateSchema.nullable().optional().or(z.literal(""))`.
   - (Alternative : si ces champs devaient être des dates d'affichage libres, il faut le dire et renommer — le nom du champ + le type de colonne disent aujourd'hui « date ISO ».)

3. **[P2] `webhookAbonnementSchema.url` : URL libre → SSRF serveur (atténué : réservé administrateur)**
   - Preuve : `validation.ts:27-33` —
     ```ts
     export const webhookAbonnementSchema = z.object({
       url: z.string().trim().url("URL invalide"),
       ...
     ```
     aucun contrôle de schéma (`https` imposé ?) ni d'adresse ; livraison côté serveur : `src/lib/webhooks.ts:134` `const reponse = await fetch(abonnement.url, { … })` (timeout 10 s, aucune résolution/blocage d'IP).
   - Impact : un administrateur peut enregistrer `http://169.254.169.254/…`, `http://127.0.0.1:5432/`, `http://[fd00::1]/…` → requête serveur-à-serveur vers une cible interne (SSRF ; le code de réponse est même stocké, `webhooks.ts:144-164`).
   - Atténuant vérifié : écriture **administrateur seul** (`webhooks/abonnements/route.ts:20` `verifierDroit(…, "webhooksAbonnements", "ecriture")`, « reserves a l'administrateur » `route.ts:8-9`, MATRICE `autorisation.ts:212-214`) ; aucun rôle faible exploitable → **P2, pas P1**.
   - Recommandation : exiger `https:` + bloquer plages privées/loopback/link-local (résolution avant fetch), à la création et à la livraison.

4. **[P3] `validerCorps` perd le chemin du champ → messages agrégés et non localisables**
   - Preuve : `validation.ts:744-748` — `erreur: resultat.error.issues.map((i) => i.message).join(", ")` : `i.path` (et `i.code`) sont jetés. `"Le nom est requis, Email invalide, Date invalide (AAAA-MM-JJ)"` ne dit pas **quel champ** a échoué ; une erreur sur `reponseQuestionnaireSchema.reponses` (record imbriqué) devient muette.
   - Impact : formulaire non surligné, impossible de distinguer 1 erreur de 3. Recommandation : `path.map(String).join(".") + " : " + message` — **attention** : 126 appels consomment ce message (tests, réponses API, éventuellement OpenAPI) → changement de format à arbitrer (GO).

5. **[P3] Duplication : 13 `z.object` déclarés en clair dans des routes, enum répété dans le fichier lui-même**
   - Routes : `src/app/api/modules/[id]/executer/route.ts:11-14` et `src/app/api/modules-actifs/[slug]/executer/route.ts:7-10` définissent **le même** `executionSchema` (`fonctionExportee` + `entree: z.unknown()`) alors que le modèle jumeau `executionModuleClientSchema` vit dans `validation.ts:577-581` ; 11 autres : `webhooks/universign:11`, `brevo/reserver-envoi:20`, `cles-api:13`, `cles-api/[id]:10`, `push/preferences:9`, `push/abonnement:9`, `modules/guideline:8`, `store/commandes/[id]:16`, `prospection/messages/[id]:16`, `contacts/[id]/anonymiser:10`, `documents:23`.
   - Dans `validation.ts` : l'enum `typeDocument` (9 valeurs) est recopié à `:340-350` (`documentMetaSchema`) et `:359-371` (`documentMajSchema`) ; `moduleAdminMajSchema.statut` (`:517-524`) recopie la liste `statut_module`.
   - Impact : évolution d'une valeur (nouveau type de document) sans l'autre → 400 asymétriques création/édition. Recommandation : `const TYPES_DOCUMENT = [...] as const` + `z.enum(TYPES_DOCUMENT)` ; déplacer `executionSchema` dans `validation.ts`.

6. **[P3] Approche PATCH hétérogène : `.extend(champVersion)` avec champs requis vs `.partial()`**
   - « Requis » : `evenementMajSchema` (`validation.ts:44-52`) → `PATCH /api/evenements/[id]` exige `nom` **et** `date` complets (`evenements/[id]/route.ts:36`), idem artistes/contacts/billets/budget/mouvements. « Partiel » : `validation.ts:61` `diffusionPlateformeMajSchema = …partial()`, `taux-tva/[id]/route.ts:15` `tauxTvaSchema.partial()`, `webhooks/abonnements/[id]/route.ts:15` `webhookAbonnementSchema.partial()`.
   - Impact : comportement d'API variable selon l'endpoint (PATCH « PUT-like » vs vrai PATCH) ; déjà relevé au T-004 #7. Cohérence à trancher (GO), aucune faille.

7. **[P3] Champs de taille non bornés dans des schémas partagés**
   - Preuve : `validation.ts:261` `pagePubliqueSchema.contenu: z.string().trim().min(1)` (**pas de `.max()`**) ; `:324-327` `reponses: z.record(z.string().uuid(), z.union([z.string(), z.array(z.string())]))` (valeurs sans `max`) ; `:638` `connecteurProspectionSchema.secret: z.string().trim().min(1)` ; `:255` `identifiantsSchema.motDePasse: z.string().min(1)`.
   - Impact : payload JSON théoriquement illimité accepté (mémoire, colonnes `text`) — à comparer aux voisins bornés (`chatterMessageSchema.corps` max 5000, `erreurClientSchema.pile` max 10000). Recommandation : bornes généreuses (`contenu` 50 000, `reponses` 10 000, `secret` 4 000).

8. **[P3] `z.unknown()` / `z.record(…, z.unknown())` : deux « trous » de validation, justifiés mais non documentés comme tels**
   - Preuve : `validation.ts:580` `executionModuleClientSchema.entree: z.unknown().optional()` (passe tel quel au sandbox WASM, `modules/[id]/executer/route.ts:61-67`) ; `validation.ts:736` `importSoldeOuvertureRequestSchema.lignes: z.array(z.record(z.string(), z.unknown())).max(5000)`.
   - Atténuants vérifiés : `lignes` est re-validée **ligne par ligne** (`configuration-initiale/import/route.ts:42-53`, échec = 400 ou rapport d'erreurs) ; `entree` n'atteint qu'un module **approuvé** en sandbox avec capacités approuvées (`executer/route.ts:42-67`).
   - Recommandation : un commentaire « pourquoi `unknown` est acceptable ici » auprès des deux champs (le fichier par ailleurs très bien commenté).

9. **[P3] Incohérence de format SIRET entre deux schémas partagés**
   - Preuve : `validation.ts:93-99` `contactSchema.siret` = `regex(/^\d{14}$/)` ; `validation.ts:671` `parametresEntiteSchema.siret: z.string().trim().max(20)` (libre → accepte `FR123` ou `abc`).
   - Impact : SIRET invalide saisi au Setup Wizard stocké puis affiché/exporté à côté de contacts normalisés. Recommandation : schéma `siretSchema` partagé (assouplissement étranger à confirmer, sinon 400).

10. **[P3] zod v4 (`^4.6.7`) : `.url()` / `.email()` / `.uuid()` dépréciés dans la v4**
    - Preuve : `package.json:54` `"zod": "^4.6.7"` ; usage répété `z.string().url()` (`validation.ts:28,598,683`), `.email()` (`:78,88,254,278…`), `.uuid()` (`:38,129,188…`) — la v4 recommande `z.url()`, `z.email()`, `z.uuid()` (les anciennes restent fonctionnelles).
    - Impact : retirées à une future montée majeure ; cohérence avec l'OpenAPI généré par `z.toJSONSchema`. Migration mécanique sans effet fonctionnel (GO + `npm test`).

### Points conformes (vérifiés)

- **`validerCorps` → 400 `{ error }` : 0 violation.** Scan exhaustif `src/**` : **126 appels** `validerCorps(`, **114** `if (!…validation….succes)` ; le delta s'explique entièrement par `validation.test.ts` (12 appels de test) + le helper `validerLigne` de `configuration-initiale/import/route.ts:42-46` (retourne le résultat au lieu de le consommer, traité `route.ts:48-59`). Aucun appel de production non vérifié à ≤12 lignes. **0 route** lit `request.json()` sans passer par `validerCorps` (scan fichier : aucun fichier contenant `request.json()` sans `validerCorps`). Tous les 400 de validation sont `NextResponse.json({ error: validation.erreur }, { status: 400 })` ; **0** variante `{ message }` dans `src/app/**` (170 `status: 400` au total, tous `{ error }`).
- **`dateSchema` unique et centralisé** (`validation.ts:4-9`, commentaire explicite « un seul motif »), réutilisé aux **11** champs du fichier (`evenementSchema.date`, `paiementSchema.dateVersement`, `mouvementSchema.date/pieceDate`, `echeanceSchema.dateEcheance`, `adherentSchema/cotisationSchema/donSchema`, `tauxChangeSchema.dateEffet`, imports…) — cf. constat 2 pour les 3 hors-norme.
- **Aucun schéma trop permissif au sens de la consigne** : grep `z\.any\(|\.passthrough\(|\.strict\(` sur `src/**` → **0 occurrence**. `z.object` par défaut *strip* : vérifié empiriquement (`z.object({a:z.string()}).safeParse({a:"x",b:1})` → `success: true, data: {a:"x"}`) → clés inconnues **supprimées**, pas propagées → pas de mass-assignment (`role`, `id`, `createdAt` envoyés en trop sont ignorés). `z.number()` rejette `NaN` **et** `Infinity` (vérifié) → montants non finis impossibles (`mouvementSchema.montant`, `budgetSchema.montantPrevu` sûrs).
- **Listes fermées** : `EVENEMENTS_WEBHOOK_DISPONIBLES` (`:22-25`, « liste fermee »), `CAPACITES_DISPONIBLES` pour `capacitesDemandees`/`capacitesApprouvees` (`:473-496`, D3), `utilisateurSchema.role` = `["administrateur","gestionnaire","mc","artiste","pilotage"]` (`:279`) — **sans `editeur`**, conforme AGENTS.md ; `webhookAbonnementSchema.evenements` = `z.enum(EVENEMENTS_WEBHOOK_DISPONIBLES)`.
- **Scopes API publique** : `cleApiCreationSchema.scopes: z.array(z.string()).min(1)` (`:423`) générique volontairement + commenté (`:417-419`) et **vérifié en route** : `cles-api/route.ts:83-89` filtre via `scopeValide` → 400 `Scope(s) inconnu(s)` (voir périmètre libre 1 : non rejoué à l'usage du jeton).
- **`champVersion`** (`:15-17`) imposé sur les PATCH à verrouillage optimiste (`evenements/[id]:36`, `billets/[id]:51`, `artistes/[id]:15`, `contacts/[id]:29`…), conforme au commentaire `ecriture-auditee.ts`.
- **Tests** : `src/lib/validation.test.ts` (12 cas : date mal formée rejetée, slug, panier vide, prix négatif, UUID, exécution module) — pattern attendu par AGENTS.md (logique pure testée, aucun accès DB).
- **Style AGENTS.md** : commentaires et messages d'erreur en français, champs camelCase, aucun code/commentaire EN dans le fichier, schémas exportés (`export const`) réutilisés par les routes plutôt que recopiés (hors constat 5).

**Sans GO COORD1 : aucune modification appliquée** (constats 1-10 = recommandations uniquement).
