# Audit P1 (lecture seule) — `src/app/api/echanges/[id]/route.ts`

- **ID auditeur** : `coord-20261230-014917-e9ad`
- **Lock** : `docs/lock-audit-e9ad-echanges-id-route.md`
- **Date** : 2026-12-30 (ISO début lock : 2026-12-30T14:51:41Z)

## Périmètre

- Cible : `src/app/api/echanges/[id]/route.ts` (GET / PATCH / DELETE).
- Contexte lu : `src/app/api/echanges/route.ts`, `src/lib/validation.ts`, `src/lib/autorisation.ts` (MATRICE `echanges`), `src/lib/ecriture-auditee.ts`, `src/lib/api.ts` (`supprimerParId`), `src/lib/rls.ts`, `src/lib/rbac-middleware.ts` (`PREFIXES_RBAC`), `src/db/schema-metier.ts` (table `echanges`), `src/app/echanges/echange-form.tsx` (client unique), route sœur de comparaison `src/app/api/consentements/[id]/route.ts`.
- Hors périmètre / zones interdites non ouvertes : `src/app/api/contacts/**`, `documents/**`, `prospection/**`, `support/**`, `vitrine-informations/**`, `webhooks/abonnements/**`, `webhooks/universign/**`, `src/lib/jeton-api-publique.ts`.

## Méthode

Lecture seule du code source (aucune exécution, aucun npm, aucun fichier source modifié). Chaque constat est prouvé par `fichier:ligne` + extrait. Les conventions de référence sont `AGENTS.md` (conventions API/autorisation, erreurs `{ error }`) et les routes sœurs déjà auditées (`consentements/[id]`, `mouvements/[id]`).

---

## Constats

### P1

#### P1-1 — Toute édition depuis l'UI échoue en 400 : le client n'envoie jamais `version`
- **Preuve route** : `src/app/api/echanges/[id]/route.ts:30`
  ```ts
  const validation = validerCorps(echangeSchema.extend(champVersion), await request.json());
  ```
- **Preuve schéma** : `src/lib/validation.ts:15-17`
  ```ts
  export const champVersion = { version: z.number().int().nonnegative("Version invalide") };
  ```
  `version` est **obligatoire** (ni `.optional()` ni `.nullable()`).
- **Preuve client** : `src/app/echanges/echange-form.tsx:35-39`
  ```ts
  body: JSON.stringify({ contactId: contactId || null, canal: canal || null, resume: resume || null }),
  ```
  L'unique consommateur de `PATCH /api/echanges/[id]` n'envoie que les 3 champs métier, jamais `version` → `safeParse` échoue → **400 `{ error: "Version invalide" }` sur chaque enregistrement**, message générique affiché (`echange-form.tsx:42-44` : « Impossible d'enregistrer l'échange. »).
- **Impact** : la fonctionnalité d'édition d'un échange est inutilisable en production ; le verrouillage optimiste n'est jamais exercé par le client réel.
- **Même défaut** que l'audit `mouvements/[id]` (constat P1 identique) → pattern transversal probablement répété.

### P2

#### P2-1 — Corps JSON malformé → 500 au lieu du 400 `{ error }` conventionnel
- **Preuve** : `src/app/api/echanges/[id]/route.ts:30` — `await request.json()` est appelé sans `try/catch` ; une SyntaxError remonte → erreur 500 (page HTML/stack en dev), pas de réponse JSON `{ error }`.
- **Convention opposée** : `src/app/api/consentements/[id]/route.ts:47-55`
  ```ts
  let corps: unknown;
  try { corps = await request.json(); }
  catch { return NextResponse.json({ error: "Corps de requête invalide (JSON attendu)." }, { status: 400 }); }
  ```
- **Écart AGENTS.md** : « Erreurs JSON : `{ error: string }` » — violation sur corps invalide.

#### P2-2 — `id` jamais validé en uuid → 500 sur les 3 verbes (GET/PATCH/DELETE)
- **Preuves** : `src/app/api/echanges/[id]/route.ts:14-15` (GET), `:28` (PATCH), `:56-57` (DELETE) : `eq(echanges.id, id)` avec `id` brut issu des params ; Postgres lève `22P02 invalid input syntax for type uuid` → 500 non JSON au lieu d'un 404/400.
- **Preuve du standard projet** : validation uuid existante ailleurs — `src/app/api/contacts/[id]/anonymiser/route.ts:10,24`
  ```ts
  const idSchema = z.string().uuid("Identifiant de contact invalide");
  const idValide = idSchema.safeParse(id);
  ```
- Même dette que l'audit `mouvements/[id]` (P2 identique).

#### P2-3 — `contactId` non vérifié → violation FK non catchée → 500 sur PATCH (et POST)
- **Preuve route** : `src/app/api/echanges/[id]/route.ts:36-40`
  ```ts
  const resultat = await modifierAvecAudit(request, echanges, "echanges", id, d.version, {
    contactId: d.contactId ?? null, ...
  ```
  `contactId` est validé en *format* uuid (`validation.ts:242`) mais son **existence** n'est jamais testée ; `src/db/schema-metier.ts:428` : `contactId: uuid("contact_id").references(() => contacts.id)`.
- **Preuve helper** : `src/lib/ecriture-auditee.ts:94-98` — l'`update` n'est entouré d'aucun `try/catch` FK (contrairement à `supprimerAvecAudit`, `:149-156`, qui appelle `estViolationContrainteFk`) → erreur → 500.
- **Impact** : un uuid de contact inexistant (choix dans le `<select>` après suppression d'un contact, ou appel API direct) produit un 500 au lieu d'un 400/409. Même dette que la route sœur `consentements`.

#### P2-4 — RLS contourné : `echanges` hors filtrage alors que `contacts` est filtré
- **Preuve route** : `src/app/api/echanges/route.ts:13` (liste complète, aucun `clauseResponsable`) ; `src/app/api/echanges/[id]/route.ts:15` (GET), `:36` (PATCH sans `conditionAcces` alors que `modifierAvecAudit` l'accepte, `ecriture-auditee.ts:66-77`), `:57` (DELETE sans condition).
- **Contraste** : `src/app/api/contacts/route.ts:26` `.where(clauseResponsable(obtenirSession(request), contacts.responsableId))` et `src/app/api/contacts/[id]/route.ts:55` `clauseResponsable(session, contacts.responsableId)`.
- **Preuve rôle filtré** : `src/lib/rls.ts:18` `const ROLES_FILTRES = new Set(["gestionnaire", "mc"])` ; `schema-metier.ts:426-433` : `echanges` n'a **pas** de colonne `responsableId` (filtre impossible sans jointure sur `contacts.responsableId`).
- **Impact concret** : un `gestionnaire` limité à son portefeuille de contacts lit (`GET` liste + détail), édite et supprime **tous** les échanges, y compris `contactId` + `resume` (données personnelles de tiers) des contacts rattachés à un autre gestionnaire. Le contrôle table-wide (`MATRICE echanges`, `autorisation.ts:109-112`) autorise le rôle, mais l'intention RLS documentée (`rls.ts:5-17`) est contournée par la table voisine.
- Sévérité : la plus élevée après P1-1 (bypass de contrôle d'accès granulaire, restreint aux rôles `gestionnaire`).

#### P2-5 — PATCH non partiel : champs absents écrasés à `null`
- **Preuve** : `src/app/api/echanges/[id]/route.ts:37-39` `contactId: d.contactId ?? null, canal: d.canal ?? null, resume: d.resume ?? null` — tous les champs de `echangeSchema` étant `.optional()` (`validation.ts:241-245`), un PATCH `{ "version": 1 }` (seul champ requis) remet `contactId`, `canal` et `resume` à `NULL` silencieusement (200).
- **Atténuation** : l'unique client envoie aujourd'hui les 3 champs (`echange-form.tsx:35-39`) — mais la perte de données devient réelle dès qu'un client partiel apparaît (et le correctif P1-1 incitera justement à n'envoyer que `version` + champs modifiés).

### P3

#### P3-1 — Aucun test unitaire pour `echanges`
- **Preuve** : recherche `src/**/*.test.ts` sur `echanges` → 0 occurrence (aucun fichier de test ne mentionne la table ni la route).
- La logique testable (`validerCorps`, `verifierDroit`, `modifierAvecAudit`) est bien dans `src/lib/` (pattern respecté), mais la couverture effective de ce périmètre est nulle.

#### P3-2 — GET liste sans pagination ni limite
- **Preuve** : `src/app/api/echanges/route.ts:13-14` `await db.select().from(echanges).orderBy(desc(echanges.date))` puis renvoi intégral — aucune borne, contrairement aux routes à `.limit(1)` sur détail. Croissance sans limite → payload et temps de réponse dégradés.

#### P3-3 — Commentaire MATRICE incohérent sur `pilotage`
- **Preuve** : `src/lib/autorisation.ts:223-225` « campagnesProspection : … pilotage en lecture seule **comme pour echanges/contacts** » alors que ni `echanges` (`:109-112`) ni `contacts` (`:44-47`) n'accordent de droit `pilotage`. Dette de documentation : un lecteur du code déduit à tort un accès pilotage.

#### P3-4 — Messages d'erreur `zod` concaténés sans contexte de champ
- **Preuve** : `src/lib/validation.ts:747` `erreur: resultat.error.issues.map((i) => i.message).join(", ")` — le message renvoyé au client (`route.ts:32`) ne porte pas le nom du champ fautif (`{ error: "Version invalide" }` ne dit pas *quel* champ). Aucune fuite de donnée sensible (pas de valeur rejetée reprise dans le message pour ces schémas), mais diagnostic utilisateur dégradé.

---

## Points conformes

- **Contrôle d'autorisation sur les 3 verbes** : `verifierDroit(request, "echanges", "lecture")` (`route.ts:11`), `("echanges", "ecriture")` (`route.ts:25`), et DELETE via `supprimerParId(request, "echanges", …)` qui applique `verifierDroit(…, "suppression")` (`src/lib/api.ts:23-24`) — convention AGENTS.md respectée, deny-by-default.
- **MATRICE `echanges` présente** : `src/lib/autorisation.ts:109-112` (`administrateur` complet, `gestionnaire` lecture+écriture) — table déclarée explicitement, aucun contrôle de rôle ad hoc dans la route.
- **`PREFIXES_RBAC` contient `/api/echanges`** : `src/lib/rbac-middleware.ts:26` `{ prefix: "/api/echanges", table: "echanges" }` — **le signal « préfixe absent » est infirmé** ; le filet middleware (`verifierRbacCentralise`, `:92-113`) couvre GET→`lecture`, PATCH/PUT→`ecriture`, DELETE→`suppression` (`:77-90`) avec double indépendant du contrôle de route.
- **Validation zod + format dates** : `validerCorps` (`route.ts:30`) → 400 `{ error }` (`:31-33`) ; `dateSchema` en `AAAA-MM-JJ` disponible (`validation.ts:7-9`) — non concernée ici car `echangeSchema` n'a aucun champ date (la colonne `date` est `defaultNow()` côté serveur, `schema-metier.ts:429`).
- **Whitelist stricte, pas de mass assignment** : le PATCH construit un objet littéral fermé (`route.ts:36-40`) ; zod strip les clés inconnues par défaut ; `version` extrait séparément et non transmis aux colonnes d'affaire.
- **404 existence** : GET `route.ts:17-19`, PATCH via `statut: "introuvable"` `route.ts:42-44` (message identique `« Introuvable"`, aucune distinction révélatrice).
- **409 FK + audit suppression** : `DELETE` → `supprimerParId` → `supprimerAvecAudit` transactionnel (`api.ts:26`, `ecriture-auditee.ts:138-167`) → 409 `{ error: "Suppression impossible : …" }` (`api.ts:31-37`), 404 si absent, 204 si ok.
- **Verrouillage optimiste + audit transactionnel** : `modifierAvecAudit` (`route.ts:36`) compare `version`, incrémente, journalise `avant/après` dans la même transaction (`ecriture-auditee.ts:79-116`) ; conflit → 409 `{ error, actuel }` (`:119-128`).
- **Pas d'injection SQL** : 100 % Drizzle paramétré (`eq(...)`, `.set(...)`) ; aucun `sql` brut, aucun `console.*`, aucun journal sensible dans les routes ciblées (grep `console.` → 0).
- **D13 / registre** : aucune dépendance au registre dans `src/app/api/echanges/**` (grep `registre|REGISTRE` → 0) → rien à dégrader ; la lecture repose sur le proxy `db` paresseux (`src/db/index.ts`).
- **TODO/FIXME/HACK** : aucun dans les fichiers du périmètre (grep sur `*echanges*` → 0).

---

## Recommandations

1. **P1-1** : soit rendre `version` optionnelle avec repli lecture-modification (`champVersion` en `.optional()` + branche `sans verrou`), soit faire envoyer `version` par `echange-form.tsx` (lire la ligne courante avant PATCH). Préférer la 2ᵉ option pour préserver le verrouillage optimiste ; corriger aussi les routes sœurs au même motif (`mouvements`).
2. **P2-1** : envelopper `await request.json()` dans `try/catch` → 400 `{ error: "Corps de requête invalide (JSON attendu)." }` (copier `consentements/[id]:47-55`).
3. **P2-2** : valider `id` avec `z.string().uuid()` avant toute requête SQL (3 verbes) → 404 `{ error: "Introuvable" }` si invalide.
4. **P2-3** : vérifier l'existence de `contactId` (requête `exists`) et renvoyer 400/409 `{ error }`, ou attraper `estViolationContrainteFk` autour de `modifierAvecAudit`.
5. **P2-4** : joindre le filtre RLS sur `contacts.responsableId` (GET liste + conditionAcces du PATCH + WHERE du DELETE) via `clauseResponsable`/`and()`, ou documenter explicitement pourquoi `echanges` est volontairement table-wide.
6. **P2-5** : PATCH réellement partiel — ne mettre à jour que les champs présents dans le corps (distinction `undefined` vs `null`).
7. **P3** : ajouter des tests unitaires sur la logique extraite ; paginer le GET liste ; corriger le commentaire `autorisation.ts:225` ; préfixer les messages zod par le nom du champ.

## Non couvert

- `src/app/api/contacts/**`, `documents/**`, `prospection/**`, `support/**`, `vitrine-informations/**`, `webhooks/**` : zones interdites, non lues.
- `src/lib/jeton-api-publique.ts` : non lu (périmètre T-023 contesté).
- Exécution dynamique : aucun test lancé, aucune base interrogée, aucune vérification de build (lecture seule, npm interdit).
- `src/lib/validation.ts` au-delà des symboles utilisés (`dateSchema` : validité calendaire non évaluée ici, sans objet sur cette route).
- Pages UI `/echanges` (Server Component, session/layout) : hors périmètre route API, sauf `echange-form.tsx` consulté uniquement comme preuve client du P1-1.
- Conséquences réseau/proxy (`src/proxy.ts`) et headers de sécurité : non audités.
