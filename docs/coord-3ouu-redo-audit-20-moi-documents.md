# REDO — Audit 20 (P1 lecture seule) — `src/app/api/moi/documents/route.ts`

- **id** : coord-20261230-004111-3ouu / audit 20 (redo — section initiale perdue, cf. ligne `INTEGRITE` de `docs/coord-log.md` : « Audits 9 à 29 … moi/documents … perdues »)
- **ISO** : 2026-12-30T20:40:38+01:00
- **cible** : `src/app/api/moi/documents/route.ts`
- **mode** : AUDIT P1 LECTURE SEULE — 0 modification de code, 0 commande npm, 0 git ; écriture limitée à ce fichier + `docs/coord-log.md`

## Re-scan anti-conflit (`docs/lock-*.md` statut ≠ libéré)

- Aucun lock (actif ou libéré) ne mentionne `moi/documents` ni `src/app/api/moi/**` (grep `moi/documents` et `api/moi|mes-documents` → 0 occurrence dans `docs/lock-*.md`).
- Les deux locks « documents » actifs portent sur **un autre fichier** : `lock-t047-documents-stockage-p2.md` (statut `locké`) et `lock-t047-compose-413.md` (statut `libéré`) ciblent `src/lib/documents-stockage.ts` + `src/app/api/documents/route.ts` — pas la route `moi/documents`.
- Locks actifs recensés et cibles vérifiées (extrait) : `lock-t050` (`src/lib/universign.ts`), `lock-t049` (`store/commandes/[id]`), `lock-t048g` (`openreplay.ts`), `lock-t048f-webhooks-universign-route`, `lock-t048e-limiteur-api-publique`, `lock-t048b` (`.env*`/compose), `lock-t047-documents-stockage-p2`, `lock-t046a`, `lock-t045`, `lock-audit-3ouu-adherents-route`, `lock-audit-3ouu-billets-route`, `lock-audit-4035-stripe-lib`, `lock-audit-efje-feature-flags`, `lock-audit-hdz4-chatter-mentions-lu`, `lock-audit-hdz4-billets-entree`, `lock-audit-hdz4-modules-actifs-executer`, `lock-audit-k3m9-webhooks-dispatch`, `lock-audit-hdz4-store-revue`, `lock-audit-hdz4-store-signalements-id`, `lock-t025`, `lock-audit-4b17-page-billets-liste`, `lock-audit-4b17-page-billets-id` — **aucun ne couvre la cible**.
- Verdict : **cible OK, audit conduit**.

## Constat détaillé

Route `GET` uniquement (aucun POST/PATCH/DELETE exporté → 405 Next.js par défaut). Chaîne : `obtenirSession` (cookie HMAC `session`, `src/lib/autorisation.ts:281`) → contrôle `session.role !== "artiste"` → relecture en base de `utilisateurs.artisteId` via `session.userId` → filtres `documents.artisteId = utilisateur.artisteId` + `typeDocument ∈ {contrat, attestation}` + `retireLe IS NULL`.

### P1 — bloquants sécurité

**Aucun.**

- **Scoping anti-IDOR : OK.** `artisteId` n'est jamais pris du client : il est relu en base depuis `session.userId` (lignes 23-27) avant d'être appliqué au `where` (ligne 44). Aucun paramètre de requête n'influence les filtres → pas de contournement par `?artisteId=`. Les documents retirés (`retireLe IS NOT NULL`) et les autres types (factures, relevés bancaires…) sont exclus par `inArray`/`isNull` (lignes 45-46).
- **Double couche auth : OK.** Couche 1 : `src/proxy.ts:81-91` refuse tout chemin non public sans jeton de session valide (HMAC + expiration + révocation) ; couche 2 : la route re-vérifie la session et exige `role === "artiste"` (lignes 12-18), puis re-lit l'utilisateur en base. Le middleware RBAC centralisé exclut `/api/moi/*` **par conception** (`src/lib/rbac-middleware.ts:13-16` : self-service scopé auto-géré) — non régressé ici.
- **GET pur : OK.** Aucune écriture, aucun effet de bord.
- **Projection minimale : OK.** Projection limitée à `id`, `nom`, `typeDocument`, `dateDocument`, `statutSignature` (lignes 35-40). `cheminFichier` et `nomOriginal` (fichiers sensibles, réutilisés en `Content-Disposition` par `src/app/api/documents/[id]/fichier/route.ts:68`) ne sont **jamais** sélectionnés ni sérialisés.
- **GED en repli D13 : OK.** `gedActive()` (`src/lib/ged-activation.ts` → `creerVerificateurRegistre`, `src/lib/registre-cache.ts:80`) est non bloquant : registre absent/non HTTPS/timeout 3 s/corps invalide → repli sur l'env `MODULE_GED_ACTIF` puis valeur par défaut, sans jamais lever ; GED inactive → `200 []` (lignes 19-21), pas d'erreur.

### P2

1. **Rôle/`actif` non revalidés dans la fenêtre des 12 h** (conforme à la divergence connue). Le contrôle `session.role !== "artiste"` (ligne 16) lit le rôle **dans le jeton HMAC**, jamais en base ; `utilisateurs.actif` n'est pas relu du tout — la requête des lignes 23-27 ne sélectionne que `artisteId`. Un utilisateur désactivé (le login bloque `actif = false`, `src/app/api/auth/login/route.ts:65`) ou promu/dégradé conserve son accès jusqu'à expiration du jeton (`SESSION_DUREE_MS` 12 h, `src/lib/auth.ts:9`). Relecture de `role`/`actif` dans la même requête existante à coût quasi nul. Même modèle que les sœurs `moi/paiements` et `moi/evenements` (à corriger ensemble).
2. **Doublon avec `/mes-documents` : la page omet le contrôle `role === "artiste"`.** `src/app/mes-documents/page.tsx:17-50` exige une session valide (couche proxy) puis applique les mêmes relectures/filtres, mais **ne vérifie jamais `session.role === "artiste"`** que la route impose (ligne 16). Tout rôle authentifié atteignant `/mes-documents` en URL directe (le lien est masqué dans `src/components/barre-navigation.tsx:115-119`, pas le serveur) et ayant un `artisteId` rattaché — champ autorisé pour **tout rôle** par `utilisateurSchema` (`src/lib/validation.ts:287`, sans contrainte de rôle, exposé dans `src/app/utilisateurs/[id]/utilisateur-form.tsx:48`) — reçoit la métadonnée des contrats/attestations de l'artiste lié : `nom`, `type`, `date`. Impact borné : le **contenu** reste protégé (`src/app/api/documents/[id]/fichier/route.ts:24-28` exige `documents:lecture` ou `role === "artiste"` + correspondance `artisteId`, donc 403 pour `mc`/`pilotage`/`editeur`), et `administrateur`/`gestionnaire` ont déjà `lecture` sur `documents` dans la `MATRICE` — la fuite concerne les métadonnées pour les rôles volontairement exclus (`mc` exclue « par défaut » de la GED, `src/lib/autorisation.ts:162-166`). Même omission sur `/mes-evenements` et `/mes-paiements` (hors périmètre de cet audit).

### P3

1. **GET non borné.** Aucun `.limit()` ni pagination sur la requête (lignes 33-49) : réponse d'autant plus lourde que l'artiste a de documents. Atténué par le plafond par palier `PLAFOND_DOCUMENTS_NOMBRE` (`src/lib/documents-stockage.ts:137`) → volume aujourd'hui plafonné ; correctif optionnel : `.limit(500)` ou `?limite=`.
2. **Exceptions DB → 500 non normalisé.** Aucun `try/catch` : une erreur Postgres propage jusqu'au handler Next.js qui renvoie un 500 générique, hors convention projet `{ error: string }` JSON (AGENTS.md, « Erreurs JSON »). Même dette que les routes sœurs.
3. **Aucun test.** Aucun fichier `src/app/api/moi/**/*.test.ts` ni test référençant `moi/documents` (grep → 0) ; la logique scoping (artisteId dérivé de la session → `[]`, filtres type/retiré) n'est pas extraite dans une fonction pure testable — pattern attendu par AGENTS.md (logique testable dans `src/lib/*.test.ts`).
4. **Divergence de contrat GET GED inactive.** Ici `200 []` (lignes 19-21) alors que `src/app/api/documents/[id]/fichier/route.ts:30-38` renvoie `403` avec message explicite — les deux comportements sont défensibles mais pas alignés ; un correctif sur l'un sans l'autre accentuera le drift (lié au doublon P2-2 : extraire la logique dans `src/lib/` supprimerait aussi le constat P3-3).

### Info

- `!utilisateur?.artisteId` → `200 []` (lignes 29-31) : réponse vide plutôt qu'403 pour un compte sans artiste rattaché ou supprimé — pas une fuite (aucune donnée), cohérent avec les sœurs.
- Le rôle `artiste` n'a aucun droit table-wide dans la `MATRICE` : la route ne passe pas par `verifierDroit` **par conception** (self-service scopé, cf. commentaire `src/lib/autorisation.ts:162-166`), pas un oubli.
- `statutSignature` exposé : non sensible (état de signature de l'artiste lui-même).
- Aucune modification de code proposée : audit lecture seule.

## Divergence vs. attentes du coordinateur

- **P1 connu : AUCUN** → **confirmé (0 P1)**.
- **P2 connu : fenêtre 12 h** → **confirmé (P2-1 ci-dessus)**, étendu au champ `actif` non relu.
- **Écart supplémentaire** : P2-2 (page `/mes-documents` sans contrôle `role === "artiste"`) non listé par le coordinateur — contrôle absent côté RSC, impact métadonnées seulement, contenu toujours protégé par la route `fichier`. Aucun P1 nouveau.
- Les P3 (4) sont des dettes de robustesse/maintenance sans impact de sécurité direct.

## Comptes

| Niveau | Nombre |
|--------|--------|
| P1     | 0      |
| P2     | 2      |
| P3     | 4      |
