# Audit P1 LECTURE SEULE — zone RGPD `src/app/api/contacts/**` (2026-12-30)

**Agent** : subagent reconnaissance (COORD1 → audit P1, lecture seule). **Branche** : `phase-2-conception-design`.
**Aucun fichier `src/` modifié, aucun commit, aucune commande npm.** Seul fichier écrit : ce rapport.

## Étape 0 — Arbre exact, locks, antériorité

**Arbre du périmètre (6 routes, glob exact) :**

| # | Fichier | Méthodes |
|---|---------|----------|
| 1 | `src/app/api/contacts/route.ts` | GET, POST |
| 2 | `src/app/api/contacts/[id]/route.ts` | PATCH, DELETE |
| 3 | `src/app/api/contacts/export/route.ts` | GET |
| 4 | `src/app/api/contacts/import/route.ts` | POST |
| 5 | `src/app/api/contacts/[id]/export/route.ts` | GET |
| 6 | `src/app/api/contacts/[id]/anonymiser/route.ts` | POST |

**Re-scan final `docs/lock-*.md` (91 fichiers volatils — re-scan de clôture) — lock actif = exclusion :**
Locks `statut ≠ libéré` au re-scan final : `lock-audit-3ouu-evenements-route`, `lock-audit-3ouu-documents-route`, `lock-audit-3ouu-billets-route`, `lock-audit-c411-artistes-route`, `lock-audit-c411-adherents-route`, `lock-audit-c411-mouvements-route`, `lock-audit-c411-materiel-route`, `lock-audit-efje-rapprochement-bancaire`, `lock-audit-efje-modeles-questionnaires`, `lock-audit-23vr-creer-editeur`, `lock-t024-limiteur-multi-instance`, `lock-t025-migration-doublon-0022`, `lock-t035-modules-client` (cibles : libs `modules-client`/`limiteur`/`rapprochement-bancaire`, migrations `drizzle/0022_*`, routes artistes/adherents/mouvements/materiel/billets/evenements/documents, `creer-editeur`, modèles questionnaires).
→ **Aucun ne couvre `src/app/api/contacts/**`** (les 19 occurrences de « contacts » dans les locks sont toutes des *exclusions* d'autres audits, ex. `lock-audit-e9ad-anonymisation-contact.md:7,15` qui interdit explicitement la zone). Lock T-004 (`lock-t004-rgpd-ged.md`) : fichier absent = libéré.
→ **Ni STOP ni exclusion : audit poursuivi.**

**Rapport T-004 (`docs/coord-coord-20261230-133014-az2a-report.md:13-94`) :** couvrait `contacts/route.ts`, `contacts/[id]/route.ts`, `contacts/export`, `contacts/import` + `documents/[id]` — bilan 0 P1 / 7 P2 / 13 P3 (constats 1-15 sur contacts). **Non couverts par T-004 : `contacts/[id]/export/route.ts` et `contacts/[id]/anonymiser/route.ts`** → cibles principales de cet audit.

**État des fixes T-004 (vérifié sur le code + git) :** dernier commit touchant `src/app/api/contacts/**` = `b91e184` du **2026-12-29 05:55**, donc *antérieur* à l'audit T-004 (2026-12-30) → **aucun constat T-004 n'a été corrigé en HEAD** : les 15 constats contacts (#1-#15) sont tous re-confirmés ci-dessous (14 ouverts + #10 corrigé mais non commité, cf. INFO fichier 3 ; les 5 constats documents #16-#20 sont hors périmètre ici).

---

## Fichier 5 — `src/app/api/contacts/[id]/anonymiser/route.ts` (**NOUVEAU vs T-004**)

Conforme : `verifierDroit(request, "contacts", "suppression")` en tête (`route.ts:20-21`, admin-only via MATRICE `autorisation.ts:44-47`) ; `idSchema` uuid (`:10,24-30` → 400) — motif déjà cité comme standard projet par e9ad/v0hf ; réponse minimisée sans PII résiduelle (`:50-59`) ; 404 si absent (`:39-41`) ; `enregistrerConsentementEmail` en try/catch non bloquant (`:43-47`) ; catch global `{ error }` 500 sans fuite (`:60-65`). Couvert par `PREFIXES_RBAC` `/api/contacts` (`rbac-middleware.ts:23`, filet POST→`ecriture`, route plus stricte → redondance saine).

- **[P2] (nouveau vs T-004 ; connu de `r3x9-report.md:138`, jamais corrigé)** — `route.ts:33-37` : l'anonymisation RGPD (opération **irréversible** art. 17) est écrite via `db.update(...)` brut, **sans `modifierAvecAudit`/`consignerAudit`** → aucune trace dans `audit_log` (règle interne `audit.ts:17-18`). Un effacement de masse ne serait pas prouvable. → Rec : appeler `consignerAudit(db, request, { action, table: "contacts", entiteId })` **sans jamais passer `avant`** (le PII réapparaîtrait en clair, cf. e9ad R5) ; **étendre `ActionAudit` (`audit.ts:6`)** avec une valeur type `anonymisation` (aujourd'hui limitée à `creation|modification|suppression`).
- **[P3] (nouveau ; connu `r9en-report.md:298`)** — `route.ts:33-37` : aucun `clauseResponsable`/`conditionAcces` sur l'`update` (les autres routes contacts sont scopées, `rls.ts:31-37`). Non exploitable aujourd'hui (`suppression:contacts` = administrateur seul, rôle non filtré) mais incohérence de pattern. → Rec : documenter ou ajouter la condition (nécessite un param `conditionAcces` dans `ecriture-auditee`).
- **[P3] (nouveau)** — `route.ts:60-65` : le `catch` global avale toute erreur DB **sans journalisation** → incident d'effacement invisible (le 500 est propre, mais rien n'est observable). → Rec : `console.error`/sentry sans PII.
- **[P3] (nouveau)** — `src/lib/anonymisation-contact.ts:18-28` : `anonymiserContact()` ne réinitialise **pas `dateConsentement`** (ni `langue`) → horodatage de consentement résiduel post-effacement sur une fiche pseudonymisée (`nom = "Contact anonymisé"`). → Rec : `dateConsentement: null` dans le payload (migration additive) et documenter le sort de `langue`.
- **[INFO]** Idempotence : un 2e POST renvoie à nouveau 200 avec les mêmes champs nuls (la ligne subsiste) → pas de double effet, pas de fuite. GET/PUT/DELETE non exportés → 405 automatique.

## Fichier 6 — `src/app/api/contacts/[id]/export/route.ts` (**NOUVEAU vs T-004**)

Conforme : `verifierDroit(request, "contacts", "lecture")` en tête (`:23-24`) ; lecture **bornée par `contactId`** sur 4 tables (`:38-56`) ; GET seul ; PII complète = objet même de la portabilité art. 20 (`:14-18`).

- **[P2] (nouveau vs T-004)** — `route.ts:26-28` : **`id` jamais validé en UUID** → `eq(contacts.id, id)` sans try/catch → erreur PG `22P02` non couverte (`erreurs-postgres.ts:17-18` ne gère que 23503/23505) → **500 non-JSON** sur `/api/contacts/abc` (conventions AGENTS.md `{ error: string }` non tenues ; confirmé `9310-report.md:66`, `coord-audit-lieux-20261230.md:74` — jamais corrigé ici). → Rec : `idSchema` uuid en tête (motif `anonymiser/route.ts:10,24`).
- **[P2] (nouveau vs T-004 ; miroir du constat 8)** — `route.ts:19-64` : **export de portabilité non journalisé** (aucun `consignerAudit`, aucune trace) — même lacune RGPD que l'export CSV listé, sur une remise complète des données d'une personne. → Rec : tracer l'événement (étendre `ActionAudit`, `audit.ts:6`).
- **[P3] (nouveau vs T-004 ; connu `r9en-report.md:299`, `q4t9-report.md:41`)** — `route.ts:28-36` : la route **charge le contact puis renvoie 403 « Non autorisé »** quand `accesAutorise` refuse (`rls.ts:44-51`) → **oracle d'existence** : un gestionnaire filtré apprend qu'un contact existe et qu'il est assigné à un autre (le pattern `evenements/[id]` en 404 est le bon). → Rec : 404 « Introuvable » (question R69 de r9en toujours ouverte).
- **[P3] (nouveau)** — `route.ts:58-64` : réponse JSON contenant PII **sans `cache-control: no-store`** (contrairement à `export/route.ts:39`) → risque de mise en cache navigateur/proxy d'un export nominatif. → Rec : ajouter l'en-tête.
- **[INFO]** Aucun `try/catch` : au-delà du `22P02`, toute erreur DB remonte hors format JSON.

## Fichier 1 — `src/app/api/contacts/route.ts` (couvert T-004 — **fixes non appliqués**)

Conforme (re-vérifié) : `verifierDroit` GET `:20` / POST `:33` ; `request.json()` try/catch `:36-41` ; `validerCorps(contactSchema)` `:42-45` ; `accepteEmails ?? false` `:64` + `dateConsentement` posé `:74` ; `creerAvecAudit` `:66-76` ; `enregistrerConsentementEmail` `:78` ; `clauseResponsable` `:26` ; 201 `:80`.

- **[P3] T-004 #1 non corrigé** — `route.ts:28` : `limit(500)` sans `limit`/`offset` → troncature silencieuse au-delà de 500 contacts.
- **[P3] T-004 #2 non corrigé** — `route.ts:49-52` : comptage du plafond non scopé par `clauseResponsable` (quota conteneur partagé).
- **[P3] T-004 #3 non corrigé** — `route.ts:47-60` : TOCTOU count → insert (dépassement possible sous concurrence).
- **[P3] (nouveau vs T-004)** — **idempotence POST** : aucune contrainte d'unicité sur `contacts.email` (`schema-metier.ts:97-125`, grep d'index unique dans `drizzle/` → 0 ; `estViolationUniciteEmail` jamais invoqué ici) → un double POST/relance réseau crée un doublon silencieux. → Rec : index unique partiel `lower(email)` (migration additive) ou dédup applicative + 409.

## Fichier 2 — `src/app/api/contacts/[id]/route.ts` (couvert T-004 — **fixes non appliqués**)

Conforme : `verifierDroit` `:17` ; try/catch JSON `:22-27` ; `validerCorps(contactSchema.extend(champVersion))` `:29` ; `modifierAvecAudit` + `clauseResponsable` `:37-56` ; 404/409 `:58-63` ; consentement journalisé si toggle `:65-67` ; DELETE → `supprimerParId` (droit `suppression` en interne, `api.ts:23-24`, 404/409 `:28-37`).

- **[P2] T-004 #4 non corrigé** — `route.ts:50-52` : le PATCH met à jour `accepteEmails` mais **jamais `contacts.dateConsentement`** (ni date du jour au ré-accord, ni `null` au retrait) → colonne de synthèse stale alors que l'historique `consentements` avance.
- **[P2] T-004 #6 non corrigé** — FK `consentements.contact_id → contacts.id` sans `onDelete` (`schema-metier.ts:437-439`) + `supprimerParId` (`api.ts:31-37`) → **409 dès qu'un historique de consentement existe** → le droit à l'effacement physique est inapplicable (à arbitrer avec la route `anonymiser`, seule voie réelle).
- **[P2] (nouveau vs T-004)** — `route.ts:20` + `ecriture-auditee.ts:83` (et `DELETE` → `supprimerAvecAudit:145`) : **`id` de route jamais validé en UUID** → `22P02` → **500 non-JSON** sur `PATCH/DELETE /api/contacts/abc` (même constat que les ~25 routes `[id]`, `9310 P2-1`) ; T-004 avait noté le 404 RLS mais pas ce point. → Rec : `idSchema` en tête des 2 handlers (ou dans `modifierAvecAudit`/`supprimerAvecAudit`).
- **[P3] T-004 #5 non corrigé** — `route.ts:58-60` : contact hors périmètre RLS → 404 (pattern acceptable mais à harmoniser avec le 403 de l'export, cf. B3).
- **[P3] T-004 #7 non corrigé** — `route.ts:29` : `contactSchema` impose `nom` requis → comportement PUT-like (remplacement complet) sur une route PATCH.
- **[P3] (nouveau ; connu `r9en R1`)** — `DELETE` sans `conditionAcces` (`api.ts`/`ecriture-auditee.ts` n'exposent pas ce param) : suppression non scopée RLS (admin-only aujourd'hui).
- **[INFO]** `GET` non exporté → 405 ; double PATCH concurrent géré par `version` (409 `reponseConflitVersion`).
- **[INFO]** Aucun des 6 endpoints n'expose de méthode non prévue (Next 405 automatique sur les méthodes non exportées) ; aucune fuite de PII dans les messages d'erreur (texts en dur, `{ error }`).

## Fichier 3 — `src/app/api/contacts/export/route.ts` (couvert T-004 — **fixes non appliqués**)

Conforme : `verifierDroit` `:11` ; `clauseResponsable` `:23` ; bornage aux 4 colonnes de l'entête `:15-23` ; `cache-control: no-store` `:39`.

- **[P2] T-004 #8 non corrigé** — `route.ts:10-41` : **export CSV de PII (nom, e-mail, téléphone, consentement) sans aucune journalisation** (pas de `consignerAudit` ; `audit.ts:6` n'aurait de toute façon pas de valeur `export`). → Rec : étendre `ActionAudit` puis tracer.
- **[P3] T-004 #9 non corrigé** — `route.ts:15-23` : export de tout le périmètre en une réponse, sans `limit`/streaming (risque mémoire sur gros annuaire).
- **[INFO] T-004 #10 corrigé mais NON COMMITÉ** — l'échappement anti-formule (`= + - @ \t \r`) existe dans le **working tree** de `src/lib/csv.ts:59-91` (+ `csv.test.ts` modifié, `git status` : ` M src/lib/csv.ts`, ` M src/lib/csv.test.ts`) ; **le HEAD (`b4096d3`) ne l'a pas**. → Rec : faire valider/commiter ce fix (appartient à la tâche csv, ne pas y toucher ici).

## Fichier 4 — `src/app/api/contacts/import/route.ts` (couvert T-004 — **fixes non appliqués**)

Conforme : `verifierDroit` **avant lecture du corps** `:29-30` ; 413 double contrôle `content-length` + corps `:32-50` ; corps vide 400 `:51-53` ; `MAX_LIGNES` 1000 `:56-61` ; `contactSchema.safeParse` par ligne `:62-90` ; deux passes `?confirmer=1` `:92-95` ; `creerAvecAudit` par ligne `:99-104` ; consentement journalisé `:105`.

- **[P2] T-004 #11 non corrigé** — `import/route.ts` (grep `evaluerPlafondAnnuaire` → 0 occurrence) : **l'import contourne le plafond d'annuaire** alors que le POST unitaire bloque (`contacts/route.ts:47-60`) → dépassement de quota par lot (1000 lignes/passe). → Rec : appeler `evaluerPlafondAnnuaire` (fail-closed déjà prêt, `annuaire-quota.ts:13-44`) sur le nombre de lignes valides avec e-mail avant la boucle `:97`.
- **[P2] T-004 #12 non corrigé** — `route.ts:99-104` : payload sans **`dateConsentement`** → un import `accepteEmails: true` ne reçoit **aucune date probante** (le POST unitaire la pose, `contacts/route.ts:74`).
- **[P2] (nouveau vs T-004 ; déjà relevé par l'audit csv d'az2a, rapport §csv — non corrigé)** — `route.ts:67-69` : lecture `ligne.accepteemails?.toLowerCase()` (clé **minuscules**) alors que `validerLignesCsv` construit les clés telles quelles (`csv.ts:142-144`, trim sans casse) et que l'entête réelle est `accepteEmails` (doc `:20` et `export/route.ts:8`) → **le round-trip export → import perd silencieusement le consentement** : `accepteEmails` toujours `false` **et** `enregistrerConsentementEmail(cree.id, false)` (`:105`) **journalise un refus que la personne n'a jamais exprimé** (donnée RGPD fausse en base). Fail-closed pour l'e-mailing, mais perte silencieuse de donnée. → Rec : lire `ligne.accepteEmails` (ou normaliser les clés en minuscules dans `validerLignesCsv`) + 1 ligne de test.
- **[P3] T-004 #13 non corrigé** — `route.ts:99-104` : `responsableId` non renseigné → `null` (visible par tous les rôles filtrés), importateur non identifiable sur la ligne.
- **[P3] T-004 #14 non corrigé** — `route.ts:97-107` : boucle sans transaction → échec à mi-parcours = insertion partielle rapportée comme succès partiel (aucun rollback).
- **[P3] T-004 #15 partiellement ouvert** — `route.ts:82-87` : valeurs importées stockées sans assainissement (l'export est désormais protégé par le fix WT, mais la donnée brute reste réinjectable par un autre canal CSV).
- **[P3] (nouveau vs T-004)** — **idempotence** : rejouer `POST …?confirmer=1` (double clic, retry) **re-insère toutes les lignes** (pas d'unicité email, pas de jeton d'import, cf. C4). → Rec : dédup (`email` déjà présent → 409/compteur) ou verrou d'import.
- **[INFO]** Colonnes `siret`/`adresse`/`langue`/`origineImportId` ignorées par le mapping (`:62-90`) — documenté par l'entête attendue, à noter si l'on veut un import « fiche complète ».

## Points conformes transverses (re-vérifiés)

- `verifierDroit` en tête des **6/6** routes (directement ou via `supprimerParId`) ; MATRICE `contacts` deny-by-default, `mc`/`artiste`/`pilotage`/`editeur` exclus (`autorisation.ts:44-47`).
- **`PREFIXES_RBAC` contient `/api/contacts`** (`rbac-middleware.ts:23`) → filet central couvrant **tous les sous-arbres** (`correspond()` prefix, `:73-75`).
- Validation zod systématique (`validerCorps`/`safeParse`), 400 `{ error }` ; `champVersion` sur le PATCH (`validation.ts:15-17`) ; **aucun champ date dans `contactSchema`** → la règle `AAAA-MM-JJ` (`dateSchema`, `validation.ts:7-9`) n'est pas applicable à cette zone (vérifié : 0 `dateSchema` dans les 6 routes).
- Erreurs JSON `{ error }` + codes 400/401/403/404/409/413 partout, **sauf** les chemins `22P02` (B1, D3) et le catch muet de l'anonymisation (A2).
- Consentement RGPD-2 : case non pré-cochée, historique `consentements` append-only (`consentement-email.ts`), dédup `fautIlEnregistrerConsentement`.
- Scoping RLS `clauseResponsable`/`accesAutorise` sur les 4 routes « standard » ; seule exception assumée = anonymisation admin-only.
- **[INFO]** Aucun fix T-004 n'a été appliqué en HEAD (contacts : 14/15 constats encore ouverts, #10 corrigé non commité ; dernier commit `b91e184` = 2026-12-29, antérieur à l'audit du 2026-12-30), et **aucun lock actif ne couvre la zone** (re-scan final ci-dessus) → les constats contacts restants sont tous ré-audités à l'identique ici.

## Constats transverses

- **[P3] (nouveau vs T-004)** — **0 test sur les 6 routes** : aucun `src/app/api/contacts/**/route.test.ts` (13 tests de route existent ailleurs : questionnaires, cles-api, chatter, store). Les libs sont testées (`anonymisation-contact.test.ts`, `annuaire-quota.test.ts`, `csv.test.ts` (WT), `consentement-email.test.ts`, `rls.test.ts`, `autorisation.test.ts`) mais ni le plafond import, ni l'oracle 403, ni le `22P02`, ni l'accepteEmails cassé ne sont couverts. → Rec : logique pure extraite + tests unitaires (pattern AGENTS.md).

---

## Chiffres exacts (global)

- **Routes auditées : 6/6** (4 déjà vus par T-004 + **2 nouveaux** : `[id]/export`, `[id]/anonymiser`).
- **Bilan : 0 P1 / 10 P2 / 18 P3 / 7 INFO** (35 constats).
  - **P2 (10)** : anonymisation non journalisée (A1) ; export portabilité non journalisé (B2) ; `id` non UUID → 500 non-JSON sur `[id]/export` (B1) ; PATCH `dateConsentement` stale (D1=T-004#4) ; DELETE bloqué FK `consentements` (D2=T-004#6) ; `id` non UUID → 500 sur PATCH/DELETE `[id]` (D3) ; export CSV non journalisé (E1=T-004#8) ; import sans plafond (F1=T-004#11) ; import sans `dateConsentement` (F2=T-004#12) ; `accepteEmails` cassé à l'import (F3).
  - **P3 (18)** : A2 catch muet, A3 RLS absent anonymisation, A4 `dateConsentement` résiduelle, B3 oracle 403, B4 pas de `no-store`, C1 GET 500 borné, C2 plafond non scopé, C3 TOCTOU plafond, C4 double POST sans unicité, D4 404 RLS, D5 PATCH PUT-like, D6 DELETE non scopé, E2 export CSV non borné, F4 `responsableId` null, F5 pas de transaction, F6 valeurs non assainies, F7 import rejoué en doublons, T1 0 test de route.
  - **INFO (7)** : idempotence de l'anonymisation OK + GET `[id]`→405 ; `[id]/export` sans `try/catch` ; méthodes non exportées → 405 automatique sans fuite de PII ; fix CSV injection en working tree **non commité** ; import ignore `siret`/`adresse`/`langue`/`origineImportId` ; aucun fix T-004 appliqué (dernier commit contacts `b91e184` = 2026-12-29, antérieur à l'audit) ; aucun lock actif ne couvre la zone.
- **Fixes T-004 appliqués sur contacts : 0/15 en HEAD** (14 constats encore ouverts + #10 corrigé mais **non commité** en working tree ; constats documents #16-#20 non revérifiés ici).
- **Couverture RBAC : 6/6** `verifierDroit` ; **6/6** sous le préfixe `PREFIXES_RBAC` ; **4/6** scoppés RLS ; **0/6** testés.
