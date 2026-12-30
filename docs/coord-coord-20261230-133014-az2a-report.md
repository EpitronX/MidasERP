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
