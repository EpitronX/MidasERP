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

Constats : 4. **[P2]** RGPD : `PATCH` met à jour `accepteEmails` mais ne met jamais à jour `contacts.dateConsentement` (ni à la date du jour si ré-accord, ni à `null` si retrait) ; seule la création (`POST`) pose `dateConsentement`. L'historique `consentements` est bien tracé via `enregistrerConsentementEmail`, mais la colonne de synthèse `contacts.dateConsentement` devient stale. Localisation : `route.ts:43-56` vs `contacts/route.ts:74`. 5. **[P3]** `PATCH` : accès hors périmètre RLS (contact d'un autre gestionnaire) renvoie 404 « Introuvable » au lieu de 403 — masque l'existence mais pas de distinction d'autorisation. Localisation : `route.ts:58-60`. 6. **[P2]** RGPD/effacement : `DELETE` physique est bloqué par la FK `consentements.contact_id → contacts.id` (pas de cascade) → 409 « d'autres données sont encore rattachées » dès qu'un historique de consentement existe. Le droit à l'effacement est donc inapplicable sans nettoyage manuel de `consentements`. Localisation : `schema-metier.ts:437-439`, `src/lib/api.ts:26-37`. 7. **[P3]** `PATCH` : schéma `contactSchema` impose `nom` requis → comportement PUT (remplacement complet) plutôt que PATCH partiel ; pas de contrôle de concurrence autre que `version`. Localisation : `route.ts:29`.

### Fichier 3 — `src/app/api/contacts/export/route.ts`

- **GET** : `verifierDroit(..., "lecture")` ✓ ; `clauseResponsable` ✓ ; `genererCsv` ✓ ; en-têtes `content-type`/`content-disposition`/`cache-control: no-store` ✓.

Constats : 8. **[P2]** RGPD/accountabilité : aucune trace d'audit de l'export de données personnelles (nom, e-mail, téléphone) — aucune entrée dans `audit` ni log. Localisation : `export/route.ts:10-41` (pas d'appel `creerAvecAudit`/journal). 9. **[P3]** Export de l'intégralité du périmètre en une seule réponse sans pagination/limit/streaming — risque mémoire pour un gros annuaire. Localisation : `export/route.ts:15-23`. 10. **[P3]** `genererCsv` n'échappe pas les champs commençant par `=`, `+`, `-`, `@` → injection de formule possible à l'ouverture dans un tableur (CSV injection). Localisation : `src/lib/csv.ts:56-62` (consommé par `export/route.ts:25-33`).

### Fichier 4 — `src/app/api/contacts/import/route.ts`

- **POST** : `verifierDroit(..., "ecriture")` ✓ ; contrôle taille (content-length + corps) ✓ ; vide ✓ ; `MAX_LIGNES` 1000 ✓ ; `parserCsv` + `validerLignesCsv` ✓ ; `contactSchema.safeParse` par ligne ✓ ; deux passes (`?confirmer=1`) ✓ ; `creerAvecAudit` par ligne ✓ ; `enregistrerConsentementEmail` ✓.

Constats : 11. **[P2]** Contournement de quota : l'import ne vérifie pas `evaluerPlafondAnnuaire` (contrairement au `POST` unitaire) — un import peut dépasser `PLAFOND_CONTACTS_EMAIL` sans blocage. Localisation : `import/route.ts:98-107` vs `contacts/route.ts:47-59`. 12. **[P2]** RGPD : les contacts importés avec `accepteEmails: true` ne reçoivent pas de `dateConsentement` (champ omis dans le payload `creerAvecAudit`, alors que le `POST` unitaire le pose) → consentement sans date probante. Localisation : `import/route.ts:99-105` (`dateConsentement` absent). 13. **[P3]** `responsableId` n'est pas renseigné à l'import → `null` (visible par tous les rôles filtrés) et non attribuable à l'importateur. Localisation : `import/route.ts:99-105`. 14. **[P3]** Pas de transaction : échec à mi-parcours laisse une insertion partielle ; le rapport final indique `inseres` mais pas de rollback. Localisation : `import/route.ts:97-107`. 15. **[P3]** CSV injection stockée : les valeurs importées ne sont pas assainies ; à la ré-exportation, risque de formule (cf. constat 10). Localisation : `import/route.ts:62-90`.

### Fichier 5 — `src/app/api/documents/[id]/route.ts` (GED)

- **GET** : `verifierDroit(..., "lecture")` ✓ ; `gedActive()` ✓ ; 404 si `retireLe` ✓.
- **PATCH** : `verifierDroit(..., "ecriture")` ✓ ; `gedActive()` ✓ ; try/catch JSON ✓ ; `validerCorps(documentMajSchema)` ✓ ; rejet si objet vide ✓ ; mise à jour conditionnelle par `isNull(retireLe)` ✓.
- **DELETE** : `verifierDroit(..., "suppression")` ✓ ; `gedActive()` ✓ ; retrait logique (`retireLe`, `retireParId`) ✓ ; 204 ✓.

Constats : 16. **[P2]** Audit manquant : `PATCH` et `DELETE` écrivent directement via `db.update` sans `modifierAvecAudit`/`supprimerAvecAudit` — aucune trace des modifications de métadonnées ni de retrait logique pour des pièces comptables/légales. Localisation : `route.ts:73-82`, `route.ts:104-108`. 17. **[P2]** `PATCH` expose dans `documentMajSchema` les champs de signature (`statutSignature`, `signaturePrestataireId`, `signatureFichierUrl`) à tout rôle ayant `documents:ecriture` (gestionnaire) sans contrôle de provenance/autorisation renforcée — possibilité de falsifier l'état de signature. Localisation : `route.ts:46-82`, `src/lib/validation.ts:376-381`. 18. **[P3]** `GET` renvoie la ligne complète incluant `cheminFichier` (chemin interne du volume de stockage) au client — divulgation d'information. Localisation : `route.ts:26-35`. 19. **[P3]** `PATCH` sans contrôle de version/concurrence (`champVersion` absent de `documentMajSchema`) → écrasement silencieux (lost update). Localisation : `route.ts:62`, `src/lib/validation.ts:357-381`. 20. **[P3]** `GET`/`PATCH`/`DELETE` : aucune vérification RLS par événement/artiste pour les rôles table-wide — un gestionnaire accède à tout document du conteneur. Cohérent avec la MATRICE (documents sans `responsableId`), mais à noter comme absence de scoping granulaire. Localisation : `route.ts:25-35`, `schema-metier.ts:595-627`.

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

**Q2 — 2026-12-30** : Contexte : file `docs/coord-tasks.md` à **0 tâche `A_FAIRE`** (32 `FAIT` / 4 `EN_COURS` lockées / 1 `BLOQUE` `T-025` en attente GO). ACK COORD1 absent à ce stade. 4 audits P1 libres réalisés (cumul **0 P1 / 6 P2 / 16 P3**). Options : **(a)** ouvrir de nouvelles tâches `A_FAIRE`, **(b)** affectation explicite d'un périmètre, **(c)** clôturer la session. **Recommandation** : **(b)** ou **(a)**. **Impact** : sans arbitrage, session limitée aux audits lecture seule.

**Q3 — 2026-12-30** : Contexte : **2 P1 détectés sur `brevo-quota`** — (1) quota inopérant : `src/lib/notification-feedback.ts:61-66` envoie en direct sans `reserverEnvoiBrevo` ; (2) `BREVO_QUOTA_SECRET_CLIENT` absente de `env.ts`/`.env.example`/`compose` → signature fail-open + 0 émetteur `x-signature-client`. Options : **(a)** tâche P1 prioritaire en `A_FAIRE`, **(b)** correction directe thread dédié, **(c)** remonter au périmètre GO métier. **Recommandation** : **(a)**. **Impact** : contournement du quota payant Brevo + authentification client non vérifiée. Note de recoupement : recoupé par périmètre libre 10 (P1 confirmé, 0 occurrence de `reserverEnvoiBrevo` ; notif plateforme vs UUID d'abonnement → correction à concevoir, GO requis). Chemin corrigé : `src/lib/notification-feedback.ts:61-66`.

**Q4 — 2026-12-30** : Contexte : ce rapport a été **écrasé 2 fois par des processus tiers** (887 → 241 l. puis 522 → 241 l., restaurations manuelles effectuées, sections 3-12 reconstruites une fois) ; de plus **4 cibles d'audit sont lockées**, dont **1 lock orphelin présumé** (`docs/lock-audit-4035-stripe-lib.md`, owner session `coord-20261230-130003-4035`, ~4 h sans livraison) ; **6 cibles de tâches `A_FAIRE`/`EN_COURS`** sont concernées par des locks concurrents. Options : **(a)** réserver le rapport à un seul writer à la fois (lock fichier), **(b)** libérer les locks orphelins > 4 h (cf. T-026), **(c)** clore la session. **Recommandation** : **(a) + (b)**. **Impact** : perte de données de rapport récurrente + périmètre d'audit réduit.

---

## Audit P1 — périmètre libre 1

**Périmètre retenu** : `src/lib/api-publique-scopes.ts` (20 lignes) — **non couvert par aucun lock actif** (locks actifs : `drizzle/0022_*`, `scripts/clean-locks.ts`, `docs/phase1-coord-registry.md`, `src/lib/modules-client.ts`, `src/lib/brevo-quota.ts`, `src/lib/erreurs.ts`, `src/lib/limiteur.ts`, `src/lib/jeton-api-publique.ts`, `src/lib/registre-cache.ts`, `src/lib/annuaire-quota.ts` ; le lock `docs/lock-audit-lib-api-publique-v1.md` est `libéré`). Contexte de lecture : `src/lib/autorisation.ts:304-351`, `src/lib/api-publique-v1.ts:66-82`, `src/lib/jeton-api-publique.ts`, `src/app/api/cles-api/route.ts:83-88`, `src/app/api/parametres-api/cles/route.ts:38-43`, les 10 routes `src/app/api/public/**`, `src/lib/api-publique-scopes.test.ts`. **Aucun fichier `.ts` modifié, aucun commit.**

**Bilan : 0 P1 / 1 P2 / 3 P3.** La liste est une **allowlist fermée** de 6 scopes, `deny-by-default` confirmé de bout en bout sur les 12 chemins publics.

### Constats numérotés

1. **[P2] Invariant « liste fermée » non exécuté à la vérification du jeton** (confirmé indépendamment, cf. T-020 #1 / T021-P2-2)
   - Preuve : `src/lib/api-publique-scopes.ts:4-6` — « _seules les tables ci-dessous sont exposées à l'extérieur_ » vs `src/lib/autorisation.ts:317` — `return scopes.includes(\`${table}:${droit}\`);`(aucun appel à`scopeValide`ni intersection avec`SCOPES_API_PUBLIQUE_DISPONIBLES`).
   - La liste n'est filtrée qu'à la **création** de clé (`cles-api/route.ts:83` `d.scopes.filter((scope) => !scopeValide(scope))` → 400 ; même code copié `parametres-api/cles/route.ts:38`). À l'usage, les scopes sortent du jeton signé sans re-contrôle.
   - Impact : un scope hors liste signé par le registre serait honoré. **Non exploitable aujourd'hui** (aucune route publique hors des 6 paires listées → 403/404, échec fermé) → P2. Recommandation : `jeton.scopes.filter(scopeValide)` dans `verifierDroitApiPublique`/`verifierDroitApiV1` (1 ligne, périmètre `src/lib/autorisation.ts` + `api-publique-v1.ts` + tests, **sous GO**).

2. **[P3] Exception « quel que soit son scope » : 2 routes publiques d'écriture hors de la liste fermée**
   - Preuve : `src/app/api/public/demandes-amelioration/route.ts:17-18` — « _accessible aussi à toute clé API publique valide, quel que soit son scope_ » (POST insère en base, ligne 62-71, **sans** `verifierDroitApiPublique`) et `src/app/api/public/v1/demandes-amelioration/route.ts:9-10` — « _ouvert a toute cle API valide quel que soit son scope_ ».
   - Incohérence avec l'en-tête `api-publique-scopes.ts:5-6` (« _les autres … restent internes tant qu'elles ne sont pas explicitement ajoutées ici_ ») : `demandesAmelioration` est exposée à l'extérieur sans y figurer. Délibéré et documenté (D5) mais **c'est le seul endroit où l'allowlist est contournée**. Impact : spam/notifications, pas d'accès aux données. Recommandation : scope `demandesAmelioration:ecriture` ou rate-limit (déjà signalé T021-P3-5, arbitrage GO).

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
   - Contrat non tenu : `src/lib/validation.ts:4-6` — « _Format AAAA-MM-JJ … utilisé par **tous** les champs date de l'application : un seul motif…_ », mais :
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
- **Aucun schéma trop permissif au sens de la consigne** : grep `z\.any\(|\.passthrough\(|\.strict\(` sur `src/**` → **0 occurrence**. `z.object` par défaut _strip_ : vérifié empiriquement (`z.object({a:z.string()}).safeParse({a:"x",b:1})` → `success: true, data: {a:"x"}`) → clés inconnues **supprimées**, pas propagées → pas de mass-assignment (`role`, `id`, `createdAt` envoyés en trop sont ignorés). `z.number()` rejette `NaN` **et** `Infinity` (vérifié) → montants non finis impossibles (`mouvementSchema.montant`, `budgetSchema.montantPrevu` sûrs).
- **Listes fermées** : `EVENEMENTS_WEBHOOK_DISPONIBLES` (`:22-25`, « liste fermee »), `CAPACITES_DISPONIBLES` pour `capacitesDemandees`/`capacitesApprouvees` (`:473-496`, D3), `utilisateurSchema.role` = `["administrateur","gestionnaire","mc","artiste","pilotage"]` (`:279`) — **sans `editeur`**, conforme AGENTS.md ; `webhookAbonnementSchema.evenements` = `z.enum(EVENEMENTS_WEBHOOK_DISPONIBLES)`.
- **Scopes API publique** : `cleApiCreationSchema.scopes: z.array(z.string()).min(1)` (`:423`) générique volontairement + commenté (`:417-419`) et **vérifié en route** : `cles-api/route.ts:83-89` filtre via `scopeValide` → 400 `Scope(s) inconnu(s)` (voir périmètre libre 1 : non rejoué à l'usage du jeton).
- **`champVersion`** (`:15-17`) imposé sur les PATCH à verrouillage optimiste (`evenements/[id]:36`, `billets/[id]:51`, `artistes/[id]:15`, `contacts/[id]:29`…), conforme au commentaire `ecriture-auditee.ts`.
- **Tests** : `src/lib/validation.test.ts` (12 cas : date mal formée rejetée, slug, panier vide, prix négatif, UUID, exécution module) — pattern attendu par AGENTS.md (logique pure testée, aucun accès DB).
- **Style AGENTS.md** : commentaires et messages d'erreur en français, champs camelCase, aucun code/commentaire EN dans le fichier, schémas exportés (`export const`) réutilisés par les routes plutôt que recopiés (hors constat 5).

**Sans GO COORD1 : aucune modification appliquée** (constats 1-10 = recommandations uniquement).

## Audit P1 — périmètre libre 3

**Périmètre retenu** : `src/lib/api.ts` — **Bilan : 0 P1 / 2 P2 / 6 P3**.

Constats :

1. **[P2]** `id` non validé UUID dans `supprimerParId` → `22P02` hors try (`ecriture-auditee.ts:145`) → 500 non-JSON, **22 routes concernées**.
2. **[P2]** Audit incohérent : suppression journalise clé `MATRICE` (`api.ts:26`) vs création nom physique ; question supprimée journalisée `table="questionnaires"` (`questions/[qid]/route.ts:75`).

P3 : `switch` sans `default`, TOCTOU `select`→`delete` sans `rowCount` (204 + audit fantôme), `supprimerAvecAudit` sans `conditionAcces`, `estViolationUniciteEmail` = tout `23505`, `Record<string,unknown>` sans allowlist, 0 test contrat 204/404/409.

Conformes : contrat 204/404/409, 409 générique, `verifierDroit` avant existence, 22 clés `MATRICE`, 0 requête brute dans `api.ts`, audit même transaction, verrou optimiste.

## Audit P1 — périmètre libre 4

**Périmètre retenu** : `src/lib/autorisation.ts` — **Bilan : 0 P1 / 2 P2 / 5 P3**.

Constats :

1. **[P2]** Scopes non revalidés à l'émission (`cles-api/jeton:40`) ni à l'usage (`autorisation.ts:317`) → rétractation sans effet.
2. **[P2]** `GET /api/store/modules/mes-abonnements` sans aucune authentification (pas de `REGISTRE_SECRET`) → lecture anonyme abonnements.

P3 : 403 au lieu de 401 (`demandes-amelioration`), cast `session.role as Role` non validé, payload jeton non validé → `TypeError` 500, entrée `MATRICE` morte `abonnementsModules`, accès `MATRICE` sans `Object.hasOwn`.

Conformes : `MATRICE` deny-by-default (l.277-279, testé), 41 littéraux de table couverts + 4 chemins dynamiques, 401/403, scopes fermés de bout en bout, `clientId===CLIENT_ID` fail-closed + révocation `jti`.

## Audit P1 — périmètre libre 5

**Périmètre retenu** : `src/lib/csv.ts` — **Bilan : 0 P1 / 1 P2 / 6 P3**.

Constat :

1. **[P2]** Import contacts : `validerLignesCsv` garde la casse (`csv.ts:142-144`) mais `import/route.ts:68` lit `ligne.accepteemails` minuscules alors que l'entête réelle est `accepteEmails` (`export/route.ts:8`) → `accepteEmails` **toujours `false`** à l'import, round-trip inclus, perte silencieuse de consentement RGPD (vérifié `node` : `undefined` → `includes("")===false`).

P3 : séparateur `,` seul (pas `;` Excel FR), numérotation lignes d'erreur faussée (filtre vides `csv.ts:56` vs `index+2` `:140`), entêtes dupliqués écrasés, guillemet non fermé toléré, pas de BOM export, aucune borne dans la lib.

Conformes : injection formules neutralisée et testée (`=+-@\t\r` + apostrophe, 4 tests), guillemets RFC 4180, dry-run, 2 appelants bornés (5 Mo / 1000 lignes / droits), 0 `eval`, 14 tests. Note : `csv.ts` + `csv.test.ts` modifiés dans l'arbre avant passage (hors session).

## Audit P1 — périmètre libre 6

**Périmètre retenu** : `src/lib/texte-riche.ts` — **Bilan : 0 P1 / 1 P2 / 6 P3**.

Constat :

1. **[P2]** `urlPhotoValide` ne vérifie que `analysee.protocol` (`texte-riche.ts:51-52`) → URLs XSS latentes acceptées (`https://x.fr/<script>…jpg` = `true`, vérifié `node`) ; **non exploitable** (rendu JSX, 0 `innerHTML` brut) mais stocké latent.

P3 : contenu sans `.max()` (`validation.ts:261,269`), pas de re-validation photos au rendu (TOCTOU), double échappement `&amp;`→`&amp;amp;`, `\r` CRLF conservé, listes mixtes → tirets littérales + `<li></li>` vide, extensions `/uploads/` casse-sensibles.

Conformes : échappement 5 caractères avant markdown (uniquement `<strong>/<em>/<p>/<br />/<ul>/<li>` possibles), 5/5 `dangerouslySetInnerHTML` couverts, `javascript:`/`data:`/`%2e%2e`/protocole relatif rejetés (34 cas), pas de ReDoS (400k car → 9 ms), aucun lien markdown exécutable.

## Audit P1 — périmètre libre 7

**Périmètre retenu** : `src/lib/auth.ts` — **Bilan : 0 P1 / 2 P2 / 5 P3**.

Constats :

1. **[P2]** Aucune révocation : `actif`/`role` jamais re-vérifiés en base (`auth.ts:46-68`, `autorisation.ts:281-284`, `proxy.ts:81-82`) → compte désactivé/rétrogradé garde ses droits jusqu'à 12 h (contrairement clés API `revoqueeLe`).
2. **[P2]** `scryptSync` sans options (`auth.ts:15,21`) → `N=16384`, **8× sous seuil OWASP 2^17**, ~33 ms bloquant thread par login.

P3 : `JSON.parse` sans try/catch après signature, base64url permissif (`SGVsbG8!!! ≡ SGVsbG8`), `verifierMotDePasse` throw sur hash malformé au lieu de `false`, `secret()` duplique `env.ts` (500 dev au lieu 401), 12 h ferme sans expiration glissante, cookie sans `__Host-`, `secure` conditionné `NODE_ENV`.

Conformes : HMAC-SHA256 avant décodage, `timingSafeEqual` après contrôle longueur, `expiresAt` dans HMAC + `maxAge` 12 h, anti-fixation (jeton serveur écrasé login), `httpOnly`+`sameSite=lax`, 401 unique + hash factice égalisateur, `SESSION_SECRET` ≥16 car validée, tests colocalisés.

## Audit P1 — périmètre libre 8

**Périmètre retenu** : `src/lib/vitrine-portfolio.ts` (+ contexte `registre-cache.ts`) — **Bilan : 0 P1 / 3 P2 / 7 P3**.

Constats :

1. **[P2]** Aucun backoff/cache d'état « aucune valeur » : `registre-cache.ts:136-139` exige `dernierResultat !== undefined` mais `:190-192` ne mémorise pas le repli → jusqu'à 3 s/requête pendant panne, pas de déduplication en vol.
2. **[P2]** Tout `!ok` (5xx/429 compris) = refus explicite (`:98-100` → `:163-168`) → efface valeur `true` (`dernierSucces = 0`) et coupe l'option ≥ TTL 5 min, statut `refus` (`:42`) jamais lu.
3. **[P2]** Appel sans secret (`:90-93`) vers `/api/licence/verifier` dans `CHEMINS_PUBLICS` (`proxy.ts:16`), sans vérif route → statut/palier/dateFin/options pour tout `clientId` UUID, 2 SQL/appel, 0 rate-limit.

P3 : extracteur `options?.includes` (`undefined` ≡ panne réseau), 6 motifs indisponibilité muets, repli env ignoré dès réponse reçue, `repliEnvVar` non typé, TLS + `clientId` en query string, tests sans grâce/backoff, 0 `page.tsx` sur ~110 vérifie un droit (`/parametres-vitrine`).

Conformes D13 : `portfolioActif()` ne rejette jamais (try/catch + zod), repli env chaîné complet, 404/403 fail-closed, TTL 5/30 min, grâce 5 min puis fail-closed, aucun `clientId`/URL/corps en log.

## Audit P1 — périmètre libre 9

**Périmètre retenu** : `src/lib/brevo-quota.ts` — **Bilan : 2 P1 / 2 P2 / 9 P3**.

Constats :

1. **[P1]** Quota inopérant — 0 appelant de la route, `notification-feedback.ts:61-66` envoie en direct sans `reserverEnvoiBrevo`.
2. **[P1]** Liaison clientId↔appelant fail-open permanente — `BREVO_QUOTA_SECRET_CLIENT` absente de `env.ts`/`.env.example`/compose + 0 émetteur de `x-signature-client`.
3. **[P2]** `abonnements` sans `unique(client_id)` + `.limit(1)` sans `ORDER BY` → palier tiré au sort.
4. **[P2]** Rate-limit clé sur `x-forwarded-for[0]` spoofable, compté avant auth → DoS non authentifié.

P3 : 500 vs 503, config testée avant auth, raison/messages fuyants, `non_configure` en 429, jour UTC, réservation jamais libérée/purgée, lecture DB non validée → `NaN` fail-open, `=== null` vs `== null` + route sans try/catch, `enregistrerEchec` absent sur 400 zod.

Conformes : secrets jamais loggués (0 `console.*`), lib sans env, aucun appel distant, anti-oracle UUID, `FOR UPDATE` atomique, plafond NULL = refus, SQL paramétré.

## Audit P1 — périmètre libre 10

**Périmètre retenu** : `src/lib/notification-feedback.ts` — **Bilan : 1 P1 confirmé / 2 P2 / 3 P3**.

Constats :

1. **[P1 confirmé]** `notification-feedback.ts:61-66` — `fetch(BREVO_API_URL, api-key process.env.BREVO_CLE_API_TRANSACTIONNEL!)` sans 0 occurrence de `reserverEnvoiBrevo|reserver-envoi` → `brevo_usage_*` jamais incréments ; nuance : `reserverEnvoiBrevo(clientId)` exige UUID d'abonnement alors que notif plateforme → **correction à concevoir (GO)**.

P2 :

1. **[P2]** Résultat `fetch` jamais lu (pas de `reponse.ok`) → 401/429/5xx Brevo ignorés, seul réseau catché (`:75-80`) ; croisé `env.ts:95` clé en texte pas secret → placeholder accepté, 401 permanent sans trace.
2. **[P2]** Aucun rate-limit sur les 2 POST déclencheurs (`estLimite` dans 3 routes seulement) × envoi non comptabilisé → épuisement compte mutualisé 300/j.

P3 : pas d'`AbortSignal.timeout` (201 retardable ~300 s), `BREVO_*`/`FEEDBACK_*` absentes de tous les `compose` + `provisionner-client.sh` → notif inactive conteneur client (dégradation propre D13), `notifierNouveauFeedback` non testée.

Conformes : secrets jamais loggués (1 seul `console.error` objet erreur), dégradation env absente (`:53 return` + catch sans rethrow), email texte brut champs bornés zod.

## Audit P1 — périmètre libre 11

**Périmètre retenu** : `src/lib/webhooks.ts` — **Bilan : 0 P1 / 1 P2 / 3 P3**.

Constat :

1. **[P2] SSRF** — `validation.ts:28` valide parseabilité seule (`http`/localhost/metadata acceptés), `webhooks.ts:134` fetch URL admin sans contrôle schéma/hôte ni `redirect:"manual"` ; atténuant : MATRICE administrateur seul (`autorisation.ts:214-216`).

P3 : `POST /api/webhooks/dispatch` sans `verifierDroit` (dérogation écrite non listée), commentaires sans accent, contrat jamais d'exception de `declencherWebhook` non testé.

Conformes : secrets jamais loggués (1 `console.error` `erreur.message`, `sansSecret` testé), signatures sortant HMAC + entrant `timingSafeEqual` + Stripe `constructEvent`, dégradation env absente (530 fail-closed, cron DB autonome, `.env.example:52-56`), MATRICE/`validerCorps`/pas de `client_id`/tests purs.

## Audit P1 — périmètre libre 12

**Périmètre retenu** : `src/lib/ecriture-auditee.ts` — **Bilan : 0 P1 / 1 P2 / 3 P3**.

Constat :

1. **[P2]** Aucune validation UUID en amont de l'id de segment — 15 PATCH passent `params.id` brut (`lieux/[id]:12,20`, `ecriture-auditee.ts:74,83` sans try/catch) → `22P02` → 500 non-JSON au lieu de `{ error }` 400/404 (seuls 2 chemins du projet valident un id de segment, aucun n'appelle le helper).

P3 : 409 « modifiée entre-temps » avec `actuel:null` si ligne supprimée entre lectures (`:100-105`) au lieu 404 ; capture `23503` dans transaction sans SAVEPOINT (`:149-156`) correct mais fragile ; TOCTOU `select`→`delete` sans `.returning()` dans `supprimerAvecAudit` (`:145-150`) → audit « suppression » fantôme.

Conformes : atomicité audit+écriture dans 3 helpers, verrou optimiste `version` dans `WHERE`, `conditionAcces` aux 3 étapes + 3 tables `responsableId` (contacts/artistes/evenements), messages 409/404 génériques (écriture ⊇ lecture sur 15 tables), conventions AGENTS (français, aucun `client_id`, aucun `process.env`, test colocalisé).

## Audit P1 — périmètre libre 13

**Cible retenue** : `src/app/api/public/docs/route.ts` (557 lignes — route `GET` du document OpenAPI 3.1 généré par `z.toJSONSchema`). Ordre de bascule de la consigne respecté : `src/lib/api-publique-scopes.ts` déjà couvert en section 1 → cible principale `src/app/api/public/docs/route.ts`.

**Vérification de lock (re-scan `docs/lock-*.md`, effectué avant rédaction)** : glob → **91 fichiers** (23 à statut `locké`, 55 `libéré`) ; motif `api/public/docs|public/docs` sur les 91 locks → **0 occurrence** ; `lock-audit-c411-api-docs.md` existe mais sa **cible est `src/app/api/docs/route.ts`** (la page HTML, `:1-4`) et son statut est **`libéré`** (`:6` — « audit P1 livré (0 P1 / 2 P2 / 3 P3 / 5 Info) ») → **la cible n'est verrouillée nulle part en périmètre principal** → cible libre, **bascules non déclenchées** : `src/lib/rbac-middleware.ts` (présent uniquement en « contexte lecture seule » des locks `hdz4-*` et `e9ad` — pas de périmètre principal ; vérif non faite), `src/lib/limiteur.ts` (lock `lock-t024-limiteur-multi-instance.md` bien actif → de toute façon **sauté**), `src/lib/entites.ts` (inutile).

**Contexte de lecture** : `src/lib/page-docs-api.ts` + `src/app/api/docs/route.ts` (rendu HTML Scalar), `src/lib/page-docs-api.test.ts`, `src/proxy.ts:8-63` (`CHEMINS_PUBLICS`), `src/lib/limiteur-api-publique.ts` (intégral : `verifierDebit`, `clientIdDeRequete`, `lireCorpsJson`), `src/lib/validation.ts:35-133,431-435` (les 5 schémas exposés), `src/app/api/public/v1/evenements/route.ts:1-123`, les 10 autres routes `/api/public/*` (débits), `src/db/schema-metier.ts:85`, `src/app/api/auth/login/route.ts:79`, `next.config.ts`, `src/lib/api-publique-scopes.ts:7`, `git log`/`git status` en lecture. Scans grep (`secret|SECRET|motDePasse|apiKey`, `Content-Security-Policy`, `httpOnly`, `Access-Control-Allow-Origin`, `verifierDebit`, `responsableId`). **Aucun `.ts` modifié, aucun commit, aucune commande `npm`/`npx`, aucune question posée** (audit lecture seule).

**Observations de concurrence (constatées, non corrigées)** : (a) Observation de concurrence obsolète : les sections 3 à 12 ont été restaurées ultérieurement (état courant : sections 1 à 13 complètes) ; (b) `src/app/api/public/docs/route.ts` a bougé deux fois (débit explicite `{ maxRequetes: 360 }` ajouté en `:48-51`, puis reformatage/lignes déplacées — état final conforme à HEAD, `git status` vide sur le fichier). Toutes les citations ci-dessous ont été **re-vérifiées sur l'état final**.

**Bilan : 0 P1 / 1 P2 / 6 P3 (7 constats)** + 2 recoupements. L'absence d'auth sur `/docs` est **délibérée et documentée** (API publique), le débit est borné, **aucun secret n'apparaît dans les descriptions**, et le rendu HTML est échappé **et testé** → aucune XSS.

### Constats numérotés

1. **[P2] Le champ RLS interne `responsableId` est publié dans le schéma OpenAPI public `Evenement` et accepté en écriture sans aucun contrôle** — fuite du modèle d'autorisation interne
   - Preuve : `docs/route.ts:92` — `Evenement: z.toJSONSchema(evenementSchema)` expose tel quel `validation.ts:39-41` (« Sécurité granulaire (RLS) : gestionnaire responsable de cet événement ») ; `v1/evenements/route.ts:116` — `responsableId: validation.donnees.responsableId ?? null` inséré **sans vérification d'existence ni d'appartenance** (seul garde-fou : la FK `schema-metier.ts:85` → UUID inconnu → `23503` → 500 non-JSON, cf. périmètre libre 12 #1) ; côté lecture, `v1/evenements/route.ts:26-33` — `champsAutorises` inclut `"responsableId"` → **les UUID des gestionnaires internes sont lisibles par toute clé valide**.
   - Impact : un tiers détenteur de clé apprend le nom exact du champ qui pilote `clauseResponsable` et peut assigner arbitrairement (ou faire planter) le responsable ; divulgation d'identifiants d'utilisateurs internes. Recommandation (sous GO) : schéma public dédié sans `responsableId` (et retrait de la liste de champs), ou champ en écriture restreinte + `select` d'existence avant insert.

2. **[P3] Inventaire des routes internes/admin dans les descriptions servies anonymement**
   - Preuve : `docs/route.ts:60` — « API par jeton (Bearer, voir `POST /api/cles-api/jeton`) » ; `:78` — « …`(registre central)`, valide 1h » ; `:85-87` — « avec le secret généré à la création de l'abonnement (`POST /api/webhooks/abonnements`, **réservé à l'administrateur**) ».
   - Impact : énumération anonyme d'endpoints de gestion (jeton, abonnements webhook admin) et du flux de secret — **sans valeur de secret** (vérifié : 0 clé/secret chiffré dans le fichier). Recommandation : description générale sans citer l'endpoint administrateur, ou renvoi vers une page de doc du registre.

3. **[P3] `/api/docs` exécute un script tiers non versionné, sans SRI et sans CSP**
   - Preuve : `page-docs-api.ts:25` — `<script src="https://cdn.jsdelivr.net/npm/@scalar/api-reference">` (**pas de pin de version ni d'`integrity`** → contenu mutable par le CDN) ; `next.config.ts` → **0 occurrence de `Content-Security-Policy`** ; `api/docs/route.ts:9-13` ne pose que `x-frame-options`/`nosniff`.
   - Impact : la page est publique, mais même origine que le cookie `session` (`login/route.ts:79` — `httpOnly: true`, donc non lisible) : un script de CDN compromis pourrait lancer des requêtes authentifiées si un administrateur connecté ouvre `/api/docs`. Recommandation : pin `@scalar/api-reference@x.y.z` + `integrity`, ou self-hébergement, + CSP `script-src 'self' https://cdn.jsdelivr.net`.

4. **[P3] Aucun `Cache-Control`/`ETag` sur le document OpenAPI régénéré intégralement à chaque appel**
   - Preuve : `docs/route.ts:556` — `return NextResponse.json(document);` sans en-tête ; document reconstruit à chaque requête, seul garde-fou : `verifierDebit(..., 360/min)` (`:48-51`).
   - Impact : hygiène seule (cache partagé possible, pas de revalidation) ; le débit est correctement borné et la clé du limiteur n'est jamais journalisée (`limiteur-api-publique.ts:14-16`). Recommandation : `cache-control: public, max-age=300` (document statique) ou `no-store`.

5. **[P3] Aucun test sur la route : rien ne garantit que le JSON publié reste exempt de champs internes**
   - Preuve : glob `src/app/api/public/docs/*.test.ts` → **0 fichier** ; le seul test « documentation » est `page-docs-api.test.ts` (2 cas : pointage vers l'URL + échappement `:12-16`), qui ne lit jamais le document généré.
   - Impact : une régression de type constat 1 (champ interne ajouté à un schéma exposé, description contenant une clé) passerait silencieusement. Recommandation : assertions sur `GET /api/public/docs` (pas de `responsableId`, pas de secret, `openapi: "3.1.0"`).

6. **[P3] Chaînes de descriptions sans accent — écart au style français d'AGENTS.md**
   - Preuve : `docs/route.ts:19` — « Nombre d'**elements** par page (1 **a** 100, **defaut** 50). » ; `:26-27` — « Curseur opaque **renvoye**… page **precedente**. » ; `:34-35` — « …separ**es** … toujours **renvoye** » ; `:66-68` — « paginee / selection / prefixe / a l'identique », alors que les commentaires du même fichier sont accentués (`:39-44`).
   - Impact : présentation (l'API publique est la vitrine produit). Recommandation : réaccentuer les chaînes servies.

7. **[P3] Dérogation à la convention « chaque route API commence par `verifierDroit` » non écrite dans la route**
   - Preuve : `docs/route.ts:45-52` — ni `verifierDroit` ni `verifierDroitApiPublique`, uniquement `verifierDebit` ; la publicité est bien réelle (`proxy.ts:62` — `/api/public` dans `CHEMINS_PUBLICS`) mais le commentaire de route (`:46-47`) ne dit pas pourquoi l'auth est absente, alors qu'AGENTS.md impose `verifierDroit` en première ligne de chaque route API.
   - Impact : lisibilité/auditabilité seule (comportement conforme à la règle « API publique : auth Bearer sans session » ; la doc doit rester lisible sans jeton). Recommandation : commenter explicitement « route publique volontaire (doc OpenAPI), débit borné, cf. proxy.ts CHEMINS_PUBLICS ».

### Points conformes (critères de la mission — vérifiés)

- **Fuite d'informations : aucun secret dans les descriptions ✓** — grep `secret|SECRET|motDePasse|apiKey` sur le fichier : seule occurrence sérialisée = `docs/route.ts:85-86` (« le secret généré à la création de l'abonnement »), **aucune valeur** ; l'exemple HMAC `crypto.createHmac("sha256", SECRET)` (`:503-509`) et la mention du fil interne « Poser les fondations critiques de l'ERP » (`:512`) vivent dans un **commentaire JS non sérialisé** dans la réponse. `SCOPES_API_PUBLIQUE_DISPONIBLES` (`api-publique-scopes.ts:7`) et `EVENEMENTS_WEBHOOK_DISPONIBLES` sont des constantes statiques → **aucune donnée client/DB dans le document** (identique pour tous les conteneurs) ; les 5 schémas exposés ne contiennent ni mot de passe ni clé — seuls champs « sensibles » = RGPD (`contactSchema` : email/siret/telephone), annoncés comme tels (`:241` « données personnelles, RGPD »).
- **Auth sur `/docs` : conforme et bornée ✓** — page (`proxy.ts:15`) et document (`proxy.ts:62`) **volontairement** sans session, protégés par `verifierDebit` en **première ligne** (`docs/route.ts:48-51`, clé `public:docs:lecture`, 360/min ; `limiteur-api-publique.ts:161-190`) : 429 + `retry-after`, clé IP **jamais journalisée** (`:14-16`), `Authorization` > 4096 → 431 (`:167-172`), mémoire bornée (`MAX_CLES_DEBIT`, purge) ; aucun `role`/session lus dans la route. Les **11** routes `/api/public/*` sont toutes débitées (grep → 27 occurrences, `verifierDebit` + variante `verifierDebitProbleme` problem+json).
- **Injection XSS : aucun vecteur ✓** — `/api/public/docs` sort en `application/json` (`NextResponse.json`, `:556`) + `X-Content-Type-Options: nosniff` global (`next.config.ts:13`, le motif n'exclut que `widget|billets/scan`) → pas d'exécution HTML possible, **aucun champ utilisateur réfléchi** (document 100 % statique) ; `/api/docs` échappement strict de l'URL dans l'attribut (`page-docs-api.ts:5-14` : `& " < >`, attribut délimité par guillemets doubles → l'apostrophe non échappée est sans objet) **avec test d'injection** (`page-docs-api.test.ts:13-15` — `"><script>alert(1)</script>` → échappé) ; `x-frame-options: DENY` posé à la fois par la route (`api/docs/route.ts:11`) et par le global (`next.config.ts:14`) → pas d'embarquement clickjacking.
- **Conventions AGENTS.md ✓** — commentaires **français** et structurants présents (le constat 6 ne porte que sur les chaînes servies) ; **aucune variable d'env lue** dans la route (0 `process.env`) → pas de throw sur optionnelle absente ; **aucun filtre `client_id`** (isolation par infrastructure respectée) ; génération `z.toJSONSchema` plutôt qu'une doc écrite à la main (commentaire `:39-44`, aligné sur « OpenAPI servi par `/api/public/docs`, généré depuis zod v4 » d'AGENTS.md) ; page `/api/docs` déclarée publique et commentée dans `proxy.ts:14-15` ; `webhooks` = champ natif OpenAPI 3.1 (pas d'extension maison).

### Recoupements (déjà documentés, non recomptés)

- **[P2]** 500 non-JSON sur UUID FK invalide (chemin `responsableId` → `schema-metier.ts:85`) — périmètre libre 12 #1 ; ici n'est ajoutée que l'exposition _documentée_ du champ dans le schéma public.
- **[P3]** surfaces/routes `/api/public/*` (débits, scopes, `champsAutorises`) — déjà auditées par les vagues T-048e/T-022 ; constatées ici uniquement comme **surface divulguée par le document**.

**Sans GO COORD1 : aucune modification appliquée** (constats 1-7 = recommandations uniquement ; aucun `.ts` touché, aucun commit, aucune commande `npm`, aucune question posée).

---

## Audit P1 — périmètre libre 14

**Cible retenue** : `src/lib/rbac-middleware.ts` (113 lignes — filet RBAC centralisé du middleware `src/proxy.ts`). Ordre de bascule de la consigne respecté.

**Vérification de lock (re-scan `docs/lock-*.md`, effectué avant rédaction)** : grep `rbac` sur tous les locks → **6 occurrences, 0 en périmètre principal à statut `locké`** : `lock-audit-hdz4-{sav-quota,releves-bancaires,mes-abonnements,dons,admin-modules}.md:6` (« contexte lecture seule … aucune écriture hors lock », tous `statut : libéré`) et `lock-audit-e9ad-echanges-id-route.md:9` (mentionnée dans la parenthèse « … et son contexte », `statut : libéré`) → **cible libre, bascules non déclenchées** (`src/lib/plafonds.ts` et `src/lib/entites.ts` non nécessaires).

**Contexte de lecture** : `src/proxy.ts` (intégral : `CHEMINS_PUBLICS`, session, appel du filet), `src/lib/autorisation.ts` (`MATRICE` l.12-275, `estAutorise` l.277-279, `verifierDroit` l.286-302), `src/lib/auth.ts` (`ROLES_SESSION`/`lirePayloadSession`/`verifierJetonSession` l.16-171), `src/lib/communaute-auth.ts` (cookie dédié), `src/lib/rbac-middleware.test.ts` (7 cas), les 2 routes exclues (`utilisateurs/mentionnables`, `documents/[id]/fichier`), `billets/[id]/entree`, `modules-actifs/[slug]/executer`, `evenements/[id]/diffusion`, `contacts/[id]/anonymiser`, `src/app/utilisateurs/{page,[id]/page,nouveau/page}.tsx`. Scans : grep `verifierDroit(` sur `src/app/api/**` (**173 appels**), glob `src/app/api/**/route.ts` (~140 fichiers), grep `rbac` dans `docs/lock-*.md`. **Aucun `.ts` modifié, aucun commit, aucune commande `npm`/`npx`, aucune question posée** (audit lecture seule).

**Bilan : 0 P1 / 2 P2 / 5 P3.** Le filet est strictement **additif** (jamais substitutif) : sur les 28 préfixes couverts, chaque route rejoue son propre `verifierDroit`/`estAutorise`, le rôle est validé fail-closed de bout en bout, et aucune divergence « filet autorise / route refuse » (sens disponible) n'a été trouvée.

### Constats numérotés

1. **[P2] Couverture partielle du « filet » présentée comme quasi complète par le commentaire d'en-tête**
   - Preuve : `rbac-middleware.ts:12-16` — « _Elle ne couvre que les chemins adossés à une table de la matrice d'autorisation ; les chemins à logique d'accès propre (self-service `/api/moi/*`, API publique `/api/public/*`, webhooks signés, authentification tierce…) restent hors_ » vs réalité : **28 préfixes pour 43 tables `MATRICE`** (`autorisation.ts:12-275`) → **17 tables sans filet**, dont **10 avec des routes authentifiées ordinaires** : `dons` (`/api/dons`), `relevesBancaires` (`/api/releves-bancaires/*`), `parametresFinanciers` (`/api/parametres-financiers`), `diffusionPlateformes` (`/api/diffusion-plateformes`), `connecteursProspection`/`campagnesProspection`/`messagesProspection` (`/api/connecteurs-prospection`, `/api/prospection/*`), `parametresEntite`/`tauxTva`/`importsSoldeOuverture` (`/api/configuration-initiale/*`), `chatterMentions` (`/api/chatter/mentions`), plus `/api/admin/*`, `/api/recherche-entreprises`, `/api/diffusion`, `/api/modules-actifs` (frontière `correspond` : `/api/modules-actifs` ne matche pas `/api/modules`, l.73-75) — aucune n'est « self-service / publique / webhook signé / auth tierce ».
   - Impact **latent** : toutes ces routes appellent aujourd'hui leur propre contrôle (vérifié : 173 `verifierDroit(` + `estAutorise` sur `modules-actifs`/`mentionnables`) → **0 trou exploitable aujourd'hui**, mais une route future oublieuse sur ces préfixes serait sans filet, alors que la même erreur sur `/api/contacts` serait interceptée. Recommandation : compléter les préfixes table-wide restants ou corriger le commentaire pour dire exactement ce qui est couvert (26/43 tables).

2. **[P2] Périmètre du filet : `/api/` uniquement — et les pages Server Components sans garde de rôle exposent réellement des données, exemple avéré `/utilisateurs`**
   - Preuve : `proxy.ts:96` — `if (pathname.startsWith("/api/"))` (le filet ne voit jamais une page) ; `proxy.ts:84-91` ne vérifie pour les pages que **l'existence** d'une session, pas le rôle ; aucune garde partagée (`src/app/layout.tsx:44-55` : session lue pour la nav seulement). Exemple : `src/app/utilisateurs/page.tsx:8-19` — requête DB directe `select(nom, email, role, actif)` **sans aucune vérification de session ni de rôle**, alors que `MATRICE.utilisateurs` est « réservée à l'administrateur » (`autorisation.ts:117-121`) et que l'API le protège bien (`/api/utilisateurs` → RBAC + route) ; idem `utilisateurs/[id]/page.tsx:21-27` (détail) et `utilisateurs/nouveau` (formulaire, 0 session). Garde existante ailleurs : `erreurs/page.tsx:20`, `retours-utilisateurs/page.tsx:20`, `pilotage/page.tsx:76`, `parametres-financiers/page.tsx:19` — **l'inverse n'est pas la norme**.
   - Impact : toute rôle authentifié (**artiste, mc, pilotage**) ouvre `/utilisateurs` et lit la liste nom/e-mail/rôle/actif de tous les comptes du conteneur (fuite RGPD/annuaire interne ; les actions restent bloquées 403 par l'API). Recommandation (sous GO) : garde de rôle côté serveur systématique sur les pages à données (helper `verifierRolePage(session, …)` ou `redirect`), au minimum sur `/utilisateurs*`.

3. **[P3] Divergence verbe↔droit : le classement d'une opération dépend du verbe HTTP, pas de sa nature**
   - Preuve : `rbac-middleware.ts:77-90` (`POST → "ecriture"`) vs route : `contacts/[id]/anonymiser/route.ts:20` exige `contacts:"suppression"` (admin seul) alors que le filet classifie le même `POST` en `ecriture` (gestionnaire passe le filet). Sens constaté **unique** : le filet est _moins strict_ que la route (jamais l'inverse sur les 28 préfixes — vérifié GET/POST/PATCH/DELETE des routes couvertes) → pas de blocage abusif, mais si la route oubliait son contrôle, le filet ne jouerait pas son rôle de secours sur les opérations « destructives par nature » (anonymiser, et demain tout POST de ce type). Recommandation : table d'exceptions `path → droit exigé` pour les POST de niveau suppression.

4. **[P3] Effets de bord en GET : un rôle « lecture seule » déclenche une écriture, filet et route concordants mais l'invariant n'est pas garanti par le verbe**
   - Preuve : `evenements/[id]/diffusion/route.ts:14` (GET, contrôle `evenements:"lecture"`) + `:49-53` — `creerLignesDiffusionPourEvenement(id)` insère des lignes quand `lignes.length === 0` → **mc et pilotage** (`MATRICE.evenements` lecture seule, `autorisation.ts:22-27`) créent des lignes en base via un simple GET ; le filet valide `GET → lecture` (`rbac-middleware.ts:79-80`) et laisse passer. Impact : écriture bénigne et idempotente (« créées à la volée, une seule fois », commentaire `:46-48`), données dérivées non sensibles → P3, mais tout futur GET à effet de bord passera les deux couches pour un rôle lecture seule. Recommandation : documenter l'exception ou basculer la création en `POST`.

5. **[P3] Méthodes hors switch → fail-open documenté mais non borné**
   - Preuve : `rbac-middleware.ts:87-88` — `default: return null` → `HEAD`/`OPTIONS`/`TRACE` sautent le filet (test `rbac-middleware.test.ts:50` le donne pour `OPTIONS` comme comportement voulu). Sans impact aujourd'hui : `HEAD` exécute le handler GET de la route (le `verifierDroit` de la route tourne), `OPTIONS` ne touche aucune donnée. Recommandation : `case "HEAD": return "lecture";` (alignement) et refuser explicitement les méthodes inconnues (`TRACE`) plutôt que de les laisser passer.

6. **[P3] Troisième recopie de la liste des rôles, sans source unique**
   - Preuve : `rbac-middleware.ts:60-67` — `ROLES_CONNUS` recopie `Role` (`autorisation.ts:5-6`) et `ROLES_SESSION` (`auth.ts:16-25`) ; `estRole` (l.69-71) sert de garde fail-closed. Dérive possible : un rôle ajouté au type/MATRICE mais oublié ici → **403 systématique sur tous les chemins couverts** (fail-closed, donc sécurité intacte mais outage fonctionnelle silencieuse). Recommandation : exporter une constante unique `ROLES` partagée (type dérivé), un seul endroit à mettre à jour.

7. **[P3] Tests : 7 cas de base solides mais aucun cas limite de la mécanique de correspondance**
   - Preuve : `rbac-middleware.test.ts` (7 `it` : lecture/écriture/délégation DELETE, webhooks admin, 2 exclusions, hors-matrice + `OPTIONS` + `/api/public`, rôle inconnu). Manque : frontière de préfixe (`/api/modules-actifs` et `/api/artisteX` non matchés — la branche `correspond` égalité/slash `:73-75` n'est exercée qu'en positif), branche `reduce` du préfixe le plus long (`:101-103`) **inactuelle** (0 préfixe imbriqué dans la liste → code non exercé), `HEAD`, rôles `artiste`/`editeur` sur tables couvertes, et le fait qu'aucune route du périmètre ne soit testée contre le filet (test d'intégration hors pattern unitaire d'AGENTS.md — à noter seulement).

### Points conformes (critères de la mission — vérifiés)

- **Validation session/rôle ✓** — le filet n'est jamais le premier rempart : `proxy.ts:81-91` vérifie la session **avant** (`401 { error: "Non authentifié" }` pour `/api/`, redirection `/login` sinon), puis appelle `verifierRbacCentralise(request, session.role)` (`proxy.ts:96-99`). `session.role` est validé **fail-closed à la lecture du jeton** : signature HMAC-SHA256 + `timingSafeEqual` (`auth.ts:144-154`), segments stricts, payload structuré, `ROLES_SESSION_SET.has(champ.role)` → jeton invalide sinon (`auth.ts:100-128`), expiration + révocation (`auth.ts:159,169`). Le filet **re-valide** (`estRole`, `rbac-middleware.ts:69-71,108`) : rôle inconnu → **403**, y compris les rôles communauté `contributeur`/`moderateur` qui, vérifié, ne vivent que dans le cookie distinct `session_communaute` (`communaute-auth.ts:4,20`) — aucun croisement possible avec le cookie `session`.
- **Anti-escalade ✓** — le filet **ne fait que refuser** : `403 { error: "Non autorisé" }` ou `null` (commentaire `rbac-middleware.ts:6-8` : « _en plus (jamais à la place) du contrôle que chaque route applique déjà_ ») ; deny-by-default réel : `estAutorise` = `MATRICE[table]?.[role]?.includes(droit) ?? false` (`autorisation.ts:277-279`, table/rôle/droit inconnus → `false`), rôle inconnu → 403 (`:108`), aucune écriture de session, aucun grant. Sur les 28 préfixes couverts, **les 2 exclusions sont documentées et réellement protégées par la route** : `mentionnables` (session seule, `route.ts:13-16`, id+nom, hors matrice assumé) et `documents/[id]/fichier` (exclusion **nécessaire** : la route gère l'accès scopé artiste par ligne, `route.ts:24-28,51-56,75-90` — un filet table-wide l'aurait bloqué à tort) ; `/api/moi/*` et `/api/public/*` hors correspondance et couverts par leur propre contrôle (test `:49-51`). Vérification des divergences : aucun cas « filet autorise / route refuse » (sens blocage) sur les routes couvertes — les POST destructeurs listés au constat 3 vont dans l'autre sens.
- **Dégradation propre ✓** — fichier pur : **0 `process.env`**, 0 I/O, 0 base, 0 appel réseau → aucune erreur possible sur variable optionnelle absente (règle D13/AGENTS.md respectée) ; aucun throw : `regles.length === 0` gardé avant le `reduce` (`:98-103`), `MATRICE[table]?` en chaînage optionnel, regex statiques simples (pas de rétrogradation catastrophique) ; échec ou absence du filet = les routes restent protégées (redondance assumée) ; la session absente est traitée en amont (401/redirection) sans jamais atteindre le filet.
- **Conventions AGENTS.md ✓** — commentaires et messages **français** structurants (« Filet de sécurité RBAC… », « Chemin le plus spécifique… ») ; **aucun filtre `client_id`** (le filet ne lit que `pathname` et `method` — isolation par infrastructure préservée) ; deny-by-default aligné sur la `MATRICE` sans vérification de rôle ad hoc (le filet réutilise `estAutorise`, il n'invente aucune règle) ; test **colocalisé** `rbac-middleware.test.ts` (logique pure, aucun accès DB/env, pattern attendu) ; le fichier ne lit aucun secret et ne lève aucune exception sur configuration absente.
- **Cohérence route↔filet ✓ (échantillonnage exhaustif des 28 préfixes)** — chaque préfixe pointe vers la **même table** que les routes qu'il couvre (`/api/erreurs`→`erreursApplication`, `/api/export-fec`→`mouvements`, `/api/parametres-api/cles`→`clesApi`, `/api/{sav,support}/tickets`→`tickets`, `/api/webhooks/abonnements`→`webhooksAbonnements`…) ; la réponse d'erreur est JSON `{ error }` en 403, identique à `verifierDroit` (pas de variante `{ message }`) ; la sélection du préfixe le plus long (`:101-103`) est correcte même si inutile aujourd'hui.

**Sans GO COORD1 : aucune modification appliquée** (constats 1-7 = recommandations uniquement ; aucun `.ts` touché, aucun commit, aucune question posée).

## Audit P1 — périmètre libre 15

**Cible retenue** : `src/lib/erreurs.ts` (249 lignes — masquage/sérialisation des erreurs applicatives + insertion `erreurs_application`, alimentée par `src/instrumentation.ts` et `POST /api/erreurs`).

**Chaîne de bascule de la consigne (re-scan `docs/lock-*.md` effectué avant rédaction)** :

1. `src/lib/plafonds.ts` : **fichier inexistant** (glob → 0 résultat) ; grep `plafonds` sur tous les locks → occurrence unique `lock-t048e-api-publique-ratelimit.md:4` (périmètre = `limiteur-api-publique.ts`, mention générique « scopes/plafonds ») → **0 lock en périmètre principal**, mais rien à auditer.
2. `src/lib/entites.ts` : **inexistant** (glob → 0), aucun lock ne le cible.
3. Bascule consignée → `src/lib/limites.ts` : **inexistant** (glob → 0) → premier fichier existant = **`src/lib/erreurs.ts`**. Vérification T-033-bis demandée : `docs/lock-t033-erreurs.md` (périmètre « `src/lib/erreurs.ts` uniquement », T-033/T-033-bis) → **statut `libéré`** (l.8 : nettoyage lock orphelin sans heartbeat ; l.11 : clôture COORD1) ; `docs/lock-t037-erreurs.md` (T-037 = renumérotation de T-033-bis, cf. `coord-tasks.md:72`) → **statut `libéré`** (l.7, tâche FAIT prouvée) ; recoupement `lock-rapport-bus-horodatages-20261230.md:113,117` confirme les deux « libéré ». **0 lock `locké` actif sur la cible → audit mené sur `src/lib/erreurs.ts`, aucune bascule supplémentaire.**

**Contexte de lecture** : `src/lib/erreurs.ts` (intégral), `src/lib/erreurs.test.ts` (241 l., 19 `it`), `src/app/api/erreurs/route.ts`, `src/instrumentation.ts` (l.36-43), `src/lib/auth.ts` (`secret` l.34, `verifierJetonSession` l.164-171, révocation l.176-199), `src/db/schema-metier.ts:642-656`, `src/lib/autorisation.ts:150-161` + `277-302`, `src/lib/validation.ts:330-334`, `src/lib/rbac-middleware.ts:28`, `src/scripts/purger-donnees-temporaires.ts:29,172-180`, `drizzle/0013_ajoute_suivi_erreurs.sql` (seule migration de la table), `README.md:530-564` (Observabilité) + `:86-122,166-178` (quotas/paliers), `src/proxy.ts` (scan de débit : 0 occurrence). **Aucun `.ts` modifié, aucun commit, aucune commande `npm`/`npx`, aucune question posée** (audit lecture seule).

**Bilan : 0 P1 / 2 P2 / 5 P3.** Le cœur du dispositif est sain : fail-open documenté sur erreur de base, masquage secrets systématique, aucune condition de course, conventions AGENTS.md respectées ; les deux P2 portent sur un chemin d'échec du suivi (cookie malformé) et sur la voie de **lecture** des lignes héritées, que T-033/T-037 n'ont pas couverte.

### Constats numérotés

1. **[P2] `extraireJetonSession` peut lever (`URIError`) : le suivi d'erreurs viole son propre invariant « ne lève jamais » sur une entrée contrôlable par l'appelant**
   - Preuve : `erreurs.ts:159` — `decodeURIComponent(paire.slice(…))` lève `URIError: URI malformed` sur un cookie `session=%ZZ` ou `session=%` ; appel **sans aucun try/catch** à `erreurs.ts:218` (avant le `console.error` l.230 et l'insert l.182), alors que le commentaire `erreurs.ts:163-164` promet « _Ne lève jamais : le suivi d'erreurs ne doit pas, lui-même, faire planter autre chose_ ». Deuxième chemin de throw du même appelant : `auth.ts:34` si `SESSION_SECRET` absent (défaut de config, non attaquable).
   - Impact : cookie malformé + erreur serveur sur la même requête → **aucune ligne ni aucun journal maison** (la trace n'existe plus que dans Sentry, capturé en parallèle) ; absorbé aujourd'hui uniquement par le `Promise.allSettled` de `instrumentation.ts:39-42` — tout futur appelant hors `onRequestError` subirait un rejet. Contournement de collecte possible par un client malveillant. Test `erreurs.test.ts:48-50` ne couvre que l'encodage valide. Recommandation : décodage protégé (try/catch → jeton ignoré) + test de non-régression sur séquence `%` malformée.

2. **[P2] `GET /api/erreurs` restitue `message`/`pile` bruts : l'invariant T-033 n'est garanti qu'à l'écriture, pas à la lecture des lignes héritées**
   - Preuve : `route.ts:17-34` sélectionne et renvoie les colonnes telles quelles ; l'assainissement n'a lieu qu'à l'insertion (`erreurs.ts:187`), alors que `erreurs.ts:50-51` affirme que les détails internes « _ne doivent jamais atteindre un client — ni la ligne relue depuis GET /api/erreurs_ ». **Aucune migration n'a purgé ni ré-écrit les lignes existantes** : grep `erreurs_application` sur `drizzle/` → une seule migration, `0013_ajoute_suivi_erreurs.sql` (CREATE uniquement, 0 UPDATE/DELETE). Des lignes d'avant T-033 écrites en production (pile pleine, message brut SQL/chemins) restent donc restituées telles quelles.
   - Impact borné → P2 et non P1 : lecture réservée au seul rôle `editeur` (`MATRICE` `autorisation.ts:154-161` + filet `rbac-middleware.ts:28`, redondants). Recommandation : ré-appliquer `assainirMessageErreur` + nullage de `pile` à la lecture (défense en profondeur), ou migration additive de purge des colonnes héritées.

3. **[P3] Journal d'échec d'insert en clair : incohérence avec la règle « le masquage des secrets ne dépend pas de NODE_ENV »**
   - Preuve : `erreurs.ts:199-202` — `console.error(…, erreurInsertion)` brut dans le `catch` de l'insertion, alors que le même fichier impose `masquerSecrets(detail)` côté serveur (`erreurs.ts:232`) et pose le principe en `erreurs.ts:28`. Une erreur de connexion/insertion PostgreSQL (pouvant refléter l'hôte/utilisateur de `DATABASE_URL`) finit non filtrée dans les journaux — là où `enregistrerErreurServeur` filtre. Recommandation : `masquerSecrets(String(erreurInsertion ?? ""))`.

4. **[P3] Aucun plafond de débit sur `POST /api/erreurs` : la seule voie d'écriture ouverte à tous les rôles n'a pas de quota**
   - Preuve : `route.ts:41-60` — seule garde = `verifierDroit(…, "ecriture")` (tous les rôles authentifiés, `autorisation.ts:155-160`) ; le middleware global `src/proxy.ts` ne fait que session + filet RBAC (grep `limite|rate` → **0**) ; `src/lib/limiteur.ts` n'est branché que sur les webhooks universign ; volume borné seulement par la rétention `PURGE_LOGS_HEURES` (90 j par défaut, `purger-donnees-temporaires.ts:29,178-180`). Cohérence README : **aucun quota documenté** pour ce suivi (`README.md:532-534`) → pas de contradiction, mais lacune de quota réelle : un compte authentifié peut insérer un volume illimité (2 000 car. × N lignes), encombrer la table et la vue `/erreurs` (500 dernières seulement). Recommandation : réutiliser `src/lib/limiteur.ts` (le README `:494-495` prévoit déjà ce principe pour d'autres routes) ou plafond par utilisateur/horaire.

5. **[P3] Décision `NODE_ENV` prise à deux endroits — le « point unique de décision » promis est à deux vitesses**
   - Preuve : `erreurs.ts:81-84` promet un point unique pour que « _les deux voies (sérialisation et insertion en base) ne puissent jamais diverger_ », mais l'environnement est relevé deux fois : `erreurs.ts:142` (dans `serialiserErreur`) puis `erreurs.ts:181` (dans `enregistrerErreur`), et l'appelant POST fournit sa propre pile (`route.ts:55`) qui n'est tranchée qu'au second relevé. Aujourd'hui cohérent (env immuable pendant la requête, couvert par les tests) ; en revanche la pile stockée en dev/test n'est que **tronquée** (`erreurs.ts:189`, 10 000 car.) — ni `masquerSecrets` ni motifs internes appliqués à la pile elle-même. Recommandation : calculer `pileAutorisee` une fois et le passer aux deux voies ; assainir la pile comme le message.

6. **[P3] Corps JSON invalide → 500 au lieu de 400 (transverse, non spécifique à la cible)**
   - Preuve : `route.ts:45` — `validerCorps(erreurClientSchema, await request.json())` : `request.json()` lève sur un corps non-JSON **avant** `validerCorps` → handler non intercepté → 500 + ligne d'erreur parasite dans la table qu'elle collecte. Pattern identique dans **10+ routes** (grep `validerCorps\([^,]+, await request\.json\(\)\)` : `whatsapp-groupes`, `echeances`, `echanges`, `configuration-initiale`, `paiements`…) : c'est la convention AGENTS.md elle-même qui a ce défaut → correctif à porter sur un helper partagé si COORD1 le décide, hors périmètre de ce fichier.

7. **[P3] Tests : 19 cas solides sur le masquage de base, mais les motifs les plus lourds et les chemins d'échec ne sont jamais exercés**
   - Preuve : `erreurs.test.ts` couvre bien prod/dev/test, secrets, longueurs et les deux voies d'insertion (mock `@/db`, aucun Postgres — pattern AGENTS.md respecté), mais **0 test sur `MOTIFS_DETAILS_INTERNES`** (`erreurs.ts:53-79` : SQL, signaux de contrainte PostgreSQL, chemins absolus, variables d'environnement — les motifs les plus critiques de T-033), 0 test du `catch` d'insertion (`erreurs.ts:195-203`), cookie malformé absent (constat 1), et le mock `vi.mock("@/lib/auth")` (`erreurs.test.ts:27`) renvoie toujours `null` → la branche `utilisateurId: session?.userId` (`erreurs.ts:246`) n'est jamais exercée avec un utilisateur réel. Recommandation : cas unitaires ciblés sur ces motifs et chemins.

### Points conformes (critères de la mission — vérifiés)

- **Évaluation quotas/paliers (cohérence README) ✓** — ce fichier n'évalue aucun palier ni quota, et le README n'en documente aucun pour ce suivi : `README.md:532-534` décrit « _table `erreurs_application`, page `/erreurs`, réservée à l'équipe MIDAS_ », ce qui correspond exactement à la `MATRICE` (lecture `editeur` seule, `autorisation.ts:150-161`) et au filet (`rbac-middleware.ts:28`). Les quotas/paliers du README (Brevo `:86-122`, pages publiques `:166-178`, D18/D21/D22 `:75`) sont hors périmètre ici. Les bornes zod `validation.ts:331-333` (2000/10000/500) sont **strictement alignées** sur les constantes `erreurs.ts:7-9` → aucun tronquage silencieux divergent. La rétention 90 j (`purger-donnees-temporaires.ts`) limite la croissance, la seule réelle lacune de quota étant le constat 4.
- **Fail-open sur erreur DB ✓** — `erreurs.ts:195-203` : `catch` complet, journalisation puis retour, **jamais de throw** → `POST /api/erreurs` répond 204 même si l'insert échoue, `enregistrerErreurServeur` ne rejette pas (seul chemin possible = `secret()`/cookie, constat 1), et `instrumentation.ts:39-42` double la protection (`Promise.allSettled`, « _un échec de l'un des deux suivis ne doit jamais empêcher l'autre_ »). Sérialisation et masquage sont purs (0 I/O, 0 secret lu — seul `NODE_ENV`) → la règle de dégradation silencieuse D13/AGENTS.md est respectée : un suivi d'erreurs défaissant ne fait jamais échouer la requête servie.
- **Conditions de course ✓** — aucun TOCTOU : insertion unique sans lecture-précédente, aucun check-then-act, aucun état partagé entre appels, aucune transaction à arbitrer ; `genererIdCorrelation` (`erreurs.ts:93-97`, `Date.now()+Math.random()`) peut théoriquement collisionner mais **n'est jamais stocké ni exposé** (log seul, `:198,225`) → impact nul ; `environnementProduction()` (`:85-87`) est relu à chaque appel, l'env étant immuable pendant la requête (constat 5 = dette de conception, pas une course exploitables) ; la révocation in-memory multi-instance (`auth.ts:176-179`) est hors périmètre et déjà documentée comme limite connue.
- **Conventions AGENTS.md ✓** — `verifierDroit` en tête des 2 handlers (`route.ts:14,42`), sans aucune vérification de rôle ad hoc, doublé du filet central ; corps validé par zod via `validerCorps` → 400 `{ error }` ; `utilisateurId` **jamais lu du corps** : déduit de la session serveur (`route.ts:50-57`, `erreurs.ts:218-219`, confirmé en `schema-metier.ts:651-654`) ; commentaires, messages et noms **français** ; test colocalisé sans DB ni env réels (`vi.hoisted` + mock `@/db` + `vi.stubEnv`, `erreurs.test.ts:8-39`) ; **aucun filtre `client_id`** (isolation par infrastructure préservée) ; aucun secret lu par le fichier, aucune erreur levée sur variable optionnelle absente.
- **Secrets et exposition ✓** — `masquerSecrets` s'applique **indépendamment de `NODE_ENV`** (`erreurs.ts:28,114`), les motifs couvrent Bearer/clé-valeur/URL utilisateur-mot-de-passe/JWT (`:29-45`, testés `:120-152`), la pile n'est écrite en base qu'hors production (`:181`, test `:161-174`) et `serialiserErreur` ne retourne jamais la clé `pile` en production (`:142`, test `:71-81`) ; l'id de corrélation ne quitte jamais les journaux (`:89-92`). Sens des failles vérifié : toutes les découvertes (constats 1-2) vont vers une **perte** de collecte ou une exposition interne résiduelle, jamais vers un contournement d'autorisation.

**Recoupements (non recomptés)** : le filet RBAC sur `/api/erreurs` est déjà traité au périmètre libre 14 (`rbac-middleware.ts`) ; T-033/T-037 (masquage de la pile à l'écriture) sont couverts par `lock-t033-erreurs.md`/`lock-t037-erreurs.md` (statut libéré, tâches FAIT) — le constat 2 porte précisément sur la voie de **lecture**, non couverte par ces verrous.

**Sans GO COORD1 : aucune modification appliquée** (constats 1-7 = recommandations uniquement ; aucun `.ts` touché, aucun commit, aucune commande `npm`, aucune question posée ; seule cette section 15 a été ajoutée au rapport).

## Audit P1 — périmètre libre 16

**Cible retenue : AUCUNE — les 4 maillons de la chaîne de bascule sont `locké`.** Conformément à la consigne (« si locké, NE PAS LE CHOISIR », « premier non locké, scan `docs/lock-*.md` »), **aucun audit P1 n'est produit** : cette section est le rapport de vérification des locks (**140** fichiers `docs/lock-*.md` scannés) + arbitrage demandé à COORD1. **Bilan : 0 constat (0 P1 / 0 P2 / 0 P3, faute de cible éligible). Aucun fichier `.ts` modifié, aucun commit, aucune question posée.**

### Vérification de la chaîne de bascule — 4/4 lockées

| #   | Cible                                                                     | Lock                                        | Statut                                                | Preuve (citation courte)                                                                                                                                                                       |
| --- | ------------------------------------------------------------------------- | ------------------------------------------- | ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `src/lib/limiteur.ts`                                                     | `docs/lock-t024-limiteur-multi-instance.md` | **locké** (T-024, owner `k3m9`)                       | l.4 « Statut: locké » ; l.6 « Fichier cible unique » → consigne initiale respectée, cible **non choisie**                                                                                      |
| 2   | `src/lib/limiteur-api-publique.ts` (lecture de « limites-api-publique… ») | `docs/lock-t048e-limiteur-api-publique.md`  | **locké** (T-048e EN_COURS, owner COORD1-vague3)      | l.5 « T-048e — EN_COURS », l.8 « statut: locké », l.10 « ce lock est le lock actif du périmètre » — son jumeau `lock-t048e-api-publique-ratelimit.md` est « libere » (l.8) / « annulé » (l.11) |
| 3   | `src/lib/stripe.ts`                                                       | `docs/lock-audit-4035-stripe-lib.md`        | **locké** (owner `coord-20261230-130003-4035`)        | l.9 « statut : locké », l.8 horodatage `2026-12-30T16:10:00Z` ; confirmé `lock-rapport-bus-horodatages-20261230.md:36` (« locké »)                                                             |
| 4   | `src/lib/universign.ts`                                                   | `docs/lock-t050-universign-timeout.md`      | **locké** (T-050, owner `coord-20261230-154130-2783`) | l.4 « Fichier cible: src/lib/universign.ts », l.6 « statut: locké », l.5 début `19:19:22.614Z` (corrigé par COORD1, l.7)                                                                       |

**Contrôles croisés** : grep `src/lib/stripe\.ts`, `src/lib/universign\.ts`, `limiteur-api-publique` sur les 140 locks → **aucun autre lock** (libéré ou actif) ne libère l'une des 4 cibles ; le lock `t043` cité par d'autres verrous pour `universign.ts` n'existe plus sur le disque (glob `docs/lock-t043*.md` → 0) mais `t050` suffit à verrouiller ; glob `src/lib/limite*.ts` → 4 fichiers seulement (pas de variante `limites-*` inexistante à exploiter, contrairement au périmètre libre 15).

### Perte d'audit nulle sur la chaîne

- `limiteur.ts` : déjà audité **2×** — T-022 « audit livré (1 P1 / 3 P2 / 3 P3 / 4 INFO) … FAIT » (`lock-t022-rate-limiting-api-publique.md:9`) et pré-audit T-024 « audit P1 livré (5 P1 / 3 P2 / 3 P3 / 7 INFO) ; implémentation en attente de GO COORD1 » (`lock-t024-limiteur-multi-instance.md:7`).
- `limiteur-api-publique.ts` : T-048e livré — « libere (T-048e FAIT, commit `5ba1d86`, QA vert) » (`lock-t048e-api-publique-ratelimit.md:8`).
- `stripe.ts` : **seul maillon sans preuve de livraison** — lock d'audit ouvert depuis 16:10Z (~4 h), aucun « audit livré » dans le lock ni dans le bus des horodatages.
- `universign.ts` : lock T-050 récent (19:19Z) sur une tâche d'**implémentation**, pas un audit en attente.

### Critères de la mission — non applicables faute de cible

Spoofing IP (`X-Forwarded-For`), fail-open/closed, fenêtre de comptage, conventions AGENTS.md : **non évalués** — aucun des 4 fichiers n'a été ouvert en audit (seuls les `docs/lock-*.md` et des greps de localisation ont été lus).

### Observation de concurrence (signalée, non corrigée)

Entre ma première lecture (**522 lignes, sections « périmètre libre 3 » à « 15 » présentes**) et l'heure d'écriture, ce rapport a été **transitoirement écrasé à 241 lignes** (sections 1-2 seules, `git status` propre = HEAD `2f7ed1e`, grep `périmètre libre 14|15` sur `docs/` → 0 occurrence) puis **restauré à 522 lignes / 15 sections** par un processus concurrent — pattern déjà documenté en « Observations de concurrence » de la section 13. Écriture faite dans l'état restauré ; **je ne restaure ni ne re-modifie aucune autre section** (consigne). Si le rapport re-flappe, cette section 16 est à ré-apposer depuis ce texte.

### Recommandation COORD1 (aucune action exécutée)

- **(a) Arbitrer `lock-audit-4035-stripe-lib.md`** : owner session `4035`, aucune livraison, ~4 h d'inactivité > critère 15 min de T-026 → candidat **lock orphelin** ; si libéré, `src/lib/stripe.ts` redevient le maillon suivant de la chaîne et je l'audite en lecture seule immédiatement.
- **(b) M'assigner une cible libre explicite** (saturation de la file déjà documentée en Q1/Q2 de ce rapport).
- Je ne modifie aucun lock, aucun `.ts`, aucun commit ; aucune question posée.

---

## Audit P1 — périmètre libre 17

**Cible retenue** : `src/lib/registre-cache.ts` (248 lignes — fabrique `creerVerificateurRegistre` : vérification palier/options auprès du registre central via `GET /api/licence/verifier`, cache mémoire TTL + repli D13, consommée par `vitrine-portfolio.ts` et `ged-activation.ts`).

**Vérification de lock (re-scan `docs/lock-*.md`, effectué avant rédaction)** : motif `registre-cache` sur tous les locks → **10 lignes dans 6 fichiers ; seuls 2 fichiers ont cette cible en périmètre principal, et les deux sont à statut `libéré` → cible éligible, aucune bascule déclenchée** :

| Lock                                        | Cible                                                                                | Statut     | Preuve (citation courte)                                                                                                                           |
| ------------------------------------------- | ------------------------------------------------------------------------------------ | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `docs/lock-t030-registre-cache.md`          | `src/lib/registre-cache.ts` (l.6 « Périmètre: … uniquement », l.7 « Fichier cible ») | **libéré** | l.9 « Statut: libéré (nettoyé automatiquement, lock orphelin — owner coord-t030-agent1 sans heartbeat actif < 15 min — 2026-12-30T15:06:42.389Z) » |
| `docs/lock-audit-registre-cache-postfix.md` | `src/lib/registre-cache.ts` (l.5 « Cible »)                                          | **libéré** | l.8 « Statut : libéré — libéré le 2026-12-30 15:37 — audit P1 livré »                                                                              |

Les **4 autres lignes** (4 fichiers) sont **contextuelles/bibliographiques** : `lock-t022-rate-limiting-api-publique.md:10` (« T-030 … exclue »), `lock-audit-licence-verifier-postfix.md:14` (« aucun en-tête envoyé »), `lock-rapport-bus-horodatages-20261230.md:95,110` (tableau de bus, l.110 confirme « libéré »). **0 lock `locké`** ne cible ce fichier → chaîne de bascule (`vitrine-portfolio.ts` → `csv.ts` → `brevo-quota.ts` → `limiteur.ts`) **non déclenchée**.

**Contexte de lecture** : `src/lib/registre-cache.ts` (intégral), `src/lib/registre-cache.test.ts` (18 cas), `src/lib/vitrine-portfolio.ts:1-11`, `src/lib/ged-activation.ts` (intégral), `src/app/api/licence/verifier/route.ts` (intégral — contrat de réponse + commentaires T-028/T-048a), `src/db/schema.ts:20-25,128-149` (enum `palier`, `statut_abonnement`, `option_abonnement`), `src/lib/env.ts:67-73`, `.env.example:17,84,104-107`, `docker-compose.prod.yml:36-39`, `scripts/provisionner-client.sh:40-43`, `monitoring/alerting-rules.yml:293-305`, `docs/runbooks/secret-rotation.md:41,224`. Scans : grep `console\.` (2 occurrences), grep `creerVerificateurRegistre|registre-cache` sur `src/`, grep `MODULE_GED_ACTIF|portfolio_vitrine|midaserp_registre_appels` sur le dépôt, grep `registre-cache` sur `docs/lock-*.md`, relecture des audits antérieurs du même fichier (`a7f3-slot6`, `RIAT`, `jRke-2`, `do0t`, `m3r9`, `m7wq`, `rsi1`, `s52k`, `ff3b-licence-verifier`, `t048a`, périmètre libre 8 de ce rapport). **Aucun `.ts` modifié, aucun commit, aucune commande `npm`/`npx`, aucune question posée** (audit lecture seule).

**Note d'arbre de travail** : `src/lib/registre-cache.ts` est **modifié non commité** (`git diff --stat` : +54 / −10 vs HEAD) — le hunk « fenêtre de repli manuel bornée » T-030 (`DUREE_REPLI_MANUEL_MS` `:41`, `debutRepli` `:90-96`, `repliManuelSignale` `:96`) **n'est pas dans HEAD**. L'audit porte sur l'état de l'arbre (celui qui tourne), au même titre que la note du périmètre libre 5 sur `csv.ts`. `src/lib/registre-cache.test.ts` est, lui, identique à HEAD.

**Avertissement d'antériorité** : c'est l'un des fichiers les plus audités du dépôt (≥ 10 rapports listés ci-dessus, dont `docs/coord-a7f3-slot6-audit-registre-cache.md` sur le périmètre exact). L'audit à blanc ci-dessous **re-confirme ou infirme à date** ; n'est marqué **nouveau** que ce qui n'apparaît dans aucun des rapports listés.

**Bilan : 0 P1 / 0 nouveau P2 / 1 nouveau P3** + **2 P2 et 6 P3 déjà documentés** (reconfirmés, non recomptés). Aucune fuite d'information, aucune exception levée, aucune valeur non validée propagée.

### Critère 1 — Dégradation D13 : **conforme sur les exceptions, défaillante sur la classification**

- **Aucune exception ne peut sortir** (vérifié chemin par chemin) : `fetch` dans `try` (`:119-126`), `reponse.json()` dans `try` (`:132-137`), `extraire()` dans `try` (`:147-152`), `new URL()` dans `try` (`:63-69`), `safeParse` (`:142-145`), `console.warn` inoffensif → `verifier()` **ne rejette jamais** (INFO-2 de `a7f3-slot6` reconfirmé) ; aucune variable obligatoire (`REGISTRE_URL`/`CLIENT_ID` absentes → `non_configure` → repli, `:101-103`) ; aucun secret requis pour fonctionner.
- **[P2 reconfirmé] Tout non-2xx est un refus → coupure immédiate, grâce et repli manuel contournés** : `:128-130` `if (!reponse.ok) return { type: "refus", statut: reponse.status };` → 503/502/429/401 classés `refus` → `:194-199` efface la valeur `true` (`dernierResultat = false`, `dernierSucces = 0`) et coupe l'option **sans délai**, en sautant la grâce (`:206-214`) **et** le repli manuel (`:221` devient inatteignable, `dernierResultat` n'est plus `undefined`). Or deux commentaires promettent l'inverse : `registre-cache.ts:110-113` « _sinon le registre répond 401/503 (fail-closed) et **le repli D13 existant prend le relais**_ » et `src/app/api/licence/verifier/route.ts:154-157` « _Un 503 JSON signale une indisponibilité transitoire (à distinguer d'un refus 4xx) : le consommateur (registre-cache) **bascule alors sur son repli borné** plutôt que de couper la licence pour une panne de base_ ». Recoupé intégralement (`a7f3-slot6` P2-1, périmètre libre 8 #2, `do0t`, `m7wq`) → **non recompté**. **Angle ajouté ici** : la rotation trimestrielle de `CLES_API_CLE_INTERNE` (`docs/runbooks/secret-rotation.md:41,224` — « registre **et** chaque client, même valeur », 90 j) provoque, tant que le décalage registre/conteneurs n'est pas résolu, un **401 → refus → coupure générale silencieuse** de portfolio + GED sur tous les conteneurs.

### Critère 2 — TTL / backoff : **TTL et bornes conformes, backoff à moitié mort**

- **TTL conforme** : `bornerDureeCache` (`:73-78`) — absent, nul, non fini ou négatif → 5 min ; > 30 min → plafond `DUREE_CACHE_MS_MAX` (`:28-29`) ; servi depuis le cache sans re-fetch (`:170-181`) ; testé (`registre-cache.test.ts:162-203`, dont `NaN`/`0`/négatif via `it.each`).
- **Bornes T-030 toujours en place** : grâce 5 min sur une valeur `true` (`:33`, `:176-180`, `:206-219`) + repli manuel 30 min jamais réarmé (`:41`, `:163-166`, `:221-244`, avertissement unique `:236-240`) → le P1 « `repliEnvVar=true` réactive le droit sans jamais avoir joint le registre » est **clos côté code**, mais **seulement partiellement testé** : `registre-cache.test.ts:226-233` vérifie le repli actif _sans_ config registre, **l'expiration de la fenêtre et le non-réarmement ne sont exercés nulle part** (cf. R3).
- **[P2 reconfirmé] Aucun backoff dans l'état « jamais eu de valeur »** : la branche cache exige `dernierResultat !== undefined` (`:171`) → `dernierAppel` mis à jour à `:204` **n'est jamais lu** dans cet état → un `fetch` (≤ 3 s, `AbortSignal.timeout(3000)`, `:122`) **par appel utilisateur pendant toute la panne**, sans déduplication en vol. Recoupé (`a7f3-slot6` P2-2 + P3-2, périmètre libre 8 #1, `do0t`, `m7wq`) → **non recompté**.

### Critère 3 — Fuites d'information : **aucune (0 constat)**

- `grep console\.` sur la cible → **2 occurrences seulement** (`:210-213`, `:238-240`) : nom de variable d'env + raison/statut — **jamais** `clientId`, URL, corps de réponse ou en-tête `x-cle-interne`.
- L'erreur `fetch` est **avalerée** sans re-jeter ni journaliser (`:124-126`) → l'URL (qui porte `?clientId=`) ne peut pas fuiter dans les logs ni vers Sentry ; les corps d'erreur du registre (`{ error: … }`, 401, 503) ne sont ni propagés ni logués — la lib ne renvoie qu'un `boolean`.
- `https` imposé **y compris en variable d'env**, avant tout appel réseau (`:63-69`, `:106-108`, test `:40-55`) → `clientId` et `x-cle-interne` jamais transmis en clair ; `x-cle-interne` envoyée seulement si configurée (`:114-116`, tests `:237-264`), jamais loguée.
- Recoupements connus (non recomptés) : `clientId` en query string (périmètre libre 8 P3), `estUrlRegistreSecurisee` ne contrôle que le protocole, sans allowlist d'hôte (`m7wq`), URL concaténée sans normalisation (`m7wq`), `fetch` sans `redirect: "manual"` (`do0t`).

### Critère 4 — Validation des réponses du registre : **conforme sur les champs exploités**

- `schemaReponseRegistre` (`:49-53`) : `statut` chaîne optionnelle, `palier` chaîne|null, `options` tableau de chaînes → `safeParse` **avant toute exploitation** (`:142-145`) ; écart = `corps_invalide` → repli, **jamais** de valeur non validée propagée ; `looseObject` (`:46-48`) conserve les champs inconnus pour les extracteurs. Testé (3 cas : type inattendu, corps non-objet, `null` — `registre-cache.test.ts:86-118`).
- **Cohérence route ↔ schéma vérifiée** : `licence/verifier/route.ts:147-152` renvoie `{ statut, palier, dateFin, options }` ; `palier` est `notNull()` (`schema.ts:133`) et `statut` `notNull().default("essai")` (`schema.ts:135`) → **impossible** de recevoir `palier: null`/`statut: null` : la réserve `rsi1` (« `palier:null` en 200 → `champ_absent` → repli manuel peut ouvrir GED ») est donc **inatteignable à ce jour**. `dateFin` (nullable) est conservé par `looseObject` mais jamais lu par personne.
- **Littéraux consommateur ↔ base alignés** : `"portfolio_vitrine"` (`vitrine-portfolio.ts:9` = `schema.ts:148`) et `{"pro","custom"}` (`ged-activation.ts:11` ⊂ `palierEnum` `schema.ts:20-25`) → **0 risque de feature structurellement jamais activée**.
- Recoupements non recomptés : `statut`/`dateFin` lus puis ignorés (`do0t`), extracteur `options?.includes` (`undefined` ≡ panne réseau, périmètre libre 8 P3), casts `as { … }` sans type guard (`s52k` #2).

### Constats numérotés

1. **[P3 — NOUVEAU] Voie `refus` sans la moindre trace journalisée, et l'unique avertissement de diagnostic devenu inatteignable dans ce cas**
   - Preuve : `registre-cache.ts:194-199` — la branche `refus` ne fait que trois affectations + `return false` : **0 `console.*`**, alors que la voie adverse journalise (`:210-213` repli sur valeur cachée, `:238-240` expiration du repli manuel). Elle pose en outre `dernierResultat = false`, donc la condition `if (dernierResultat === undefined)` de `:221` devient fausse **à vie de l'instance** → `repliManuelSignale` (`:236`), seul signal prévu pour « ce process n'a jamais joint le registre », **ne peut plus jamais se déclencher** après un refus.
   - Impact : séquence « registre configuré mais 401 (rotation de clé, cf. critère 1) ou 503 (panne de base du registre) dès le démarrage » → portfolio + GED **éteintes toute la vie du process, sans une seule ligne de log ni aucun compteur** ; l'opérateur qui a posé `VITRINE_PORTFOLIO_ACTIVE`/`MODULE_GED_ACTIF` ne reçoit aucun signal (le warn `:236` est injouable après refus, le warn `:210` exige un cache `true`). L'alerte censée compenser (`monitoring/alerting-rules.yml:299` `increase(midaserp_registre_appels_echecs_total[1h]) > 20`) **n'a aucun émetteur** (recoupé `ff3b-licence-verifier.md:86`, `t048a` P2-3) → la voie est doublement muette.
   - D13 : le fichier fixe lui-même la norme « _observable sans spammer les logs_ » (`:94-96`) — la voie la plus fréquente de coupure (401/429/503) ne l'est pas.
   - Recoupement partiel assumé : le **classement** `!ok` → `refus` est déjà documenté (`a7f3-slot6` P2-1, périmètre libre 8 #2, `do0t`, `m7wq`) et n'est **pas recompté** ; le **silence** de cette voie est nouveau (`rsi1` listait les motifs muets de l'_autre_ voie : `non_configure`/`url_non_https`/`champ_absent`).
   - Recommandation (sous GO) : un `console.warn` échantillonné (motif + code `statut`, jamais `clientId`) sur la branche `refus`, et lever `repliManuelSignale` indépendamment de `dernierResultat`.

### Points conformes (critères de la mission — vérifiés)

- **D13 exceptions ✓** — 0 throw possible (chemins listés au critère 1) ; 0 variable obligatoire ; `verifier()` renvoie toujours un `boolean`, les consommateurs sans `try/catch` sont donc sûrs.
- **D13 secrets ✓** — 0 `console.error`/`console.log`, 2 `console.warn` inertes (nom d'env + raison), erreur `fetch` détruite, corps de réponse jamais journalisé, en-tête `x-cle-interne` conditionnel.
- **TTL ✓** — borné par défaut et plafond, testé (18 cas, `registre-cache.test.ts`), durée hors bornes (`NaN`/`0`/négatif) retombe sur la valeur par défaut.
- **Validation ✓** — `safeParse` avant exploitation, écart → repli, littéraux `portfolio_vitrine`/`pro`/`custom` alignés sur le schéma DB, 0 `client_id` applicatif (isolation par infrastructure respectée), commentaires et messages en français.
- **Conventions ✓** — seules 4 lectures d'env au total (`REGISTRE_URL`, `CLIENT_ID`, `CLES_API_CLE_INTERNE` `:115`, et `process.env[repliEnvVar]` `:228`), aucun secret codé en dur, 0 `client_id` applicatif, test colocalisé sans DB ni réseau réel (`vi.stubGlobal("fetch")`, `vi.stubEnv`), commentaires et messages en français.

### Recoupements (non recomptés) — état à date

| #   | Constat                                                                                                                                                                                                                     | Sévérité d'origine | Source                                                         | État au 2026-12-30                                                                                                                                                                                                                                     |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| R1  | `!ok` (5xx/429/401) → `refus` : coupure immédiate, sans grâce, commentaires contredisants                                                                                                                                   | P2                 | `a7f3-slot6` P2-1, périmètre libre 8 #2, `do0t`, `m7wq`        | **toujours présent**                                                                                                                                                                                                                                   |
| R2  | Pas de backoff ni de single-flight dans l'état `undefined` (1 fetch ≤ 3 s par appel pendant la panne)                                                                                                                       | P2                 | `a7f3-slot6` P2-2 + P3-2, périmètre libre 8 #1, `do0t`, `m7wq` | **toujours présent**                                                                                                                                                                                                                                   |
| R3  | Tests sans expiration de grâce, sans fenêtre `DUREE_REPLI_MANUEL_MS`, sans 503/429, sans raisons `champ_absent`/`extraction`, sans timeout réel                                                                             | P2 → P3            | `a7f3-slot6` P2-3 (« WIP sans aucun test ») → P3-1             | **partiellement corrigé** : `registre-cache.test.ts` existe (18 cas, à jour avec HEAD) ; les lacunes listées restent non couvertes                                                                                                                     |
| R4  | Bloc grâce `:206-214` structurellement injouable : TTL par défaut (5 min) = `DUREE_GRACE_MS` (5 min), et **aucun** des 2 consommateurs ne passe de TTL 3ᵉ argument (`vitrine-portfolio.ts:8-11`, `ged-activation.ts:13-16`) | P3                 | `rsi1`, `do0t` (« code de grace inatteignable »)               | **reconfirmé** : le warn `:210` et le repli « valeur cachée » ne s'exercent jamais en production                                                                                                                                                       |
| R5  | `MODULE_GED_ACTIF` hors de toute chaîne de configuration                                                                                                                                                                    | P3                 | RIAT, `jRke-2` P3-1, `m7wq` #26, `s52k` #1, `conflits.md:363`  | **toujours présent** : absente de `env.ts:73` (`schemaEnv` ne déclare que `VITRINE_PORTFOLIO_ACTIVE`), `.env.example`, `docker-compose.prod.yml` (seule `VITRINE_PORTFOLIO_ACTIVE:36` figure) et `provisionner-client.sh` (grep 0 hors `src/`+`docs/`) |
| R6  | `reponse.json()` sans limite de taille ni `Content-Type` ; corps non annulé sur `!ok`                                                                                                                                       | P3                 | `m7wq`                                                         | **toujours présent**                                                                                                                                                                                                                                   |
| R7  | URL concaténée sans normalisation (slash/query/fragment) + `https` seul sans allowlist d'hôte + `fetch` sans `redirect:"manual"`                                                                                            | P3                 | `m7wq`, `do0t`                                                 | **toujours présent**                                                                                                                                                                                                                                   |
| R8  | `statut`/`dateFin` collectés puis ignorés (révocation par statut sans effet)                                                                                                                                                | P3                 | `do0t`                                                         | **toujours présent** (sans effet aujourd'hui : la route renvoie `statut` non nul uniquement en 200, et la révocation passe par le 403)                                                                                                                 |
| R9  | Cache par closure sans `CLIENT_ID` dans la clé ; `estUrlRegistreSecurisee` dupliquée dans `modules-client.ts:86`                                                                                                            | INFO               | `a7f3-slot6` INFO-1/INFO-3                                     | **toujours présent**, non applicable (env figée au démarrage)                                                                                                                                                                                          |

### Synthèse par critère

| Critère                 | Verdict                                                                                                                              | Nouveaux constats |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ----------------- |
| Dégradation D13         | 0 exception levée ✓ ; classification 5xx/429/401 en `refus` ✗ (R1, P2 recoupé)                                                       | 0                 |
| TTL / backoff           | TTL, grâce et repli manuel bornés ✓ (tests partiels, cf. R3) ; backoff `undefined` ✗ (R2, P2 recoupé) ; grâce injouable en prod (R4) | 0                 |
| Fuites d'information    | **aucune** (0 P1/P2/P3)                                                                                                              | 0                 |
| Validation des réponses | `safeParse` avant exploitation ✓, route↔schéma et littéraux DB cohérents ✓                                                           | 1 P3 (constat 1)  |

**Recommandation COORD1 (aucune action exécutée)** : (a) traiter R1 + R2 dans **un seul task** sur `registre-cache.ts` (arbitrage « `5xx`/`429` → `indisponible` » déjà posé par `a7f3-slot6` §4-1) ; (b) **ne plus relancer d'audit P1 de routine sur ce fichier** — les 9 recoupements ci-dessus sont tous ouverts et suivis ; un ré-audit n'a d'intérêt qu'après correction de R1/R2.

**Sans GO COORD1 : aucune modification appliquée** (constat 1 = recommandation uniquement ; aucun `.ts` touché, aucun commit, aucune commande `npm`, aucune question posée).

---

## Audit P1 — périmètre libre 18

**Cible retenue** : `src/app/api/licence/verifier/route.ts` (163 lignes — `GET` de vérification de licence du registre central, appelé par chaque conteneur client via `registre-cache.ts`).

**Vérification de lock (re-scan `docs/lock-*.md`, effectué avant rédaction)** : motif `licence/verifier` sur les locks → **5 fichiers ; aucun à statut `locké` sur cette cible en périmètre principal → cible éligible, chaîne de bascule NON déclenchée** :

| Lock                                                   | Cible                                            | Statut     | Preuve (citation courte)                                                                    |
| ------------------------------------------------------ | ------------------------------------------------ | ---------- | ------------------------------------------------------------------------------------------- |
| `docs/lock-audit-licence-verifier-postfix.md`          | `route.ts` (l.5 « cible »)                       | **libéré** | l.7 « statut : **libéré** — libéré le 2026-12-30 16:29 — audit P1 livré »                   |
| `docs/lock-t048a-auth-verifier-k3m9.md`                | `route.ts` (l.3 tâche T-048a)                    | **libéré** | l.5 « statut : libéré (T-048a livrée, commits f6251ce + c0f1acb) »                          |
| `docs/lock-t048a-audit-r4k9.md`                        | `route.ts` (l.5 fichier cible)                   | **libéré** | l.7 « **libéré — audit livré** le 2026-12-30 (rapport `docs/coord-t048a-audit-report.md`) » |
| `docs/lock-audit-c411-sweep-fetch-timeout.md:21`       | mention « hors périmètre » d'un audit transverse | **libéré** | l.9 « libéré le 2026-12-30T22:30 — audit P1 livré »                                         |
| `docs/lock-rapport-bus-horodatages-20261230.md:91,109` | table de bus (pas un lock)                       | n/a        | l.109 « libéré »                                                                            |

Les maillons suivants de la consigne n'ont donc **pas** été ouverts : `src/app/api/public/docs/route.ts` (déjà audité, section 13), `src/lib/brevo-quota.ts` (section 9), `src/app/api/brevo/reserver-envoi/route.ts` (locks `lock-audit-brevo-reserver-envoi-postfix` et `lock-t048b-brevo-quota-cle-interne` de toute façon **libérés**), `src/lib/webhooks.ts` (section 11), `src/lib/registre-cache.ts` (section 17).

**Contexte de lecture** : `route.ts` (intégral), `src/lib/cle-interne.ts` (intégral), `src/lib/registre-cache.ts:98-139` (appelant ; état HEAD **et** arbre), `src/app/api/licence/verifier/route.test.ts` (202 l., 11 cas), `src/db/schema.ts:32-37,128-152` (enums + `abonnements`), `src/lib/validation.ts:752-764` (`validerCorps`), `src/lib/env.ts:38,66` (`secret = optionnel(…)`), `src/proxy.ts:8,16,57,73`, et les audits antérieurs du même fichier (`coord-audit-ff3b-licence-verifier.md`, `coord-t048a-audit-report.md`, `do0t`, `77u4` N3, `v8pj`, `jRke`, `m7wq`, sections 8/9/17 de ce rapport). Scans : grep `licence/verifier` sur `docs/lock-*.md` et `docs/coord-*report*.md`, `git status --porcelain` + `git log` (lecture seule). **Aucun `.ts` modifié, aucun commit, aucune commande `npm`/`npx`, aucune question posée** (audit lecture seule).

**État git (lecture)** : `route.ts` **propre et commitée** (`f6251ce fix(licence): auth x-cle-interne sur /api/licence/verifier + appelant registre-cache avec en-tête — T-048a`) ; `registre-cache.ts` est ` M` (hunk T-030 « repli manuel », cf. note d'arbre de la section 17) — l'en-tête `x-cle-interne` de l'appelant est **bien dans HEAD** (`HEAD:registre-cache.ts:93-94` `if (cleInterne) entetes["x-cle-interne"] = cleInterne;`).

**Bilan : 0 P1 / 1 nouveau P2 / 4 nouveaux P3** + **11 recoupements** (non recomptés) + **1 mise à jour d'état** (le P1-1 de `t048a` est résolu dans HEAD). L'auth demandée par la mission est **présente, en première instruction, temps-constant et testée sans mock** ; aucune donnée de licence/palier ne sort avant elle ; l'entrée est validée en uuid zod ; les conventions AGENTS.md sont tenues.

### Constats numérotés (nouveaux)

1. **[P2] Quota global non scopé + 429 classé `refus` par l'appelant → un seul détenteur de la clé (partagée) peut couper les options payantes de TOUS les autres conteneurs**
   - Preuve : `route.ts:59-60` — `FENETRE_QUOTA_MS = 60_000` / `LIMITE_VERIFICATIONS = 600` sur **un compteur unique par processus**, sans clé de partition (`clientId` ou IP : `consommerVerification()` `route.ts:64-73` ne lit que l'horloge) ; la garde passe à `route.ts:78-79`, donc **tout détenteur de `CLES_API_CLE_INTERNE`** — une valeur unique partagée registre + _tous_ les clients (`runbooks/secret-rotation.md:41,224` « même valeur ») — consomme le même seau. Côté appelant, `registre-cache.ts:128-130` `if (!reponse.ok) return { type: "refus", … }` classe le **429** en refus → `:194-199` efface la valeur `true` → **portfolio vitrine + GED coupés immédiatement** (pas de grâce — R1 de la section 17).
   - Impact : un client compromis (ou un opérateur malveillant) qui émet > 600 vérifications/min pendant une fenêtre provoque 429 sur tous les autres conteneurs légitimes → cascade de désactivation cross-tenant des options payantes, sans aucun log côté registre (constat 3). Inversement, la croissance au-delà de ~600 verif/min (le commentaire `route.ts:54-58` budgétise « plus de 1000 conteneurs ») transformera un jour une charge légitime en coupure. Atténuants : clé requise, seuil généreux, fenêtre 60 s, blast radius temporaire. Recommandation (sous GO) : quota partitionné par `clientId` (compteur par appelant) **et/ou** classement du 429 en `indisponible` côté `registre-cache` (arbitrage R1 déjà ouvert).
   - Recoupement assumé : la _classification_ 429 → `refus` est R1 (section 17, `a7f3-slot6`, périmètre libre 8 #2) ; l'angle **nouveau** ici est le compteur global comme **levier cross-tenant** de cette classification.

2. **[P3] Échecs d'authentification ni comptés ni journalisés → brute-force de la clé interne illimité et muet**
   - Preuve : la garde `route.ts:78-79` est **avant** `consommerVerification()` (`route.ts:83`) — choix documenté et juste anti-DoS (`route.ts:47-52`) ; conséquence : un flux d'en-têtes `x-cle-interne` fautifs reçoit `401` (`cle-interne.ts:28`) **sans consommer d'unité, sans compteur, sans `console.*`** (grep `console` sur `route.ts` → 0 occurrence ; `cle-interne.ts` idem), et le quota 429 lui-même n'est pas journalisé (constat 3). Le dépôt n'expose aucune autre borne sur ce chemin (`proxy.ts` : 0 rate-limit).
   - Impact : déni de service ? Non (timing-safe, clé ≥ 16 car. `env.ts:38`, aucun oracle) — mais **observabilité nulle** : une campagne de brute-force ou un flux légitime désorienté (cf. rotation `secret-rotation.md:41`) est indistinguable du silence. Recommandation : compteur d'échecs par fenêtre + `console.warn` échantillonné (jamais l'en-tête reçu), ou alerte sur 401 répétés.

3. **[P3] Aucune trace côté registre quand le quota rejette (429) ou quand la base tombe (503)**
   - Preuve : `route.ts:83-91` (429) et `route.ts:153-162` (catch → 503) ne font que `NextResponse.json(…)` — **0 journal**, alors que les deux événements sont exactement ceux que l'opérateur doit voir (abus de quota, panne DB du registre central = point unique de tous les clients). L'alerte censée compenser (`monitoring/alerting-rules.yml:299`) n'a de toute façon **aucun émetteur** (recouplé `t048a` P2-3, `ff3b` P3-4).
   - Impact : ni abus ni panne ne laissent de trace dans les logs maison ; la seule voie d'erreur « visible » (503) est aussi muette. Recommandation : `console.warn` structuré (motif + statut, jamais `clientId` ni en-tête) sur les deux voies — à articuler avec le choix D13 du catch (`t048a` P3-5).

4. **[P3] Chemin quota jamais exercé par les tests, et l'état module le rend difficilement testable**
   - Preuve : `route.test.ts` (11 `it`) couvre 401×2, 503 env absente, 400×2, 404, 403×2, 200, 503 DB — **0 cas 429**, 0 test du placement « quota après garde » (l'invariant `INFO-1` de `t048a` : un appel anonyme ne consomme pas d'unité — non régression non couverte) ni de la réinitialisation de fenêtre (`route.ts:66-69`). L'état est `let` au niveau module (`route.ts:61-62`), non réinitialisable proprement entre tests sans export ni injection.
   - Impact : une régression d'ordre (quota **avant** garde → DoS anonyme sur la licence) passerait silencieusement — c'est précisément la propriété que le commentaire `route.ts:47-52` considère comme structurelle. Recommandation : extraire `consommerVerification` en fabrique testable (`creerQuota(now)`) dans `src/lib/` (pattern AGENTS.md : logique pure + `vi.stubEnv`) et ajouter 3 cas (anonyme non compté, 601e → 429 + `retry-after`, reset de fenêtre).

### Recoupements (déjà documentés, non recomptés)

| #   | Constat                                                                                                           | Sévérité d'origine | Source                                                                                     |
| --- | ----------------------------------------------------------------------------------------------------------------- | ------------------ | ------------------------------------------------------------------------------------------ |
| R1  | IDOR trans-locataire : clé globale unique + `clientId` auto-déclaré → lecture du palier/statut/options d'un tiers | P2                 | `coord-t048a-audit-report.md` P2-1 (option clé par client = §3 option 2, toujours ouverte) |
| R2  | Tout non-2xx (5xx/429/401/403/404) → `refus` → coupure immédiate sans grâce ni repli                              | P2                 | section 17 R1, `a7f3-slot6`, périmètre libre 8 #2                                          |
| R3  | Quota mémoire par processus : non partagé multi-instances, remis à zéro au redémarrage (600/min généreux)         | P3                 | `t048a` P3-4 (déjà documenté dans le commentaire `route.ts:43-45`)                         |
| R4  | `catch` → 503 générique sans `console.error`/Sentry : bug applicatif = panne de base                              | P3                 | `t048a` P3-5                                                                               |
| R5  | Pas de `cache-control: no-store` sur une GET portant l'état contractuel                                           | P3                 | `do0t` (« pas de no-store »)                                                               |
| R6  | `db.select()` lit la table `abonnements` entière (4 champs seulement sérialisés)                                  | Info               | `ff3b-licence-verifier.md` §2.1                                                            |
| R7  | `.limit(1)` sans `ORDER BY` + aucun `unique(client_id)` sur `abonnements` → palier/404 indéterminés si doublon    | P2                 | `do0t` + périmètre libre 9 #3 (même racine, `brevo-quota`)                                 |
| R8  | `proxy.ts:73` `startsWith` sans frontière de segment : future `/api/licence/verifier/*` aussi publique            | P3                 | `t048a` P3-1                                                                               |
| R9  | Probes décalés après la garde : `smoke-tests.sh:370` attend 400, `runbook:303,320` sans en-tête                   | P2                 | `t048a` P2-2 (état post-fix à re-vérifier côté ops)                                        |
| R10 | Alerte `midaserp_registre_appels_echecs_total` sans émetteur dans `src/`                                          | P2/P3              | `t048a` P2-3, `ff3b` P3-4                                                                  |
| R11 | `clientId` en query string (logs proxies/history), pas d'index sur `abonnements.client_id`                        | P3/Info            | périmètre libre 8 P3, `ff3b` I-2                                                           |

**Mise à jour d'état (non recomptée)** : le **P1-1 de `t048a` (« appelant non câblé ») est résolu dans HEAD** — `registre-cache.ts:93-94` joint `x-cle-interne` si configuré (commit `f6251ce`), et le P2-4 (« correctif sans commit ») l'est aussi pour `route.ts`. **Résidu documenté ailleurs** : un client **sans** `CLES_API_CLE_INTERNE` (variable `optionnel`, `env.ts:38,66`) omet l'en-tête → 401 → `refus` → coupure silencieuse au lieu du repli `non_configure` — sous-ensemble du scénario R2/P1-1bis de `t048a`.

### Points conformes (critères de la mission — vérifiés)

- **Auth sur la route (secret) ✓** — `route.ts:78-79` : `refuserSiCleInterneInvalide(request, "CLES_API_CLE_INTERNE")` en **première instruction**, avant lecture de la query et avant tout quota ; `cle-interne.ts:13-29` : env absente → **503** fail-closed (jamais accès ouvert), comparaison `timingSafeEqual` après contrôle de longueur → **401** `{ error: "Non autorisé" }`. Oracle fermé : réponse **strictement uniforme** 401/503 pour tout appelant non authentifié, **0 requête en base avant la garde** (`route.test.ts:69-97` vérifie `db.select` non appelé — garde **non mockée**, `route.test.ts:19-20`). Côté appelant : `registre-cache.ts:93-94` joint bien l'en-tête (testé côté client, §17). Écart AGENTS « `verifierDroit` en première ligne » **dérogé et documenté** : route S2S sans session (commentaire `route.ts:15-22`), même motif que `/api/cles-api*` et `audit-synthese-2026-12-28.md:15`.
- **Fuite d'informations de licence/palier ✓ (avant auth)** — rien ne sort avant la garde : ni existence de `clientId` (400/404/403/200 inatteignables pour un anonyme), ni `statut`/`palier`/`dateFin`/`options`. Après auth : les 4 champs (`route.ts:147-152`) sont le contrat minimal documenté (commentaire `route.ts:24-31`), sans PII, sans colonne interne (`cycleFacturation`, `dateDebut`, `plafondTicketsSavNegocie` lus mais **jamais sérialisés**), 403 renvoyant `statut`+`dateFin` uniquement (nécessaire au fail-closed du consommateur, `t048a` INFO-4). **Aucun secret, aucune clé, aucun `process.env` lu dans la route** (l'env est lue par `cle-interne.ts`) ; 0 `console.*` → rien à fuiter dans les logs.
- **Validation de l'entrée ✓** — `schemaRequeteLicence` (`route.ts:32-34`) `clientId: z.string().uuid("clientId invalide")` via `validerCorps` → **400 `{ error }`** (`route.ts:97-102`) ; GET sans corps → aucun `await request.json()` → **aucun chemin 500 « corps non-JSON »** (le défaut transverse du périmètre libre 15 #6 n'existe pas ici) ; paramètre absent → 400 distinct. Ordre canonique garde → quota → validation → DB (`route.ts:78→83→93→105`).
- **Conventions AGENTS.md ✓** — commentaires et messages **français** ; contrat `{ error: string }` sur **toutes** les erreurs (400/401/403/404/429/503) ; **aucun filtre `client_id`** (registre central : isolation par infrastructure, conforme) ; fail-closed métier : `STATUTS_ACTIFS = {essai, actif}` (`route.ts:40`) = exactement les 2 valeurs « vivantes » de l'enum 4 valeurs (`schema.ts:32-37`), `dateFin` dépassée → 403 (`route.ts:124-135`), options exigées `actif = true` (`route.ts:141-144`) ; D13 : catch complet → 503 JSON sans stack (`route.ts:153-162`, testé `route.test.ts:188-201`) ; test **colocalisé** `route.test.ts` sans DB ni réseau réel (mock `@/db` + `vi.stubEnv`, pattern attendu), **11 cas** couvrant garde, validation, cas métier et échec DB.
- **Dégradation silencieuse ✓** — aucune variable optionnelle lue directement par la route, aucune exception propagée (tout le corps du `try` est capturé), aucune levée sur config absente côté client (repli `non_configure` de l'appelant, `registre-cache.ts:101-103`).

**Recommandation COORD1 (aucune action exécutée)** : (a) arbitrer R2 (`5xx/429 → indisponible` dans `registre-cache`) **avant** tout quota par `clientId` (constat 1) — les deux se traitent dans un seul task sur la même paire de fichiers ; (b) constats 2-4 = réglages d'observabilité/test sans arbitrage métier, livrables sous GO.

**Sans GO COORD1 : aucune modification appliquée** (constats 1-4 = recommandations uniquement ; aucun `.ts` touché, aucun commit, aucune commande `npm`, aucune question posée ; seule cette section 18 a été ajoutée au rapport).

---

## Audit P1 — périmètre libre 19

**Cible retenue** : `src/app/api/brevo/reserver-envoi/route.ts` (173 lignes — `POST` S2S de réservation de quota d'envoi Brevo, appelé par chaque conteneur client avant un envoi via le compte mutualisé de son palier).

**Vérification de lock (re-scan `docs/lock-*.md`, effectué avant rédaction)** : motif `reserver-envoi` sur les locks → **6 fichiers ; aucun à statut `locké` sur cette cible en périmètre principal → cible éligible, bascule NON déclenchée** :

| Lock                                                   | Cible                                                                                   | Statut     | Preuve (citation courte)                                                  |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------- |
| `docs/lock-audit-brevo-reserver-envoi-postfix.md`      | `route.ts` (l.5 « Cible »)                                                              | **libéré** | l.7 « Statut : **libéré** — libéré le 2026-12-30 16:29 — audit P1 livré » |
| `docs/lock-t029-brevo-reserver.md`                     | `route.ts` (l.4 « Fichier cible »)                                                      | **libéré** | l.6 « Statut: **libéré** » (l.8 « QA GO (lint 0, 417/417 tests…) »)       |
| `docs/lock-t048b-brevo-quota-cle-interne.md`           | `.env.example` + compose + provisionner — route en « lecture seule » contextuelle (l.5) | **libéré** | l.7 « statut : **libéré** » (l.9 « statut antérieur : locké »)            |
| `docs/lock-audit-3ouu-materiel-route.md:13`            | mention contextuelle                                                                    | libéré     | autre périmètre                                                           |
| `docs/lock-t048d-paiement-preuve-e9ad.md:34`           | mention contextuelle                                                                    | libéré     | autre périmètre                                                           |
| `docs/lock-rapport-bus-horodatages-20261230.md:44,109` | table de bus (pas un lock)                                                              | n/a        | l.44 / l.109 « libéré »                                                   |

Sections du rapport déjà prises (revérifiées titres) : 1 contacts+documents/[id], 2 `validation.ts`, 3 `api.ts`, 4 `autorisation.ts`, 5 `csv.ts`, 6 `texte-riche.ts`, 7 `auth.ts`, 8 `vitrine-portfolio.ts`, 9 `brevo-quota.ts`, 10 `notification-feedback.ts`, 11 `webhooks.ts`, 12 `ecriture-auditee.ts`, 13 `public/docs`, 14 `rbac-middleware.ts`, 15 `erreurs.ts`, 16 (aucune cible), 17 `registre-cache.ts`, 18 `licence/verifier` — **la route n'a jamais été cible principale** (uniquement citée en contexte) → section 19 non dédoublonnée.

**Contexte de lecture** : `route.ts` (intégral, arbre de travail), `route.test.ts` (244 l., 15 cas — **non tracké**), `src/lib/brevo-quota.ts` (intégral : `reserverEnvoiBrevo`, `evaluerQuota`, `RefusQuota`), `src/lib/limiteur.ts` (intégral), `src/lib/validation.ts:752-764` (`validerCorps`), `src/lib/env.ts:94`, `.env.example:10,23`, `src/proxy.ts:8-19,73` (exemption `CHEMINS_PUBLICS`), `docs/coord-audit-brevo-20261230.md:41-74` (B1/B3/B4), `docs/synthese-p1-2026-12-30.md:63` (P1-B09), `docs/conflits.md:390` (Q379 ouverte). Scans : grep `reserver-envoi`, `reserverEnvoiBrevo`, `x-cle-interne`, `x-signature-client`, `BREVO_QUOTA_*` sur `src/`, `.env.example`, `docker-compose*.yml`, `src/lib/env.ts` + grep locks ; `git status --porcelain` + `git log` + `git diff` (lecture seule). **Aucun `.ts` modifié, aucun commit, aucune commande `npm`/`npx`, aucune question posée** (audit lecture seule).

**État git (lecture — observation de concurrence)** : `route.ts` est **` M`** (diff non committé : bascule fail-closed B1 — `verifierSignature` ne reçoit plus le secret en lecture directe, `secretUtilisable()` commun aux deux secrets, garde 503 en tête de `POST`) et `route.test.ts` est **`??`** (jamais tracké) ; `src/lib/brevo-quota.ts` est aussi **` M`** (+287 lignes touchées vs HEAD — toutes les citations de la lib ci-dessous portent sur **l'arbre**, pas sur HEAD). Derniers commits : `5c5e90d` → `6cba7bb` (T-029 HMAC + rate-limit) → `d8c2a7b` (durcissement clé interne). **Conséquence : le durcissement est ni dans HEAD ni dans la CI** (voir constat 1).

**Bilan : 0 nouveau P1 / 4 P2 / 8 P3** + **6 recoupements** (non recomptés, dont le P1 « 0 appelant » déjà ouvert) + **1 mise à jour d'état** (le fail-open B1 historique n'existe plus dans l'arbre ; la doc qui le décrit est devenue fausse). Auth : clé interne **et** HMAC clientId en fail-closed avant tout traitement ; transactionnalité de la réservation : **conforme** (verrou `FOR UPDATE` + `UPDATE` borné `RETURNING` + rollback) ; fuites d'info : aucune valeur de secret ni nom de variable ; validation : `validerCorps` → 400 `{ error }` avant l'auth signature.

### Constats numérotés (nouveaux)

1. **[P2] Durcissement fail-closed non committé + suite de tests non trackée → la CI ne voit pas cette route**
   - Preuve : `git status --porcelain` → ` M src/app/api/brevo/reserver-envoi/route.ts` et ` ?? src/app/api/brevo/reserver-envoi/route.test.ts` ; le diff d'arbre remplace exactement le fail-open historique (`if (!secret) { … return true; }` supprimé) par la garde 503 `route.ts:81-90`. `route.test.ts:201-221` teste bien 503 sur secret absent/placeholder — mais un fichier `??` n'atteint pas l'arbre de CI.
   - Impact : le correctif B1 le plus sensible du fichier (anti fail-open) et ses 15 cas peuvent être perdus au prochain nettoyage/`git checkout`, et une régression vers `return true` passerait la CI verte. Recommendation (sous GO) : committer la paire route+test atomiquement — aucune action ici (consigne lecture seule).

2. **[P2] `BREVO_QUOTA_SECRET_CLIENT` absente de tout le dépôt → la route répond 503 en permanence sur un déploiement standard**
   - Preuve : grep `BREVO_QUOTA` sur `src/lib/env.ts` (0 occurrence pour `SECRET_CLIENT`), `.env.example`, `docker-compose.yml`, `docker-compose.prod.yml` → **0 hit** ; seules occurrences hors docs = `route.ts:83` et `route.test.ts`. Avec la garde fail-closed `route.ts:85-90`, `secretUtilisable(undefined)` → `null` → **503 « Configuration serveur incomplète » sur chaque requête**, quel que soit le clientId.
   - Impact : tant que la variable n'est pas déclarée (`env.ts` type `secret` + `.env.example` + injection), la route est **inexploitable** — et comme aucun appelant n'existe (recoupement R1), l'échec restera invisible. Atténuant : 503 = posture sûre (jamais d'envoi sans quota), message sans nom de variable (`route.ts:79-80`). Recommendation : GO atomique déjà posé (`conflits.md:379` Q379 « ouverte », T-048b `A_FAIRE`).

3. **[P2] HMAC sur un secret unique : la « liaison clientId ↔ appelant » annoncée n'est pas réalisable telle quelle**
   - Preuve : commentaire `route.ts:14-17` — « elle lie le clientId déclaré à l'identité de l'appelant », mais le secret est **une seule variable d'environnement** (`route.ts:82-84`), sans mécanisme de provisionnement par client (grep `provisionner-client.sh`/compose : rien) → un secret distribué à _tous_ les conteneurs clients permet à chacun de calculer `HMAC(secret, clientId_autrui)` et de consommer le quota d'un tiers — exactement la menace que la ligne 15 du fichier dit neutraliser.
   - Impact : la protection réelle reste « détenteur de 2 secrets partagés », pas identité. L'arbitrage **B4 secret partagé vs par client** est ouvert (`conflits.md:379`, `coord-audit-brevo-20261230.md:74`) — recoupement de design assumé, angle nouveau ici = **l'incohérence entre la promesse du commentaire et le modèle de secret actuel**. Recommendation : soit secret HMAC par client (signé par le registre au provisionnement), soit réécrire le commentaire pour ne pas promettre une identité non prouvée.

4. **[P2] Réservation sans confirmation, sans annulation ni idempotence : le crédit est dépensé à la réservation, jamais restitué**
   - Preuve : `route.ts:151-172` = le seul contrat (1 appel, `reserverEnvoiBrevo` incrémente définitivement `brevo_usage_*`, `brevo-quota.ts:254-276`) — aucun endpoint de libération ni de `reservationId` ; si l'envoi Brevo échoue après la 200, ou si le réseau perd la réponse et que l'appelant réessaie, le compteur est incrémenté 1-2 fois pour **0 e-mail envoyé**.
   - Impact : plafond quotidien consumable sans envoi (gasillage de quota payant) ; à sens inverse, rien ne garantit qu'un envoi a bien eu lieu après réservation. Atténuants : 0 appelant pour l'instant (R1), quota par jour borné, décision en transaction. Recommendation : contrat à 2 phases (réserver → confirmer/annuler avec TTL) ou `idempotencyKey` — à arbitrer avec l'appelant futur, GO requis.

5. **[P3] `raison: "erreur"` → `message: undefined` (clé absente de la réponse)**
   - Preuve : `route.ts:154-161` — `messages` ne couvre que `client`, `compte`, `non_configure` ; or `DecisionQuota` autorise aussi `"erreur"` (`brevo-quota.ts:15`, retourné `brevo-quota.ts:286-288`) → `messages["erreur"]` = `undefined`, supprimé par `JSON.stringify` → réponse `{ "autorise": false, "raison": "erreur" }` **sans `message`**, alors que les 3 autres raisons en ont un.
   - Impact : l'appelant doit traiter une forme de réponse variable ; le cas « panne DB » est précisément celui où il attend un texte. Recommendation : ajouter la clé `erreur` (« Service momentanément indisponible, réessayez. ») ou rendre `message` obligatoire dans le type.

6. **[P3] Sémantique HTTP : panne transitoire et mauvaise configuration renvoyées en 429 « trop de tentatives »**
   - Preuve : `route.ts:153-170` — **toutes** les raisons de refus sortent en `429`, y compris `erreur` (exception DB, `brevo-quota.ts:288`) et `non_configure` (donnée éditeur manquante) ; seul le message différencie (« réessayez demain » pour `compte`, « contactez l'éditeur » pour `non_configure`).
   - Impact : 429 = rate-limit par défaut HTTP ; un appelant automatique classera une panne DB du registre central comme « je suis bloqué » au lieu de « service indisponible » (503) ou « configuration » (503) → comportement de repli potentiellement faux. Recommendation : `erreur`/`non_configure` → 503, `client`/`compte` → 429.

7. **[P3] `z.string().uuid()` accepte v1/v5, la lib n'accepte que v4 → 400 impossible, refus 429 trompeur**
   - Preuve : `route.ts:21-23` (`z.string().uuid()` — toutes versions) vs `brevo-quota.ts:35-36` (`UUID_V4_STRICT`, version 4 + variante RFC 4122) : un `clientId` v1 valide passe la validation (`route.ts:135-138`) puis est rejeté par `estClientIdValide` avec la raison `non_configure` (`brevo-quota.ts:156-158`) → **429 « Aucun plafond configuré pour ce palier : contactez l'éditeur »** au lieu d'un 400 « clientId invalide ».
   - Impact : message faux pour un entrée malformée ; diagnostic support déroutant. Recommendation : aligner le schéma (`z.string().regex(UUID_V4_STRICT)` exporté depuis `brevo-quota.ts`).

8. **[P3] Rate-limit contournable : la clé est le premier octet d'`x-forwarded-for`, contrôlé par l'appelant**
   - Preuve : `route.ts:93-96` — `request.headers.get("x-forwarded-for")?.split(",")[0]` pris **tel quel** (le `X-Forwarded-For` entrant est client-spoofable si la route n'est pas derrière un proxy qui le réécrit) → rotation d'en-tête = clés de compteur infinies, donc brute-force de `BREVO_QUOTA_CLE_INTERNE` non borné par les 5 tentatives/15 min (`limiteur.ts:6-7`).
   - Impact : limité en pratique (clé ≥ 32 caractères `route.ts:37`, comparaison temps-constant) + limite mémoire/redémarrage déjà documentée (`limiteur.ts:2-5`, recoupement R4) ; mais le commentaire `route.ts:92` présuppose un proxy qui valide. Recommendation : prendre la **dernière** adresse de la liste (celle ajoutée par notre proxy) ou le socket distant, et documenter le prérequis Traefik.

9. **[P3] Comptage du limiteur incohérent entre les deux fautes client**
   - Preuve : JSON non décodable → `enregistrerEchec(cleLimiteur)` (`route.ts:128`), mais corps JSON invalide au sens zod → **aucun** compteur (`route.ts:136-138`, retour 400 direct).
   - Impact : un flux de corps valides-JSON/malformés-zod n'est jamais freiné alors que le flux JSON cassé l'est — les deux sont des fautes client. Recommendation : compter aussi sur `!validation.succes` (ou jamais, mais de façon symétrique).

10. **[P3] Aucune borne de taille de corps avant `request.json()`**
    - Preuve : `route.ts:124-126` — parse intégral avant toute limite ; les route handlers App Router n'ont pas la limite 1 MB des Pages API. L'auth clé (`route.ts:105-119`) est **avant** le parse (bon ordre), donc seul un détenteur de la clé peut envoyer un corps géant → mémoire du processus unique du registre central.
    - Impact : DoS autolimité par un client compromis (le rate-limit ne compte pas les 400, cf. constat 9). Recommendation : lire `content-length` et rejeter > 4 Ko avant le parse.

11. **[P3] « Quotidien » en UTC : la fenêtre glisse de 1-2 h sur le fuseau français**
    - Preuve : `brevo-quota.ts:163` `new Date().toISOString().slice(0, 10)` (heure de réservation prise ici, avant la transaction) → minuit UTC = 01h/02h locales hiver ; le message « réessayez demain » (`route.ts:157`) sous-entend un minuit local.
    - Impact : cohérent tant que tous les compteurs utilisent UTC (cas présent : `brevo_usage_*` aussi) — incohérence seulement avec l'attente affichée à l'utilisateur final. Recommendation : expliciter « jour UTC » dans le message ou plafonner en heure de Paris.

12. **[P3] Pas de `verifierDroit` — dérogation juste mais non reflétée dans la règle AGENTS.md**
    - Preuve : AGENTS.md « Chaque route API commence par `const refus = verifierDroit(…)` » ; ici la route commence par la garde de secrets (`route.ts:75-90`), exemption documentée (`route.ts:8-12` « pas de session, authentification par clé partagée ») et cohérente avec l'exemption proxy (`proxy.ts:17-19`) et avec `/api/licence/verifier` (section 18 : même motif, même 503).
    - Impact : aucun risque (la `MATRICE` deny-by-default ne s'applique pas aux routes S2S sans session, aucun rôle lu) ; la règle reste trop absolte pour les futurs lecteurs. Recommendation : amender AGENTS.md (« sauf routes S2S documentées ») plutôt que modifier la route.

### Recoupements (déjà documentés, non recomptés)

| #   | Constat                                                                                                                            | Sévérité d'origine | Source                                                                        |
| --- | ---------------------------------------------------------------------------------------------------------------------------------- | ------------------ | ----------------------------------------------------------------------------- |
| R1  | **0 appelant** : aucune occurrence de `reserver-envoi`/`reserverEnvoiBrevo` hors route + tests → le quota n'est jamais arbitré     | P1                 | section 9 #1, `synthese-p1` P1-C05, `10bb-report:40`                          |
| R2  | `notification-feedback.ts:61-66` envoie en direct sans réservation (contournement)                                                 | P1 confirmé        | section 10 #1, Q3                                                             |
| R3  | `BREVO_QUOTA_CLE_INTERNE` absente de `docker-compose*.yml` (secret central-only, lacune connue) → même 503 en déploiement standard | connu              | AGENTS.md + README lacunes ; T-048b **BLOQUÉ** arbitrage                      |
| R4  | Limiteur mémoire/par-processus, reset au redémarrage, source proxy                                                                 | P3                 | `limiteur.ts:2-5` (commentaire), section 18 R3                                |
| R5  | Schéma zod local en double (`corpsSchema` copié dans 11+ routes)                                                                   | P3                 | périmètre libre 2 (« brevo/reserver-envoi:20 » listé)                         |
| R6  | B1 historique « fail-open `return true` » + `route.ts:57-62`                                                                       | P1 (historique)    | `coord-audit-brevo:72`, `synthese-p1:63` P1-B09 — **voir mise à jour d'état** |

**Mise à jour d'état (non recomptée)** : le **fail-open B1 n'existe plus dans l'arbre de travail** — `verifierSignature` reçoit désormais le secret validé (`route.ts:58-72`), la garde 503 est en tête de `POST` (`route.ts:75-90`) et `route.test.ts:201-221` couvre les 3 voies fail-closed. **Les documents qui décrivent encore `return true` permanent (`synthese-p1-2026-12-30.md:63`, `synthese-p1-…-v2-recup.md:63`, `coord-audit-brevo-20261230.md:72` B1) sont donc devenus faux** : le symptôme a basculé de « fail-open (sécurité) » à « 503 permanent (disponibilité) », et le correctif reste non committé (constat 1) — la doc ne sera vraie qu'après commit + GO T-048b.

### Points conformes (critères de la mission — vérifiés)

- **Auth (clé interne + HMAC) ✓** — ordre canonique en tête de `POST` : config fail-closed (`route.ts:75-90`, 503 sans nom de variable) → rate-limit (`:98-103`) → clé `x-cle-interne` (`:105-119`) → corps (`:124-138`) → signature (`:143-149`) ; comparaisons **temps constant après contrôle de longueur** (`:111-119` et `:64-72`) ; clé absente et clé fausse → **401 identique** (pas d'oracle) ; placeholders publics + longueur < 32 rejetés pour les deux secrets (`:30-52`) ; **0 requête en base avant la signature** (`reserverEnvoiBrevo` n'est appelé qu'à `:151`) ; secret jamais sérialisé ni journalisé (0 `console.*` dans la route).
- **Transactionalité de la réservation ✓** — `brevo-quota.ts:166-277` : `db.transaction` unique, `INSERT … ON CONFLICT DO NOTHING` + `SELECT … FOR UPDATE` sur **les deux** comptes (ordre fixe compte → client : pas de deadlock), `UPDATE` bornés `AND nombre_envoye < plafond … RETURNING` (double garde SQL), échec → `throw RefusQuota` → **rollback intégral** (`:127-134`, `:285-289`) — jamais d'incrément partiel, jamais `autorise: true` sans crédit réservé, aucune exception propagée (donc pas de 500 hors format `{ error }`).
- **Fuites d'informations ✓** — 503/401/400 sans valeur ni nom de variable (`:79-80`, `:108`, `:137`) ; messages de refus métier génériques et **identiques** pour « clientId inconnu » et « palier non configuré » (les deux → `non_configure`, `brevo-quota.ts:185-203`) → **aucun oracle d'existence de clientId** ; aucune erreur SQL ni stack propagée (catch `brevo-quota.ts:278-289`) ; les 3 messages métier exposent l'état du compte mutualisé uniquement au conteneur appelant déjà authentifié (déjà documenté, acceptable).
- **Validation de l'entrée ✓** — corps JSON d'abord protégé par try/catch → **400 `{ error }`** et non 500 (`:124-133`, défaut transverse du périmètre libre 15 #6 absent ici) ; `validerCorps` → `NextResponse.json({ error: validation.erreur }, { status: 400 })` (`:135-138`, format AGENTS.md respecté) ; uuid borné, aucune coercion, aucune valeur lue hors du schéma ; défense en profondeur dans la lib (`estClientIdValide`, `brevo-quota.ts:156-158`).
- **Conventions AGENTS.md ✓** — commentaires, messages et raisons **français** ; variables `BREVO_*` lues **paresseusement** sans crash au démarrage (D13 : la route absorbe l'absence en 503, la lib ne lit aucun env — `brevo-quota.ts:18-26`) ; test colocalisé `route.test.ts` sans DB ni réseau (mock `@/db` + `vi.stubEnv`, 15 cas dont 3 fail-closed) ; aucune table métier écrite → aucune audit exigée ; aucun filtre `client_id` ajouté (registre central, conforme) ; route exemptée de session **référencée** dans `CHEMINS_PUBLICS` avec commentaire (`proxy.ts:17-19`).

**Recommandation COORD1 (aucune action exécutée)** : (a) **commiter** la paire `route.ts` (fail-closed) + `route.test.ts` (constat 1) — c'est la condition de vérité de tout le dossier B1 ; (b) traiter le GO déjà posé `BREVO_QUOTA_SECRET_CLIENT` (constat 2) et trancher **B4 secret partagé vs par client** (constat 3) dans le même task, sinon le constat 3 rend le constat 2 inutile ; (c) constats 4-12 = corrections de contrat/sémantique livrables sous GO, sans arbitrage métier.

**Sans GO COORD1 : aucune modification appliquée** (constats 1-12 = recommandations uniquement ; aucun `.ts` touché, aucun commit, aucune commande `npm`, aucune question posée ; seule cette section 19 a été ajoutée au rapport).

---

## Audit P1 — périmètre libre 20

**Cible retenue** : `src/lib/stripe.ts` (21 lignes — fabrique paresseuse du client Stripe partagé par les 6 routes monétiques : `stripe/webhook`, `cotisations/[id]/paiement`, `pages-publiques/[id]/renouveler`, `store/panier/commander`, `store/commandes/[id]`, `store/commandes/[id]/rembourser`).

**Chaîne de bascule de la consigne (vérifiée dans l'ordre, re-scan `docs/lock-*.md` avant rédaction)** :

| #   | Candidat de la consigne                                    | Verdict                                                                                                                                                                                | Preuve (citation courte)                                                                                                                      |
| --- | ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `src/app/api/support/**`                                   | **INTERDIT** (LOT30) → non ouvert                                                                                                                                                      | consigne                                                                                                                                      |
| 2   | `src/lib/limiteur-api-publique.ts`                         | **locké** → bascule déclenchée                                                                                                                                                         | `lock-t052-plafond-ecriture-api-publique.md:6,9` « fichier cible exact: `src/lib/limiteur-api-publique.ts` » / « statut: locké »              |
| 3   | `src/lib/stripe.ts` (lock 4035)                            | **libéré + jamais cible de ce rapport → RETENUE**                                                                                                                                      | `lock-audit-4035-stripe-lib.md:9-10` « statut : libéré » / « libéré par COORD1 — TTL dépassé (287 min)… ré-acquisition exigée avant reprise » |
| 4   | `src/lib/universign.ts`, `src/lib/modules-client.ts`       | non ouverts (maillon 3 retenu) ; locks vérifiés libérés pour la traçabilité                                                                                                            | `lock-t050:7,10` « statut: libéré » + « livré et committé (49c5351) » ; `lock-t051:7` ; `lock-t035:9` « libéré (tâche FAIT prouvée…) »        |
| 5   | `src/lib/brevo-quota.ts`                                   | **déjà section 9** → non repris                                                                                                                                                        | titres de sections                                                                                                                            |
| 6   | `src/app/api/{evenements,organisateurs,finances}/route.ts` | `evenements` déjà audité 3× ailleurs ; `organisateurs` et `finances` **inexistants** (glob → 0) ; store : les **17 routes** couvertes par `coord-audit-store-20261230.md` (Routes A-Q) | glob + `coord-audit-store-20261230.md:60` « 17 routes »                                                                                       |

**Vérification de lock (motif `src/lib/stripe.ts` / `stripe.ts` sur les `docs/lock-*.md`) → 5 fichiers, 0 `locké` sur la cible en périmètre principal** :

| Lock                                                          | Lien avec la cible                                                          | Statut     | Preuve (citation courte)                                                                           |
| ------------------------------------------------------------- | --------------------------------------------------------------------------- | ---------- | -------------------------------------------------------------------------------------------------- |
| `docs/lock-audit-4035-stripe-lib.md`                          | **périmètre principal** (l.5 « fichier cible »)                             | **libéré** | l.9 « statut : libéré » ; l.10 « TTL dépassé (287 min), accord COORD1 écrit 2026-12-30T20:57:00Z » |
| `docs/lock-audit-4035-stripe-webhook.md`                      | périmètre = la route ; la lib y est « contexte d'import, non audité » (l.6) | **libéré** | l.9 « statut : libéré »                                                                            |
| `docs/lock-audit-c411-sweep-fetch-timeout.md`                 | sweep `fetch(` ; `stripe.ts` listée **hors périmètre** (l.19)               | **libéré** | l.10 « libéré le 2026-12-30T22:30 — audit P1 livré »                                               |
| `docs/lock-t048d-audit-reco1.md` + `-paiement-preuve-e9ad.md` | périmètre = route `paiement` ; `stripe.ts` en « contexte lu »               | **libéré** | `reco1:8` « libéré — audit livré » ; `e9ad:6` « libéré (finalisé) »                                |
| `docs/lock-rapport-bus-horodatages-20261230.md:36`            | table de bus (pas un lock)                                                  | obsolète   | l.36 « locké » — contredit par le fichier lock lui-même (l.9) ; le lock fait foi                   |

Sections du rapport déjà prises (titres revérifiés) : 1 contacts+documents/[id], 2 `validation.ts`, 3 `api.ts`, 4 `autorisation.ts`, 5 `csv.ts`, 6 `texte-riche.ts`, 7 `auth.ts`, 8 `vitrine-portfolio.ts`, 9 `brevo-quota.ts`, 10 `notification-feedback.ts`, 11 `webhooks.ts`, 12 `ecriture-auditee.ts`, 13 `public/docs`, 14 `rbac-middleware.ts`, 15 `erreurs.ts`, 16 (aucune cible), 17 `registre-cache.ts`, 18 `licence/verifier`, 19 `brevo/reserver-envoi` — `stripe.ts` n'a **jamais été cible principale** ici → section 20 non dédoublonnée. La recommandation de la section 16 (« si libéré, `src/lib/stripe.ts` redevient le maillon suivant… je l'audite immédiatement ») est exécutée.

**Contexte de lecture** : `src/lib/stripe.ts` (intégral) ; les 6 appelants (`stripe/webhook/route.ts:134-170`, `cotisations/[id]/paiement/route.ts:1-76`, `pages-publiques/[id]/renouveler/route.ts:1-79`, `store/panier/commander/route.ts:113-140`, `store/commandes/[id]/route.ts:130-174`, `store/commandes/[id]/rembourser/route.ts:193-224`) ; `src/lib/env.ts:1-114` (règles `:3-11`, `vide`/`optionnel`/`texte`/`secret` `:12-49`, `schemaEnv` `:58-114`) ; `.env.example:71-78` ; `docker-compose.yml:46-129` (service `app`) + `docker-compose.prod.yml:32-35` ; `package.json:52` (`stripe: ^23.4.0`) ; défauts du SDK `node_modules/stripe/cjs/stripe.core.js:99-103,167,187-189,318-328` ; audits antérieurs du fichier et des routes (`coord-coord-20261230-130003-4035-report.md:85-116`, `coord-coord-20261230-140008-m7wq-report.md:114-121`, `coord--report.md:538-541`, `coord-coord-20261230-004853-y9ra-report.md:260-319`, `coord-audit-cotisations-20261230.md:159-180`, `coord-audit-stripe-20261230.md:27-89`, `coord-20261230-160431-c411-report.md:584,789-802`, `coord-coord-20261230-015556-9310-report.md:198-221`, `coord-coord-20261230-002801-v8pj-report.md:127`). Scans : grep `obtenirStripe|stripeConfigure|STRIPE_SECRET_KEY` sur `src/` (12 fichiers), glob `src/lib/stripe*.test.ts` (0), grep `STRIPE` sur `docker-compose*.yml` + `.env.example`, grep `stripe.ts` sur `docs/lock-*.md`, `git status --porcelain` + `git log -1` sur la cible. **Aucun `.ts` modifié, aucun commit, aucune commande `npm`/`npx`, aucune question posée** (audit lecture seule).

**État git (lecture)** : `src/lib/stripe.ts` **propre et commitée**, dernier commit `75b40f0 feat: intègre Stripe pour le paiement du renouvellement de page publique` (2026-12-26) — fichier intact depuis.

**Avertissement d'antériorité** : `stripe.ts` a déjà été audité **3 fois** — `4035` (0 P1 / 1 P2 « `apiVersion` non épinglée » / 3 P3 / 6 INFO, `phase1-coord-log.md:226`), `m7wq` §12.1 (1 P1 contexte / 5 P2 / 7 P3 / 8 INFO) et `coord--report.md` §538-541 (vague 4, « risque FAIBLE ») ; ses 6 routes appelantes ont aussi leurs audits (dont `y9ra` sur `renouveler`, `audit-cotisations` F1-F7). L'audit à blanc ci-dessous **re-confirme ou infirme à date** ; n'est marqué **nouveau** que ce qui n'apparaît dans aucun des rapports listés. Le fichier est de plus **hors périmètre explicite** du sweep transverse `c411` sur les timeouts sortants (`lock-audit-c411-sweep-fetch-timeout.md:19`) — angle 2 ci-dessous donc non couvert.

**Bilan : 0 P1 / 2 P2 / 3 P3** + **1 INFO** + **9 recoupements** (non recomptés). Aucune fuite de secret, aucun fail-open d'autorisation, tous les `throw` de la lib sont absorbés par leurs appelants (vérifié un par un).

### Constats numérotés (nouveaux)

1. **[P2] La garde « Stripe est utilisable » (`stripeConfigure()`) est plus permissive que les deux promesses écrites du dépôt (fail-fast au démarrage + repli gratuit documenté) : clé whitespace, placeholder ou tronquée → branche Checkout morte au moment du paiement**
   - Preuve : `stripe.ts:9` — `return Boolean(process.env.STRIPE_SECRET_KEY);` → `Boolean("   ") === true` (aucun trim), alors que `env.ts:12-16` traite `valeur.trim() === ""` comme **absente** (`vide` → `undefined`) : les deux gardes du dépôt donnent des réponses **opposées** sur la même valeur. Second trou : `env.ts:18,88` — `STRIPE_SECRET_KEY: texte` = `z.string()` nu, sans format ni anti-placeholder, alors que `secret()` (`env.ts:38-49`) rejette `PLACEHOLDERS_SECRETS` (`:31-37`) → `STRIPE_SECRET_KEY=changez-moi` passe `verifierEnvAuDemarrage()`. Et le SDK ne valide pas la clé au constructeur (`node_modules/stripe/cjs/stripe.core.js:319` ne throw que si `!key && !authenticator` — `"   "` et `"changez-moi"` sont truthy → `new Stripe(...)` réussit, l'échec n'arrive qu'au premier appel réseau).
   - Chaîne d'impact vérifiée : garde franchie → `renouveler/route.ts:34` choisit la **branche Checkout** au lieu du « renouvellement gratuit immédiat » promu `:19-23` → `sessions.create` (`:46`, **sans try**) échoue → **500** au lieu du repli ; idem `cotisations/[id]/paiement:22-27` (la garde censée renvoyer un `{ error }` propre est franchie, `:55` sans try → 500 nu).
   - Contrats violés : `env.ts:8-9` — « _une variable presente mais mal formee leve une ErreurConfiguration au demarrage_ » (jamais vrai pour la famille Stripe : `texte` ne peut pas échouer) et `env.ts:6-7` — « _les integrations optionnelles degradent silencieusement_ » (la dégradation réelle est un 500 sur une opération monétique, pas un repli silencieux).
   - Recoupement partiel assumé : la famille « secrets en `texte` » est ouverte par `m7wq` (env.ts P2-5, qui nomme `STRIPE_WEBHOOK_SECRET` mais **pas** `STRIPE_SECRET_KEY`) et le symptôme « 500 au lieu de 503 » par `audit-cotisations` F4 ; l'angle **nouveau** est la racine dans `stripeConfigure()` (`Boolean` brut) et la divergence avec `vide`.
   - Recommandation (sous GO) : `stripeConfigure()` → `Boolean(process.env.STRIPE_SECRET_KEY?.trim())` (1 ligne) + `secret()` (ou regex `^(sk|rk)_(test|live)_`) sur `STRIPE_SECRET_KEY` dans `env.ts` pour rétablir le fail-fast — le repli gratuit de `renouveler` redevient alors atteignable dans tous les cas de config non utilisable.

2. **[P2] Aucune borne de temps sur l'instance : défaut SDK 80 s, sans levier d'env, sur des routes Checkout qui attendent l'appel en ligne**
   - Preuve : `stripe.ts:18` — `instance = new Stripe(cle);` **sans option** `timeout` ni `maxNetworkRetries` ; défaut vérifié dans le SDK embarqué (`node_modules/stripe/cjs/stripe.core.js:103` — `const DEFAULT_TIMEOUT = 80000;`, `:188-189` applique les défauts) ; appelants en attente inline dans le handler : `renouveler:46`, `cotisations/[id]/paiement:55` (**sans try** — recoupé F5/y9ra P2-2 côté route), `store/commandes/[id]:148` (PATCH `payee` retenu pendant la latence), `stripe/webhook:154`. Le reste du dépôt borne ses sortants : `AbortSignal.timeout` sur `registre-cache.ts:122`, `sav-registre.ts:44-52`, `webhooks.ts:142`, `cles-api-registre.ts:37,76` — le client Stripe est la **seule** sortie réseau sans borne explicite, et aucun `AbortSignal` ne peut y être branché depuis les routes.
   - Impact : une latence/black-hole API Stripe retient chaque requête monétique jusqu'à **80 s** sur un worker Next standalone unique (auto-DoS en cas d'incident Stripe, files d'attente sur le pool de connexions) ; sur `renouveler` et `cotisations/paiement`, l'expiration sort en **500 non JSON** (pas de try) ; aucun réglage possible sans code (pas d'env `STRIPE_TIMEOUT_*`). Couverture confirmée : le sweep `c411` sur les timeouts sortants a listé `src/lib/stripe.ts` **hors périmètre** (`lock-audit-c411-sweep-fetch-timeout.md:19`) → angle non traité ailleurs.
   - Recommandation (sous GO) : `new Stripe(cle, { timeout: …, maxNetworkRetries: … })` piloté par variables **optionnelles** (`STRIPE_TIMEOUT_MS`, défaut 10 s) avec repli sur les défauts si absentes — dégradation silencieuse conforme AGENTS.

3. **[P3] Deux sources de vérité sur l'état « configuré » : la relit à chaque requête, l'autre met l'instance en cache pour la vie du process**
   - Preuve : `stripe.ts:9` (`stripeConfigure()` relit `process.env` à **chaque** appel) vs `stripe.ts:6,13` (`let instance` créée une fois, jamais réassignée). Conséquence mécanique : après la première création, une clé retirée de l'env fait renvoyer `false` (les routes basculent en « non configuré » alors que le client fonctionne encore) ; à l'inverse, une rotation de clé **sans redémarrage** continue d'utiliser l'ancienne clé (`instance` figée) — le client croit « configuré » (bonne clé relue) mais parle à Stripe avec l'ancienne.
   - Recoupement : la rotation est déjà `m7wq` P3 (« singleton instance non rechargé à rotation de clé ») ; **nouveau** : la divergence des **deux lectures** (garde et client peuvent désaccorder sur la même valeur d'env, aucun des deux n'étant une source unique). Env stable en pratique (figée au démarrage) → P3.
   - Recommandation : une seule fonction d'accès (ex. `cleStripe(): string | null` unique, l'instance dérivant de cette lecture) ou documenter « redémarrage obligatoire après rotation » dans le commentaire d'en-tête.

4. **[P3] `obtenirStripe()` lève un `Error` générique non typé : tous les appelants absorbent aujourd'hui, mais l'un d'eux produit un message faux**
   - Preuve : `stripe.ts:15-16` — `throw new Error("STRIPE_SECRET_KEY n'est pas défini");`. Absorption **vérifiée sur les 6 appelants** : garde `stripeConfigure()` (`cotisations/paiement:22`, `renouveler:34`, `rembourser:193`, `panier/commander:34`) + `try/catch` (`stripe/webhook:153-170` → 500 « Erreur webhook Stripe » générique, confirmé `v8pj:127` ; `store/commandes/[id]:147-161` → 409). Mais ce dernier **re-classe** tout throw en 409 « session Stripe introuvable, non payée ou non associée » (`commandes/[id]:162-169`) : si la clé est absente (config, pas une fausse session), le message accuse à tort l'appelant d'une session invalide — diagnostic support faux au détriment du vrai motif.
   - Impact borné : aucun chemin 500 framework aujourd'hui, aucun nom de variable exposé au client (le 409 est générique ; le message `:16` ne sort jamais tel quel). Recoupement partiel : `m7wq` P3 (« messages exposant les noms de vars d'env » — côté log/appelants, pas cette reclassification). Recommandation : erreur typée `StripeNonConfigure` (ou `obtenirStripe(): Stripe | null` + garde unique), les appelants distinguant « config absente » (503/409 dédié) d'« échec API Stripe » (502).

5. **[P3] Zéro test sur la lib : le lazy, le throw et le cache d'instance ne sont exercés nulle part par la CI**
   - Preuve : glob `src/lib/stripe*.test.ts` → **0 fichier** ; les seules suites qui touchent au module le **mockent entièrement** (`vi.mock("@/lib/stripe")` : `store/panier/commander/route.test.ts:21-22`, `store/commandes/[id]/route.test.ts:18`, `store/commandes/[id]/rembourser/route.test.ts:25-26`) → le comportement réel (`instance` créée une seule fois, throw sur clé absente, build sans `STRIPE_*` qui ne doit pas échouer) n'est jamais exécuté.
   - Impact : une régression sur le contrat (ex. supprimer le lazy → `next build` sans env casse, ou casser le throw → 500 framework chez les 6 routes) passerait la CI verte. Recoupement : famille ouverte par `c411` P2-2 (« modules argent/sécurité sans aucun test : `src/lib/stripe.ts`… », `c411-report:584`) ; **nouveau** : le détail de ce qui n'est pas couvert. Recommandation : 3 cas `stripe.test.ts` (clé absente → throw, clé présente → instance unique sur 2 appels, `stripeConfigure()` sur `" "`/vide) — logique pure, `vi.stubEnv`, pattern AGENTS.

### Recoupements (déjà documentés, non recomptés) — état à date

| #   | Constat                                                                                                        | Sévérité d'origine | Source                                                               | État au 2026-12-30                                                                                              |
| --- | -------------------------------------------------------------------------------------------------------------- | ------------------ | -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| R1  | `apiVersion` jamais épinglée par le projet (`new Stripe(cle)` sans 2ᵉ argument)                                | P2 → P3            | `4035` P2-1, `m7wq` P3                                               | **toujours présent** (`stripe.ts:18` ; défaut = version embarquée `stripe.core.js:102`, `^23.4.0` = minor auto) |
| R2  | Singleton `instance` non rechargé à rotation de clé                                                            | P3                 | `m7wq` P3                                                            | **toujours présent** (étendu au constat 3)                                                                      |
| R3  | Stripe non configuré → 500 au lieu de 503 + message citant `STRIPE_SECRET_KEY` côté `cotisations/paiement`     | P3                 | `audit-cotisations` F4, `m7wq`                                       | **toujours présent** (`paiement/route.ts:22-27`)                                                                |
| R4  | `checkout.sessions.create` sans `try/catch` (500 nu au moment du paiement)                                     | P3 → P2            | `audit-cotisations` F5, `y9ra` P2-2, `constats-securite-routes-36:8` | **toujours présent** (`paiement:55`, `renouveler:46`)                                                           |
| R5  | `Host` réfléchi dans `success_url`/`cancel_url` (3 routes Checkout)                                            | P1 → P2            | `y9ra` P1-1, `audit-cotisations` F1, `9hol` C-P2-1, `l79q`, `m7wq`   | **toujours présent** (hors périmètre lib : routes)                                                              |
| R6  | Aucun test sur les modules argent/sécurité (`stripe.ts`, `audit.ts`, `push.ts`…)                               | P2                 | `c411` P2-2                                                          | **toujours présent** (détaillé au constat 5)                                                                    |
| R7  | `constructEvent` (webhook) couplée à `STRIPE_SECRET_KEY` : la vérification de signature exige aussi la clé API | INFO               | `coord-audit-stripe-20261230.md:89`, `v8pj:127`                      | **toujours présent** ; `throw` bien absorbé par le `try` du webhook                                             |
| R8  | `STRIPE_RENOUVELLEMENT_MONTANT_CENTIMES` → `Number(env)` sans garde locale (NaN → gratuit)                     | P3                 | `m7wq` P3, `y9ra` P2-1 (nuancé par le fail-fast `env.ts`)            | hors lib (`renouveler:14-17`)                                                                                   |
| R9  | Secrets déclarés `texte` au lieu de `secret()` (anti-placeholder absent)                                       | P2                 | `m7wq` env.ts P2-5 (liste de 8, sans `STRIPE_SECRET_KEY`)            | famille ouverte ; application à `STRIPE_SECRET_KEY` au constat 1                                                |

**INFO** : en **dev Docker**, le service `app` de `docker-compose.yml` n'injecte **aucune** des 4 variables `STRIPE_*` (grep `STRIPE` sur le fichier → 0 occurrence, pas de `env_file` ; bloc `environment` `:67-90`) alors que `docker-compose.prod.yml:32-35` les toutes liste avec défauts `:-` → `stripeConfigure()` est structurellement `false` en dev (dégradation propre sur les 5 routes avec garde) et `stripe/webhook` répond **500 permanent** « `STRIPE_WEBHOOK_SECRET n'est pas défini` » (`route.ts:135-141`). Recoupement : `coord-audit-stripe-20261230.md:89` l'avait noté pour `STRIPE_WEBHOOK_SECRET` seul ; constat ici **étendu aux 4 variables** (lecture, non recompté). Recommandation : documenter « Stripe non disponible en dev Docker » ou ajouter les `STRIPE_*: ${…:-}` au compose dev.

### Points conformes (critères de la mission — vérifiés)

- **Dégradation D13 / build paresseux ✓** — aucune lecture d'env à l'évaluation du module (`instance` déclarée `let` sans init, `stripe.ts:6`) : `next build` et `npm test` passent sans `.env` ni `STRIPE_*` (règle AGENTS.md, commentaire `stripe.ts:3-5` explicite et exact) ; seule variable lue : `STRIPE_SECRET_KEY` (0 autre `process.env`, 0 `client_id` — isolation par infrastructure respectée).
- **Fail-closed ✓** — clé absente → `throw` (`stripe.ts:15-16`) ; absorption vérifiée sur **6/6 appelants** (4 gardes `stripeConfigure()` + 2 `try/catch`) → aucun chemin où le throw devient un 500 framework aujourd'hui ; côté webhook, toute erreur non-signature est reclassée en 500 générique sans détail (`webhook/route.ts:166-169`).
- **Secrets ✓** — **0 `console.*`** dans le fichier ; la valeur de la clé n'apparaît dans aucune erreur (seul le **nom** de la variable, `stripe.ts:16`) ; ce message ne sort jamais tel quel aux clients (webhook → « Erreur webhook Stripe », `commandes/[id]` → 409 générique) ; `.env.example:71-78` documente les 4 variables, compose prod les injecte avec défauts `:-` (repli silencieux).
- **Conventions AGENTS.md ✓** — commentaires et message d'erreur **français** ; TS strict (`instance: Stripe | undefined`, aucun `any`) ; aucun code commenté en anglais ; pattern lazy identique à celui de `src/db/index.ts` (référence citée dans le commentaire d'en-tête) ; aucun test npm exécuté, aucune écriture.
- **Cohérence appelants ✓** — les 3 routes « paiement » (cotisations, renouveler, store) vérifient `stripeConfigure()` **avant** tout appel et recalculent les montants **côté serveur** (jamais depuis le corps, `paiement:65`, `renouveler:55`) ; la confirmation de paiement passe exclusivement par le webhook signé (`constructEvent`, HMAC, `request.text()` brut) — jamais par la lib.

**Recommandation COORD1 (aucune action exécutée)** : (a) constat 1 = 2 correctifs de 1 ligne (`trim` dans `stripeConfigure()` + `secret()` sur `STRIPE_SECRET_KEY`) livrables sous GO, sans arbitrage métier ; (b) constat 2 à trancher avec les routes F5/y9ra P2-2 (même task « robustesse des appels Stripe ») ; (c) constats 3-5 = dette de design/test livrables sous GO ; R1-R9 = déjà suivis, ne pas re-auditer ce fichier avant correction de R1/R4.

**Sans GO COORD1 : aucune modification appliquée** (constats 1-5 = recommandations uniquement ; aucun `.ts` touché, aucun commit, aucune commande `npm`, aucune question posée ; seule cette section 20 a été ajoutée au rapport).

## Audit P1 — périmètre libre 21

**Cible retenue** : `src/lib/limiteur-api-publique.ts` (296 lignes — limiteur de débit dédié `verifierDebit`/`verifierDebitProbleme`, extraction de clé `ipCliente`/`clientIdDeRequete`, lecture bornée `lireCorpsJson`). **Bilan : 0 P1 / 2 P2 / 7 P3.**

**Séquençage de la liste imposée (scan `docs/lock-*.md` statut + titres des sections 1-20, effectué avant choix)** :

| #   | Cible                              | Décision                                                      | Preuve                                                                                                                                                                                                                                                                                |
| --- | ---------------------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `src/app/api/billets/route.ts`     | **écartée — déjà audité** (lock libéré, mais 4 audits livrés) | `lock-audit-3ouu-billets-route.md:8` « statut: libéré » ; audits livrés : `coord-20261230-004111-3ouu-report.md:1500` « Audit 23 », redo `coord-3ouu-redo-audit-23-billets.md`, `coord-coord-20261230-002801-v8pj…7k2m-report.md:250` « Audit 21 », `coord-audit-billets-20261230.md` |
| 2   | `src/app/api/artistes/route.ts`    | **écartée — déjà audité**                                     | `lock-audit-c411-artistes-route.md:7` « statut : libéré — audit P1 livré (…c411-report.md, section VAGUE 4) »                                                                                                                                                                         |
| 3   | `src/app/api/dashboard/route.ts`   | **écartée — n'existe pas**                                    | glob `src/app/api/**/route.ts` + `src/**/dashboard/**` → 0 fichier                                                                                                                                                                                                                    |
| 4   | `src/app/api/plafonds/route.ts`    | **écartée — n'existe pas**                                    | glob `src/**/plafonds/**` → 0 fichier ; `src/lib/plafonds.ts` déjà signalé inexistant (section 15)                                                                                                                                                                                    |
| 5   | `src/lib/limiteur-api-publique.ts` | **RETENUE — locks libérés, jamais cible principale**          | détail ci-dessous                                                                                                                                                                                                                                                                     |
| 6   | `src/lib/universign.ts`            | écartée — déjà audité (locks libérés)                         | `lock-t050:7` « statut: libéré » ; `lock-t051:7` « libéré (finalisé) » ; audit dédié `coord-a7f3-slot8-audit-universign.md:1` « Audit de régression lecture seule — `src/lib/universign.ts` »                                                                                         |
| 7   | `src/lib/modules-client.ts`        | écartée — déjà audité (locks libérés)                         | `lock-t035:9` « libéré (tâche FAIT prouvée…) » ; `lock-audit-modules-client-postfix.md:9` « libéré — audit P1 livré » ; audits RIAT (`…RIAT-report.md:48` « Audit P1 #2 ») + s52k (`…s52k-report.md:50`)                                                                              |

**Vérification de lock sur la cible retenue (re-scan) → tous libérés, 0 lock `locké` en périmètre principal** : `lock-t048e-limiteur-api-publique.md:8,11,12` (« libéré (nettoyage RSI vague 3) » / « T-048e FAIT, commits 5ba1d86 + 5989f57 ») ; `lock-t048e-api-publique-ratelimit.md:8,11` (« annulé » — doublon arbitré) ; `lock-t048e-p21-post-ecriture.md:8` (« libere (P2-1 FAIT…) ») ; `lock-t052-plafond-ecriture-api-publique.md:9` (« libéré — T-052 FAIT (commit fae08ea) »). Contrôle croisé : le seul autre lock citant le fichier (`lock-audit-c411-sweep-fetch-timeout.md:17`, « Hors périmètre ») est `libéré` (`:10`) ; locks `locké` au dernier scan connu (t048g-openreplay, t024-limiteur, t025, 4b17-materiel-id, 4035-stripe-lib, hdz4-push — cf. `lock-t052:14`) ne couvrent pas la cible. Sections 1-20 du rapport : le fichier n'est jamais qu'en **contexte de lecture** (section 13) → section 21 non dédoublonnée. Aucune zone interdite (LOT30/RGPD) ouverte.

**Contexte de lecture** : `limiteur-api-publique.ts` (intégral), `limiteur-api-publique.test.ts` (485 l., ~30 cas), les 11 routes `src/app/api/public/**` (greps `verifierDebit(` / `verifierDebitProbleme(` + lectures `billets`, `v1/billets:85-109`, `v1/evenements:86-105`, `v1/demandes-amelioration:1-40`, `demandes-amelioration:27-40`), `src/lib/validation.ts` (`validerCorps`), `docs/lock-t052-plafond-ecriture-api-publique.md:7` (périmètre T-052), audits antérieurs (`coord-a7f3-slot4-audit-public-routes.md`, `coord-audit-api-publique-v1.md`, `coord-t048h-audit-report.md`). Scans : grep `console\.` (0 dans le code), grep `lireCorpsJson|lireTexteBorne|413` sur `src/**/*.test.ts`, grep `verifierDebit(` sur `src/app/api/public/`. **Aucun `.ts` modifié, aucun commit, aucune commande `npm`/`npx`, aucune question posée** (audit lecture seule).

### Constats numérotés

1. **[P2] clientId non signé + compteur toujours consommé même sur refus IP → DoS ciblé par clientId et destruction de l'état de débit**
   - Preuve : `clientIdDeRequete` décode le segment sans vérifier la signature (`limiteur-api-publique.ts:132-154` — « SANS vérification de signature », documenté) ; `verifierDebit` exécute `consommer(...|client:…)` **même quand `okIp === false`** (`:181-186` — aucun `if (okIp)` autour) ; et `consommer` réinsère/rafraîchit la clé **avant** le refus (`:74-77` + `:89` delete/set, `return false` seulement à `:97`) et, à `MAX_CLES_DEBIT` plein, évince la clé la moins récemment vue (`:79-86`).
   - Impacts : (a) **DoS ciblé** — un attaquant qui connaît un `clientId` (token lisible base64url, `clientId` aussi transmis en query string par `licence/verifier`) envoie un jeton **forgé** : ses ~30 requêtes/minute remplissent la fenêtre `…|client:<victime>`, et ses requêtes continues (même refusées en 429) la **maintiennent pleine** en réinjectant à chaque expiration → la victime est 429-permanente sur la route ; (b) **destruction LRU** — 10 000 jetons forgés remplissent la map, puis chaque clientId forgé évince la clé légitime la plus ancienne (la clé IP de l'attaquant, rafraîchie à chaque requête, survit) → remise à zéro des fenêtres des autres IP ; (c) avec un botnet, la remise à zéro des compteurs IP des paires **neutralise le plafond distribué** — la classe P1-C12/T-048e que ce fichier devait fermer.
   - Recommandation : n'exécuter le compteur `clientId` que si `okIp` est vrai **et** si la signature du jeton est vérifiée (ou supprimer la couche clientId non signée) ; ne jamais muter un compteur sur un refus (« pas d'écriture d'état après 429 »).

2. **[P2] `lireCorpsJson` / `lireTexteBorne` (60 lignes, cœur du fix bornage P1-C15) : 0 test**
   - Preuve : imports du fichier de test `limiteur-api-publique.test.ts:3-14` — ni `lireCorpsJson` ni `lireTexteBorne` ; grep `lireCorpsJson|lireTexteBorne|Corps trop volumineux` sur `src/**/*.test.ts` → **0 hit** ; le seul `413` testé est un autre code (`webhooks/universign/route.test.ts:96,108`) et le seul « Corps JSON invalide » est un parseur inline d'une autre route (`store/modules/[slug]/activer/route.ts:46`).
   - Impacts : non couverts — 413 sur `content-length` mensonger (`:255-259`), 413 chunked avec annulation du flux (`:270-276`), 400 JSON invalide (`:291-295`), corps absent → `""` → 400 (`:260-261`). Une régression de borne (suppression du cancel, boucle infinie sur flux malformé) passerait la CI verte. Même famille que `c411` P2-2 (modules argent/sécurité sans test) appliquée ici à un module de sécurité.
   - Recommandation : 5-6 cas purs (pattern AGENTS : `Request` + `ReadableStream`, `vi.stubEnv` inutile) dans `limiteur-api-publique.test.ts`.

3. **[P3] Lectures v0/v1 non cumulées : plafond IP doublé sur les GET** — v0 `public:lieux:lecture` (`public/lieux/route.ts:10`) vs v1 `public:v1:lieux:lecture` (`v1/lieux/route.ts:31`), idem contacts/billets/evenements → 120 + 120 = **240 req/min/IP** au lieu de 120. Les **écritures** sont correctement cumulées (clés canoniques partagées `public:billets:ecriture` v0 `billets/route.ts:30-34` et v1 `v1/billets/route.ts:93-97`, + le test `:414-427`) ; or `lock-t052:7` inscrit « cumul quotas v0/v1 (`public:v1:*`) » dans le périmètre → écart possible à trancher (soit intention « versions séparées en lecture », soit clé à unifier).

4. **[P3] `retry-after` = fenêtre entière constante, pas le délai réel** — `Math.ceil(config.fenetreMs / 1000)` (`:193`) au lieu du temps d'expiration du plus ancien horodatage : un client dont la fenêtre se vide dans 2 s attend 60 s (sur-attente ; sous-estimation impossible → sûr, donc P3).

5. **[P3] `entree.fenetreMs` figé à la première création de la clé** — `:87` ne l'écrit que pour les clés neuves alors que `maxRequetes` est relu à chaque appel (`:97`) : si la config d'une clé existante change (seuils rendus configurables), expiration et seuil divergent. Aujourd'hui chaque `cle` n'est appelée qu'avec une config unique (vérifié sur les 16 sites) → non exploitable, dette.

6. **[P3] Seau unique `"inconnue"` + docstring contraire au comportement** — `:123` replie sur une clé partagée ; le commentaire `:115-116` promet « ne jamais bloquer faute d'IP identifiable » alors que le test `:231-247` montre bien un 429 commun : si un chemin arrive sans `XFF`/`X-Real-IP` (proxy mal configuré), **tous** les clients cumulent dans le même compteur → 429 collatéraux de masse. Derrière Traefik les en-têtes existent → P3.

7. **[P3] `nettoyer()` O(n) sur 10 000 clés à chaque nouvelle clé une fois le plafond atteint** — `:79-80` : sous charge de remplissage (cf. constat 1), coût CPU par requête neuve multiplié — facteur d'amplification de l'attaque.

8. **[P3] 431 en `application/json` `{error}` même sur les routes v1 RFC 7807** — `:174-178` non converti par `verifierDebitProbleme` (`:211` ne traite que le 429), assumé par docstring `:203-204` et test `:473-483` → contrat d'erreur hétérogène pour un client v1 (toutes les autres erreurs v1 sont `problem+json`).

9. **[P3] 413 `content-length` renvoyé sans drain ni `cancel()` du corps** — `:255-259` sort avant d'ouvrir le lecteur : un client qui annonce 1 Go puis envoie sans fin laisse le corps non consommé (connexion tenue jusqu'au timeout serveur sous attaque) ; le chemin chunked annule proprement (`:270-276`), pas celui-ci.

### Recoupements (déjà documentés, non recomptés)

- **XFF spoofable → clé IP maîtrisée par l'attaquant** (première valeur prise telle quelle, `:118-122`) : **`coord-a7f3-slot4-audit-public-routes.md:77`** (« contournement total du plafond par IP ») — toujours présent, non corrigé ici.
- **Compteurs en mémoire non partagés / perdus au redémarrage** : documenté dans le fichier (`:8-12`), `a7f3-slot4` P3-4 — toujours présent.
- **Débit en 1re ligne avant auth + clé jamais journalisée + formats d'erreur** : `a7f3-slot4:128,91` — reconfirmés ci-dessous, non recomptés.

### Points conformes (critères de la mission — vérifiés)

- **Débit en tête, avant toute auth ✓** — `verifierDebit` en première instruction sur les 16 sites `src/app/api/public/**` (ex. `billets/route.ts:15-19` puis `verifierDroitApiPublique` ; `v1/billets/route.ts:93-101` puis `verifierDroitApiV1`), conforme au docstring `:156-158` (protège la vérification Ed25519 elle-même).
- **`validerCorps` zod systématique après lecture de corps ✓** — `billets/route.ts:40-51` (`lireCorpsJson` → `validerCorps(billetSchema…)` → 400 `{ error }`), idem `v1/billets:103-109`, `v1/demandes-amelioration:29-38` ; 0 `request.json()` nu dans les routes spot-checkées.
- **Erreurs JSON `{ error }` ✓** — 431 `:174-177`, 429 `:189-195`, 400/413 via `LectureCorps.statut` (`:288-295`) ; variante v1 `problem+json` `:214-227` avec `retry-after` conservé (`:213,226`).
- **Aucune fuite d'info ✓** — **0 `console.*`** dans le code (grep → 1 hit = le commentaire `:15`) ; clé IP/clientId ni journalisée ni renvoyée (429 générique `:190`, message identique pour IP et clientId) ; `clientIdDeRequete` échappe silencieusement les jetons malformés (`:150-152`).
- **Bornage d'entrée ✓** — 431 avant tout consommement (test `:288-298` : « le refus précède tout consommement ») ; corps borné **avant** parse, chunked interrompu dès le dépassement avec `lecteur.cancel()` (`:270-276`) ; mémoire des compteurs bornée (`MAX_CLES_DEBIT`, purge `:53-63`).
- **Conventions AGENTS.md ✓** — commentaires et messages **français** ; TS strict (payload `unknown` puis narrow `:142-148`, aucun `any`) ; logique pure testable avec horodatage injectable (`maintenant: number = Date.now()`, `:71`) + `reinitialiserDebit()` ; tests unitaires colocalisés, aucun accès DB.
- **Tests du débit ✓** — ~30 cas dont quota 120/30, isolation de clés, fenêtre glissante (fake timers), XFF/x-real-ip/priorité, 429 + `retry-after`, jetons malformés, RFC 7807 — pattern attendu par AGENTS.md (sauf le constat 2).

**Recommandation COORD1 (aucune action exécutée)** : (a) constat 1 = correctif de 2 lignes (`if (okIp)` avant le compteur clientId + décision sur la signature) livrable sous GO, **prioritaire** — c'est le seul constat qui re-crée une brèche sur la protection T-048e/T-052 ; (b) constat 2 = ajout de tests pur sous GO (pas d'arbitrage) ; (c) constat 3 à trancher avec T-052 (cumul lecture v0/v1 voulu ou non) ; (d) constats 4-9 = dette mineure, ne pas re-auditer ce fichier avant correction du constat 1.

**Sans GO COORD1 : aucune modification appliquée** (constats 1-9 = recommandations uniquement ; aucun `.ts` touché, aucun commit, aucune commande `npm`, aucune question posée ; seule cette section 21 a été ajoutée au rapport).

---

## Audit P1 — périmètre libre 22

### Choix de cible (candidats de la consigne vérifiés dans l'ordre, 6/6 écartés)

| #   | Candidat                                      | Vérification                                                                                                                                                                                                                                                                             | Verdict                                       |
| --- | --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| 1   | `src/lib/universign.ts`                       | `lock-t050-universign-timeout.md:7` → `statut: libéré` ; `lock-t051-universign.md:7` → `statut : libéré (finalisé)` — **mais déjà audité** : `coord-coord-20261230-205000-rsi1-report.md:49-54` « Slot 7 — `src/lib/universign.ts` … ✅ livré » (P1 timeout confirmé + P2 fuite réponse) | **Écarté — déjà audité** (locks bien libérés) |
| 2   | `src/lib/modules-client.ts`                   | `lock-t035-modules-client.md:9` → `statut : libéré (tâche FAIT prouvée…)` — **mais déjà audité** : `coord-coord-20261229-235032-RIAT-report.md:48` « Audit P1 lecture seule #2 » et `coord-coord-20261230-024925-m3r9-report.md:92` « Audit P1 — `src/lib/modules-client.ts` »           | **Écarté — déjà audité** (lock bien libéré)   |
| 3   | `src/lib/brevo-quota.ts` (§9)                 | Section 9 du présent rapport déjà consacrée à ce fichier ; **et** lock **ré-acquis** : `lock-audit-hdz4-brevo.md:13-14` → `statut : locké` (périmètre `brevo-quota.ts` + `notification-feedback.ts`, créé 2026-12-30T23:19:26+01:00)                                                     | **Écarté — déjà audité + maintenant locké**   |
| 4   | `src/app/api/notifications/feedback/route.ts` | `glob src/app/api/notifications/**` → **0 fichier** (aucun dossier `notifications` sous `src/app/api/`) ; le flux de feedback réel est `src/components/bouton-feedback.tsx:34` → `POST /api/public/demandes-amelioration` (déjà audité, sections 1/13)                                   | **Écarté — introuvable**                      |
| 5   | `src/app/api/parametres/route.ts`             | `glob src/app/api/parametres*/**` → **3 fichiers seulement** : `parametres-financiers/route.ts`, `parametres-api/cles/route.ts`, `parametres-api/cles/[id]/route.ts` — aucun `parametres/route.ts`                                                                                       | **Écarté — introuvable**                      |
| 6   | `src/lib/csv.ts` (§5)                         | Section 5 du présent rapport déjà consacrée à ce fichier ; `lock-audit-lib-csv.md:8-9` → `libéré — audit P1 livré`                                                                                                                                                                       | **Écarté — déjà audité**                      |

**Repli retenu** : `src/components/chatter/chatter.tsx` (201 lignes — composant client du fil d'activité/mentions, monté sur les fiches `evenements/[id]`, `artistes/[id]`, `adherents/[id]`, `paiements/[id]`, `contacts/[id]`).

- **Vérification de lock (re-scan `docs/lock-*.md`, effectué avant rédaction)** : grep `chatter` sur tous les locks → 6 fichiers, **tous `libéré`** et **tous sur d'autres périmètres** : `lock-audit-23vr-chatter.md:4` (cible `src/lib/chatter.ts`), `lock-audit-c411-chatter-mentions.md`, `lock-audit-c411-chatter-stockage.md` (lib `chatter-stockage.ts`), `lock-audit-hdz4-chatter-mentions-lu.md`, + 2 mentions de locks `libéré` dans d'autres fichiers. **0 lock (actif ou libéré) ne cite `src/components/chatter/chatter.tsx`** → cible libre.
- **Vérification « déjà audité »** : 6 587 titres de section balayés dans `docs/**/*.md` → **0 titre** ne cite `chatter.tsx` ni `components/chatter` ; balayage du **corps** de tous les `docs/*.md` → **0 occurrence** de `chatter/chatter.tsx`. Seule mention voisine : `coord-coord-20261230-161304-23VR-report.md:536` signale un commentaire obsolète pointant `components/chatter/editeur-message.tsx` (**inexistant**) — le fichier réel n'a donc **jamais été ouvert** par un audit.
- **Zones interdites respectées** : ni `contacts/`, ni `documents/[id]/`, ni LOT30 (`prospection/`, `support/`, `vitrine-informations/`, `webhooks/abonnements/`, `webhooks/universign/`) — le composant vit dans `src/components/chatter/` ; les pages qui le montent n'ont été repérées que par **grep d'imports** (1 ligne chacune), **aucune page de la zone contacts/[id]/ n'a été ouverte**.
- **Contexte de lecture** : le composant intégral ; `src/lib/chatter.ts` (76 l. — `CHATTER_ENTITES`, `MENTION_REGEX`, `segmenterCorpsMessage`, `jetonMention`) ; `src/app/api/chatter/route.ts` (159 l. — GET/POST + `lireEtVerifierEntite`) ; `src/app/api/chatter/[id]/pieces-jointes/route.ts` (87 l.) ; `src/app/api/utilisateurs/mentionnables/route.ts` (24 l.) ; `src/lib/chatter-stockage.ts:7-15` ; `src/lib/validation.ts:116-118` (`chatterMessageSchema`) ; `src/lib/chatter.test.ts` (6 tests) ; `src/lib/push.ts:108-112` ; `src/app/api/auth/login/route.ts:78-83` (cookie). Scans : grep `dangerouslySetInnerHTML` sur `src/**/*.tsx` (5 hits, tous hors cible), grep `estLimite|limiteur` dans `src/app/api/chatter/**` (**0**), grep `sameSite` (2 hits), grep locks + titres de section, `git status --porcelain` sur la cible (**vide**). **Aucun `.ts`/`.tsx` modifié, aucun commit, aucune commande `npm`/`npx`, aucune question posée** (audit lecture seule).

**Bilan : 0 P1 / 3 P2 / 6 P3.** Aucune brèche d'autorisation ni de fuite : les 3 routes appelées appliquent bien leurs gardes, le rendu est intégralement échappé par React, et le composant ne lit aucune variable d'env. Les défauts sont de robustesse (échecs réseau/serveur non traités) et d'abus (aucun débit borné sur un chemin qui déclenche des notifications push).

### Constats numérotés

1. **[P2] Échec partiel non traité : message créé mais pièces jointes perdues silencieusement, et retry = doublon**
   - Preuve : `chatter.tsx:96-103` — `POST /api/chatter` **réussit** puis la boucle `:110-117` envoie chaque PJ avec `await fetch(...)` **sans test de `reponse.ok` ni `catch`** (le `try` du `:95` n'a qu'un `finally`, `:122-124`). Si un upload échoue (réseau coupé, 400 « Format non supporté » `pieces-jointes/route.ts:48-53`, 400 taille > 10 Mo `:55-62`, 403), **aucun état d'erreur n'est posé** (`setErreur` jamais appelé sur ce chemin) et `setCorps("")`/`setFichiers([])` (`:119-121`) **ne s'exécutent pas** si l'exception traverse le `finally` → l'utilisateur voit son texte toujours là, reclique « Envoyer » → **second message créé** (le POST n'a aucune idempotence) alors que le premier est déjà en base sans ses PJ.
   - Impact : perte silencieuse de justificatifs + doublon de messages dans le fil d'activité, sans aucune trace d'erreur pour l'utilisateur ni pour l'audit serveur. Recommandation (sous GO) : `if (!reponse.ok) throw` + `catch` posant `setErreur` avec le message serveur, et n'effacer le composer qu'après vérification du succès de **tous** les uploads (ou téléverser avant création, ou compenser).
2. **[P2] GET du fil sans aucune gestion d'erreur → « Chargement… » indéfini + rejet non attrapé**
   - Preuve : `chatter.tsx:45-52` — `if (reponse.ok) { setMessages(...) }` : sur **401/403/500** (rôle sans droit `lecture` sur la table, session expirée, panne DB) `messages` reste `null` → `:140` affiche `<li>Chargement…</li>` **à jamais**, sans message d'erreur ni état « vide ». Le `fetch` lui-même n'est enveloppé dans aucun `try/catch` (`:46`, appelé depuis le `useEffect` `:54-55`) → **unhandled rejection** en cas de coupure réseau ; idem pour `mentionnables` (`:56-58` : `r.ok ? r.json() : []` gère le statut mais pas le rejet).
   - Impact : dégradation non propre au sens D13 — l'utilisateur est bloqué sur un chargement perpétuel qui masque la cause réelle (403 = pas le droit, très fréquent : `pilotage`/`mc` sur certaines tables) ; le composant ne distingue jamais « vide » de « erreur ». Recommandation : état `erreur` réutilisé sur le GET + `catch` + affichage d'un repli explicite.
3. **[P2] Aucun débit borné sur un chemin qui écrit en base **et** déclenche des notifications push, côté client comme côté serveur**
   - Preuve : grep `estLimite|limiteur` dans `src/app/api/chatter/**` → **0 occurrence** (les routes sont les seules du domaine à n'appeler ni `verifierDebit` ni `estLimite`) ; le composant ne pose aucune borne non plus — bouton simplement désactivé pendant l'envoi (`:213` `disabled={envoiEnCours || !corps.trim()}`), et la boucle `:110-117` envoie autant de `fetch` qu'il y a de fichiers sélectionnés (`multiple` sans limite, `:208`). Chaque POST déclenche `notifierMention` par mention (`chatter/route.ts:115-125` → `push.ts:108-112`), soit 1 push par utilisateur mentionné **par requête**.
   - Impact : un compte authentifié le moindre droit `ecriture` sur l'une des 5 tables peut : (a) faire grossir `chatter_messages` sans cadence, (b) **noyer les notifications push** des collègues en enchaînant des messages avec mentions (amplification : N messages × M mentions → N×M push), d'autant que le jeton de mention est saisissable à la main (constat 5). Recommandation : `estLimite` sur `POST /api/chatter` et sur l'upload (modèle `login/route.ts`), + plafond de fichiers par message. _Antériorité : `r9en` P1-5 énumère les routes sans limiteur mais **ne cite pas chatter** — à confirmer comme nouveau._
4. **[P3] Message d'erreur serveur avalé : 400 (validation), 403 (droit) et 500 indistinguables**
   - Preuve : `chatter.tsx:104-106` — `setErreur("Impossible d'envoyer le message.")` **sans lire le corps** de la réponse, alors que le serveur renvoie des causes précises (`chatter/route.ts:76-78` `validation.erreur` « Le message est requis »/5000 max, `:87` « Fiche introuvable », `verifierDroit` → 403 `Non autorisé`).
   - Impact : un dépassement des 5000 caractères (`validation.ts:117`) ou un droit manquant produit exactement le même libellé qu'une panne réseau → diagnostic utilisateur impossible, et le 403 (« vous n'avez pas le droit sur cette fiche ») est masqué. Recommandation : afficher `reponse` du corps en cas de `content-type: application/json`, en tronquant à ~200 caractères.
5. **[P3] Le jeton de mention est saisissable à la main, contrairement à l'invariant écrit dans le code**
   - Preuve : `chatter.ts:28-33` affirme « l'éditeur insère le jeton … **jamais saisi à la main** » ; or le `<textarea>` accepte tout texte (`chatter.tsx:182-190`) et le POST transmet `corps` brut (`:101`) — un utilisateur peut taper `@[Président](<uuid quelconque>)`. Côté serveur, `extraireIdsMentionnes` (`chatter.ts:40-46`) n'exige que le motif → mention + push créés pour **n'importe quel id existant** (même inactif, même sans droit sur la fiche), et l'affichage (`chatter.tsx:150-158`) rend `segment.nomAffiche` **texte libre** → **spoofing d'apparence** : le fil affiche « @Président » alors que la notification part ailleurs.
   - Impact : confusion d'attribution dans un fil interne + notification non sollicitée ; pas d'injection (React échappe le segment, aucun `dangerouslySetInnerHTML` — voir points conformes). Recommandation (sous GO) : valider le jeton côté serveur (`z.string().uuid()` + `estAutorise(u.role, table, "lecture")` avant insertion) — **recoupe `23VR` P2-2 (regex `([0-9a-f-]{36})` → `22P02`) et P2-3 (scoping des mentions non revérifié)**, non recomptés ici ; côté client, le constat n'est que l'écart commentaire/réalité + le spoofing d'affichage.
6. **[P3] Aucun `AbortController` ni nettoyage dans le `useEffect` → fil périmé possible**
   - Preuve : `chatter.tsx:54-59` — ni `signal`, ni fonction de retour de cleanup ; le composant étant monté sur une fiche `entiteId` variable, une navigation rapide (retour arrière, changement de fiche) laisse deux `chargerFil()` en vol : la réponse **la plus lente écrase la plus récente** (`setMessages` sans garde d'ordre) et un `setMessages` peut survenir **après démontage**.
   - Impact : affichage du fil d'une autre fiche sur la fiche courante (confusion de données interne, même périmètre de droits) — pas de fuite hors portefeuille puisque chaque GET est déjà autorisé. Recommandation : `AbortController` + cancellation dans le cleanup, et `if (!annule) setMessages(...)`.
7. **[P3] Fichiers multiples sans borne côté client (le serveur borne la taille par fichier, pas le nombre)**
   - Preuve : `chatter.tsx:205-210` — `<input … multiple>` sans limite de sélection ni contrôle de `fichier.size` avant envoi ; `chatter/[id]/pieces-jointes/route.ts:47-62` valide le MIME et `TAILLE_MAX_OCTETS = 10 Mo` (`chatter-stockage.ts:15`) **par fichier**, mais **aucun plafond de nombre** de PJ par message n'existe (ni dans la route, ni dans le schéma).
   - Impact : sélection de 500 fichiers × 10 Mo = 500 requêtes séquentielles (5 Go potentiellement écrits sur `stockage/chatter/`) à partir d'un simple `<input>` — borne de ressource manquante, pas de sécurité directe. Recommandation : limite côté client (ex. 10) **et** comptage serveur avant écriture.
8. **[P3] Délimiteur de suggestion incomplet**
   - Preuve : `chatter.tsx:71` — `/[\s[\](]/.test(requete)` annule la suggestion sur espace/`[`/`]`/`(` mais **pas sur `)`** (ni `,`) : après `@Jean)`, la liste de suggestions reste active dans un contexte qui n'est plus une mention.
   - Impact : cosmétique/UX uniquement. Recommandation : ajouter `)` et `,` à la classe, ou exiger `^[\p{L}\d_.-]*$` (borné en longueur).
9. **[P3] Rendu de dates/tailles sans garde**
   - Preuve : `chatter.tsx:147` — `new Date(message.createdAt).toLocaleString("fr-FR")` sans contrôle de validité → « Invalid Date » affiché si le créneau est absent ou malformé ; `:171` — `Math.round(piece.tailleOctets / 1024)` → « 0 Ko » pour tout fichier < 512 o.
   - Impact : présentation seule. Recommandation : `Number.isNaN(date.getTime()) ? "—" : …` et affichage en octets sous 1 Ko.

### Points conformes (critères de la mission — vérifiés)

- **Auth/droits : aucune décision d'autorisation dans le composant, et c'est le bon choix ✓** — le composant n'importe ni `verifierDroit` ni `estRole` et ne teste aucun rôle ad hoc (conforme AGENTS.md : « ne pas coder de vérification de rôle ad hoc ») ; les 3 routes appelées portent bien leur garde : `GET/POST /api/chatter` → `lireEtVerifierEntite` qui appelle `verifierDroit(request, tableDroitPour(entiteType), droit)` (`chatter/route.ts:153`, 401/403 retournés tels quels), upload → `verifierDroit(…, "ecriture")` (`pieces-jointes/route.ts:34-39`), `mentionnables` → `obtenirSession` + 401 (`mentionnables/route.ts:13-16`, **liste minimale id+nom, actifs hors `editeur`** — `:18-21`, aucun e-mail/role fuité). Le droit d'écriture n'est jamais pré-supposé côté client : un rôle lecture seule reçoit un 403 serveur (masqué par le constat 4, mais **bloqué**).
- **Validation ✓** — corps validé côté serveur par `chatterMessageSchema` (`validation.ts:116-118` : `trim`, `min(1)`, `max(5000)`) via `validerCorps` → **400 `{ error }`** (`chatter/route.ts:75-78`) ; côté client, garde minimale `!corps.trim()` + bouton désactivé (`:91`, `:213`) — défense en profondeur suffisante pour un champ borné serveur ; upload : MIME **et** taille revalidés serveur malgré l'`accept` client contournable (`:47-62`).
- **Fuites d'informations ✓** — messages d'erreur **génériques** côté client (le défaut est l'inverse : trop générique, constat 4) ; **0 `console.*`**, **0 variable d'env**, **0 secret** dans le fichier ; l'unique endpoint secondaire ne renvoie que `{id, nom}` ; le POST `chatter` ne retourne que la ligne créée (`route.ts:129`, colonnes sans donnée sensible).
- **Injection XSS : aucun vecteur ✓** — grep `dangerouslySetInnerHTML` sur `src/**/*.tsx` → 5 hits, **tous hors cible** (vitrine, store/charte, pages-publiques — domaines déjà couverts) ; ici les segments `texte`/`mention` sont rendus en **enfants JSX** (`chatter.tsx:150-158`), donc échappés par React, y compris `nomAffiche` issu du texte libre (constat 5 = spoofing d'affichage, **pas** d'exécution) ; le lien PJ (`:164-169`) est construit sur `piece.id` fourni par le serveur (UUID), avec `rel="noreferrer"` ; aucune URL ni `src` dérivée d'une saisie utilisateur.
- **Dégradation si variable absente ✓ (N/A par conception)** — **0 `process.env`** dans le composant : impossible de lever une exception sur configuration absente (D13) ; le seul maillon dépendant d'une env est serveur et dégrade proprement : `notifierMention` → `if (!sAssurerVapidConfigure()) return;` (`push.ts:112`, VAPID absent = silence documenté) → le fil reste fonctionnel sans push.
- **CSRF ✓** — cookie `session` en `sameSite: "lax"` (`login/route.ts:81`, `httpOnly` `:79`) : un POST cross-site part **sans cookie** → 401 ; les envois du composant sont same-origin en JSON/multipart avec `Content-Type` explicite (preflight si cross-origin).
- **Conventions AGENTS.md ✓** — commentaires et libellés **français** ; `"use client"` explicite ; **aucun filtre `client_id`** (isolation par infrastructure préservée) ; aucun `any` (types locaux `Message`/`Mentionnable`/`PieceJointe`, `chatter.tsx:10-21`) ; **absence de test = conforme** (« pas de tests React » — la logique pure testable vit dans `src/lib/chatter.ts` et son colocalisé `chatter.test.ts`, 6 tests : entités, extraction et découpe des mentions) ; `git status` propre sur la cible.

### Recoupements (déjà documentés, non recomptés)

- **[P2] Regex de mention laxiste `([0-9a-f-]{36})` → `22P02` après insertion** — `23VR-report.md:517` (P2-2) ; ici constaté seulement comme _précondition_ du constat 5 (le composant laisse saisir le jeton).
- **[P2] Scoping des mentions non revérifié (fuite de périmètre RGPD dans les push)** — `23VR-report.md:518` (P2-3) ; le constat 5 ci-dessus n'ajoute que l'angle client (écart commentaire/réalité + spoofing d'affichage).
- **[P3] GET `/api/chatter` non paginé + `POST` sans idempotence** — `r9en-report.md:743` (P1-8 : `returning()` complet, aucun `.limit`) ; le composant consomme ce GET non borné et le rend intégralement (constat 6 en profite).
- **[P3] 404 avant le contrôle de droit sur l'upload PJ** — `m7q9-report.md:763` + `ff3b-report.md:197` (P3-2) ; le constat 1 ne porte que sur l'absence de traitement de la réponse **côté client**.
- **[P3] IDOR cross-portefeuille sur le téléchargement d'une PJ** (`fichier/route.ts:42-45`, contrôle table-wide) — `do0t-report.md:184` ; le composant est le seul consommateur du lien (`chatter.tsx:165`), aucun défaut ajouté ici.

**Recommandation COORD1 (aucune action exécutée)** : (a) constats 1-2 = correctifs UI localisés sous GO (try/catch + `reponse.ok` + état d'erreur sur le GET) — dégradation observée aujourd'hui sur toute session expirée ; (b) constat 3 = trancher avec l'inventaire `r9en` P1-5 (ajout de chatter à la file des routes à `estLimite`, GO débit) ; (c) constat 5 = rattacher au chantier mentions de 23VR (Q ouverte côté serveur) plutôt que corriger côté client seul ; (d) constats 6-9 = dette mineure, ne pas re-auditer ce composant avant traitement des constats 1-3.

**Sans GO COORD1 : aucune modification appliquée** (constats 1-9 = recommandations uniquement ; aucun `.ts`/`.tsx` touché, aucun commit, aucune commande `npm`, aucune question posée ; seule cette section 22 a été ajoutée au rapport).
