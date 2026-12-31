# Rapport — coord-20261230-160428-7k2m

## ACK

- ID : coord-20261230-160428-7k2m
- Heure début : 2026-12-30T16:04:28+01:00
- Statut : actif
- Mission : en attente → audits P1 lecture seule réalisés en attendant ACK
- Confirmation des interdictions : aucune question posée à l'utilisateur ; aucun canal utilisateur ; interlocuteur unique COORD1 ; jamais de `main`, jamais de force push, QA avant tout commit, zones interdites respectées (contacts, documents, prospection, support, webhooks, vitrine, lot25 finance, T-007 auth.ts, T-010 panier).
- **ACK COORD1 : ABSENT** à la vérification (grep `ACK COORD1` sur docs/, 0 occurrence visant mon ID) → poursuite de la tâche sûre, aucun blocage.
- Fichiers créés : `docs/heartbeat-coord-20261230-160428-7k2m.md`, ligne ajoutée `docs/coord-registry.md`, ligne CONNECT `docs/coord-log.md`, le présent rapport.

## Tâche / périmètre

- 0 tâche A_FAIRE réellement libre (les 6 tâches marquées A_FAIRE — T-025, T-026, T-027, T-031-bis, T-032-bis, T-033-bis — ont toutes un `docs/lock-*.md` `Statut: locké`).
- Repli bootstrap : audits P1 LECTURE SEULE sur périmètres non lockés et hors zones interdites.
- Périmètres audités (1 agent = 1 fichier) : `src/lib/api.ts` (+ `src/lib/api.test.ts`) et `src/lib/validation.ts` (+ `src/lib/validation.test.ts`). Aucune édition hors docs.

## Constats P1 / P2 / P3 / Info

### Audit 1 — `src/lib/api.ts` : 0 P1 / 2 P2 / 5 P3 / 8 Info

P2-1 — `supprimerParId` ne valide pas le format UUID de `id` (`src/lib/api.ts:21,26`) : un id malformé provoque une erreur Postgres 22P02 hors du catch 23503 → 500 au lieu de 404/400. 22 routes DELETE impactées. Correction : regex/zod uuid en tête de helper → 404 avant appel DB.
P2-2 — Aucun test de `supprimerParId` (`src/lib/api.test.ts:4-17` est un doublon pur de `erreurs-postgres.test.ts`) : le contrat 401/403/404/409/204 n'est couvert nulle part.
P3-1 — `switch` sans `default` ni type de retour explicite (`api.ts:17,28-41`).
P3-2 — `droitTable: string` non typé → faute de frappe = 403 permanent silencieux (`api.ts:19,23`).
P3-3 — Couplage libre `droitTable`/`table` non documenté (`api.ts:19-21`).
P3-4 — Pas de `conditionAcces` (RLS par ligne) dans le helper de suppression, latent si un rôle scopé obtient `suppression` (`api.ts:17-26`).
P3-5 — Contrat 500 non conforme `{error}` si échec non-FK (`api.ts:26-41`).
Info-1..8 — pas d'injection SQL, ordre droits→DB correct, 204/audit transactionnel OK, double surface d'export des helpers d'erreur, `estViolationUniciteEmail` détecte tout 23505, doublon de test, fichier `.ts.patch` mort, course select→delete sans verrou.

### Audit 2 — `src/lib/validation.ts` : 0 P1 / 6 P2 / 7 P3 / 8 Info

P2-1 — `dateSchema` ne valide pas le calendrier (`validation.ts:7-9`) : `"2026-02-30"` accepté → INSERT échoue → 500 au lieu de 400 (point d'entrée public API comprise).
P2-2 — Corps JSON invalide → `request.json()` lève avant `validerCorps` → 500 au lieu de 400 `{error}` (`validation.ts:739-751`).
P2-3 — Clés inconnues strippées silencieusement par zod : PATCH avec faute de frappe = 200 sans effet (tous `z.object`, ex. `:44, :146, :276`). `.strict()` recommandé sur les `*MajSchema`.
P2-4 — Schémas `*Maj` incohérents : `evenementMajSchema` non partiel (`:44-52`) vs `diffusionPlateformeMajSchema` partiel (`:61`), et routes qui écrivent `?? null` → écrasement silencieux de valeurs NULL sur PATCH.
P2-5 — `webhookAbonnementSchema.url` accepte `http://` et hôtes privés (`:28`) → SSRF potentiel, à reclasser P1 si le module d'envoi ne mitige pas (module webhooks hors périmètre, non ouvert).
P2-6 — `executionModuleClientSchema.entree: z.unknown()` non borné (`:577-581`) → payload arbitraire vers l'exécution distante, à confirmer côté registre.
P3-1..7 — messages d'erreur agrégés en anglais, champs texte non bornés, formats de date incohérents (`:260, :353`), `mouvementSchema.sens` en texte libre au lieu de `z.enum(["recette","depense"])` (`:149`), `motDePasse` sans `.max()` (`:282-286`), couverture tests 12/68 schémas, titre de test trompeur (slug).
Info-1..8 — convention 400 `{error}` respectée, éviction `editeur` cohérente en 3 couches, zod v4 dépréciations (`.url()`/`.email()`), aucune coercion, import partiel `dryRun:false` assumé, `""` = absent hétérogène, seul `refine` du fichier bon, `champVersion` verrou optimiste OK.

**Total : 0 P1 / 8 P2 / 12 P3 / 16 Info.**

## QA

- Contrôle mémoire avant vague : `wmic` → 4 067 620 Kio (> 2 500 000, vague parallèle autorisée).
- QA CI complet VERT sur branche phase-2-conception-design : `npm.cmd run lint` OK · `npm.cmd test` OK (65 fichiers, 417 tests, 0 échec) · `npx.cmd tsc --noEmit` OK (code 0) · `npm.cmd run build` OK (Next 16.5.3, 115/115 pages). 2 warnings Turbopack préexistants non liés : `src/lib/auth.ts:1` (crypto en Edge Runtime) et `src/app/api/chatter/[id]/pieces-jointes/route.ts:67` (path.join dynamique).
- Aucun code métier modifié : QA sur état inchangé.

## Commit

- Commit 1 (docs session + audits + QA) : 7495f7b. Fichiers : heartbeat, coord-registry.md, coord-log.md, rapport.

## Questions pour COORD1

1. ACK COORD1 absent pour coord-20261230-160428-7k2m : confirmer la prise de session.
2. Fichier de log scindé : `docs/coord-log.md` n'est qu'un pointeur `Voir phase1-coord-log.md` réécrit par un acteur concurrent ; ma ligne CONNECT existe en double (`coord-log.md` + `phase1-coord-log.md:207`). Lequel fait foi ?
3. Registre scindé : `docs/coord-registry.md` (créé selon bootstrap) vs `docs/phase1-coord-registry.md` (verrou T-027). Fusion à prévoir ?
4. La file `coord-tasks.md` indique 6 tâches A_FAIRE alors que 6 locks `Statut: locké` existent : synchroniser la colonne lock.
5. 3 lignes registre `coord-20261230T160000Z-bis31/32/33` annoncent « lock libre à prendre » sur T-031/032/033-bis alors que les locks hdz4/agent4 sont actifs : conflit latent à arbitrer.
6. Recommandations correctives issues des audits : traiter P2-1 `api.ts` (UUID) et P2-1 `validation.ts` (calendrier) en priorité — affectation souhaitée ?

## RSI — passe après vague 1

- ANALYSE : enregistrement (heartbeat/registre/log/rapport) OK ; 2 audits P1 livrés (api.ts, validation.ts) ; QA CI vert ; commits `7495f7b` + `f182e4e` sur `phase-2-conception-design` ; 0 lock pris (aucune tâche A_FAIRE réellement libre) ; ACK COORD1 toujours absent.
- IRRITANTS : (1) `docs/coord-log.md` réduit en pointeur `Voir phase1-coord-log.md` puis réécrit par un acteur concurrent → ligne CONNECT en double ; (2) registre scindé `coord-registry.md` / `phase1-coord-registry.md` (verrou T-027) ; (3) file `coord-tasks.md` : 6 tâches A_FAIRE alors que 6 locks actifs (colonne lock en retard) ; (4) 3 lignes registre `...T160000Z-bis31/32/33` annoncent « lock libre à prendre » alors que locks hdz4/agent4 actifs (conflit latent) ; (5) ACK COORD1 systématiquement absent pour tous les enfants ; (6) bruit git important : ~35 fichiers docs concurrents non commités dans l'arbre.
- PROPOSITIONS (bus) : ajouter dans `docs/coord-tasks.md` une règle de synchro lock/file à chaque prise ; trancher le log de référence unique ; prévoir une passe de commit groupé docs par COORD1 ; exiger une ligne ACK COORD1 à chaque session.
- DOCUMENTÉ : faits et preuves ci-dessus ; prochaine action sûre = poursuite des audits P1 lecture seule, aucune édition hors docs/.

## Constats — vague 2 (audits lecture seule)

### Audit 3 — `src/lib/autorisation.ts` : 0 P1 / 2 P2 / 6 P3 / 8 Info

- MATRICE deny-by-default saine (`autorisation.ts:277-279`), aucun droit par défaut, `artiste` sans aucun droit table-wide, `editeur` limité à 2 tables, aucun oracle d'existence (messages statiques).
- P2-1 — aucun test d'invariant de rôles (un ajout futur `suppression` à `gestionnaire` ou droit table-wide à `artiste` ne ferait échec nulle part) (`autorisation.test.ts:4-57`).
- P2-2 — aucun test de cohérence MATRICE ↔ routes ↔ `schema-metier.ts` (alias `relevesBancaires`, `commandes`→`commandesModules`, clé morte `abonnementsModules` ; une faute de frappe = 403 permanent) (`autorisation.ts:12-275`).
- P3 : clé morte `abonnementsModules` (:195), cast non validé du rôle (:297), commentaire obsolète `demandesAmelioration` (:239-240), `estAutoriseParScope` sans re-validation `scopeValide()` (:312-318), `pilotage` avec `ecriture` sur erreurs/demandes (:159, :246 — écart documenté avec « pilotage lecture seule »), aucun test des fonctions enveloppe 401/403 (:281-351).
- Info : couverture tables métier complète, `MATRICE` non exportée (bloque tests d'invariant), rôle figé 12 h dans le jeton de session, artefact `.ts.patch` orphelin.

### Audit 4 — `src/lib/ecriture-auditee.ts` : 1 P1 / 4 P2 / 4 P3 / 6 Info

- **P1-1** — `ecriture-auditee.ts:149-156` : le classement FK 23503 est mort en runtime — drizzle-orm 0.45.4 enveloppe toute erreur dans `DrizzleQueryError` (SQLSTATE sur `.cause`, pas de `code`) → `estViolationContrainteFk` renvoie toujours `false` → rethrow → **500 au lieu de 409** sur tout DELETE avec enfants (et idem 23505 pour l'unicité). Les tests sont aveugles car les fixtures sont plates `{code:"23503"}` (`erreurs-postgres.test.ts:6-20`). Correction : dérouler `.cause` dans `estErreurPostgres` + fixtures `DrizzleQueryError`.
- P2-1 — `supprimerAvecAudit` sans `conditionAcces` (RLS absent sur delete, `:138-143`) — inexploitable aujourd'hui (seuls `administrateur`/`editeur` ont `suppression`, aucun rôle filtré).
- P2-2 — 23503/23505/**22P02** non mappés sur insert/update (`:40-51, :79-116`) ; aucun `id` de segment validé en uuid → `PATCH/DELETE /api/evenements/pas-un-uuid` = 500 au lieu de 404.
- P2-3 — course `select`→`delete` sans verrou (`:145, :150`) → audit « suppression » dupliqué/stale ; correction : `DELETE … RETURNING`.
- P2-4 — couverture 1 test sur tout le module (`ecriture-auditee.test.ts:4-15`).
- P3 : `valeurs: Record<string, unknown>` non typé (:76,96), 409 `actuel:null` au lieu de 404 (:100-105), transaction `aborted` implicite (:149-156), `reponseConflitVersion` renvoie la ligne entière (:119-128).
- Info : atomicité audit/écriture conforme, aucun SQL interpolé, verrou optimiste correct, `DrizzleQueryError.message` contient SQL+params (ne jamais propager), verrou `version` contourné par `billets/[id]/entree/route.ts:25-29` (audit transverse à faire).

**Total vague 2 : 1 P1 / 6 P2 / 10 P3 / 14 Info.**

## Constats — vague 3 (audits lecture seule)

### Audit 5 — `src/lib/rls.ts` : 3 P1 / 2 P2 / 2 P3 / 4 Info

- **P1-1** — `rls.ts:35` : `clauseResponsable` retourne `undefined` (aucun filtre) si `session` nulle, alors que `accesAutorise` (:48) échoue en fail-closed dans le même cas → appelant oubliant la vérification lit toute la table. Correction : clause toujours-fausse (`sql\`false\``).
- **P1-2** — `src/lib/api.ts:17` + `artistes/[id]/route.ts:48` + `evenements/[id]/route.ts:78` : suppression sans aucun filtre RLS (`supprimerParId` ignore le concept) → un `gestionnaire`/`mc` peut supprimer les données d'un collègue (hors périmètre strict, à réaffecter : 1 fichier = 1 agent).
- **P1-3** — pages Server Components `src/app/artistes/page.tsx:8`, `src/app/evenements/page.tsx:25-29`, `artistes/[id]/page.tsx:19`, `evenements/[id]/page.tsx:20` : lectures DB sans `clauseResponsable`/`accesAutorise` → l'UI montre tout le portefeuille alors que l'API filtre (incohérence API/UI).
- P2-1 — `rls.ts:22-24` : rôle inconnu ⇒ vue globale (fail-open par défaut). P2-2 — `rls.test.ts` : zéro test de `clauseResponsable`.
- P3 : `SessionRLS.role: string` (:20), `userId` non validé en uuid → 22P02 (:36). Info : aucune injection SQL, lignes `responsableId NULL` visibles par tous (choix documenté), tables RLS limitées à artistes/contacts/evenements.

### Audit 6 — `src/lib/audit.ts` : 1 P1 / 2 P2 / 5 P3 / 6 Info

- **P1-1** — `audit.ts:24-49` : zéro test unitaire de `consignerAudit` (3 branches d'acteur + parseur `adresseIp` sans couverture CI).
- P2-1 — `audit.ts:31-32,44-45` : `avant`/`apres` consignent la ligne entière sans masquage (PII dans un journal immuable sans purge ; `masquerSecrets` existe mais non appliqué).
- P2-2 — `schema-audit.ts:17` : colonne `cle_api_id` jamais renseignée (`audit.ts:38-48`).
- P3 : type `Executeur` n'impose pas `tx` (:8), échec d'audit peut bloquer une écriture légitime (uuid/JSON non validés :30,38), `table` chaîne libre (:29), `adresseIp` lit la 1re valeur de `x-forwarded-for` forgeable (:10-14), trigger DB sans protection `TRUNCATE` (`drizzle/0031...sql:41-49`).
- Info : immuabilité applicative confirmée (insert seul), tx partagée correcte, pas de fuite via l'URL (pathname seulement), IP = donnée personnelle à durée de conservation à documenter.

### Audit 7 — `src/lib/texte-riche.ts` : 1 P1 / 2 P2 / 5 P3 / 7 Info

- **P1-1** — `texte-riche.ts:46-56` : `urlPhotoValide` passe l'URL brute à `new URL()` qui SUPPRIME les caractères de contrôle CR/LF/TAB avant analyse → `"https://a.fr/x.jpg\njavascript:alert(1)"` est validé `true` alors que `photo_urls` est un multi-URL délimité par `\n` (`schema-metier.ts:457`) → la 2e ligne n'est jamais validée. Correction : rejeter tout caractère de contrôle (`/[\u0000-\u0020\u007F]/`) avant l'analyse + valider après `split("\n")`. Exploitabilité XSS conditionnée au mode de rendu du consumer vitrine (zone interdite, à transférer).
- P2-1 — `texte-riche.test.ts:26-43` : aucun test `data:`/`vbscript:`/casse/`\n` interne. P2-2 — `texte-riche.test.ts:4-24` : aucun test de frontière de `rendreTexteRiche`.
- P3 : `<p></p>` sur texte vide (:23,37), `null` → TypeError (:23), CRLF laissé (:27), `***a***` tags croisés (:18), `http:` accepté (:52).
- Info : `rendreTexteRiche` n'émet ni URL ni attribut (vecteurs structurellement non applicables), pas de double décodage d'entités, pas de mXSS, 5 call sites `dangerouslySetInnerHTML`.

**Total vague 3 : 5 P1 / 6 P2 / 9 P3 / 17 Info.**
**Total cumulé (7 audits) : 6 P1 / 14 P2 / 21 P3 / 33 Info.**

## Constats — vague 4 (audits lecture seule)

### Audit 8 — `src/lib/rbac-middleware.ts` : 1 P1 / 3 P2 / 4 P3 / 6 Info

- **P1-1** — `rbac-middleware.ts:40` vs `src/app/api/sav/quota/route.ts:6-14` : préfixe `/api/sav` absent du filet et route sans `verifierDroit` → tout rôle authentifié lit le quota SAV de n'importe quel `clientId` (fuite multi-tenant). **Déjà remonté par hdz4 → à consolider, pas compter deux fois.**
- P2-1 — ~11 familles de préfixes manquantes dans `PREFIXES_RBAC` (`rbac-middleware.ts:17-46`) : `/api/admin`, `/api/configuration-initiale`, `/api/parametres-financiers`, `/api/dons`, `/api/releves-bancaires`, `/api/diffusion`, `/api/diffusion-plateformes`, `/api/recherche-entreprises`, `/api/prospection`, `/api/chatter`, `/api/store` → filet inopérant sur ~40 routes à contrôle unique (famille déjà remontée hdz4).
- P2-2 — piège de correction : `/api/store/*` sorti du filet par `proxy.ts:46-47` (chemins publics) AVANT l'appel RBAC → tout ajout de préfixe store serait silencieusement inopérant.
- P2-3 — aucun test de non-régression sur la liste `PREFIXES_RBAC` (`rbac-middleware.test.ts:9-56` teste le mécanisme, jamais la couverture).
- P3 : fail-open partiel `HEAD` (:77-90), `ROLES_CONNUS` duplique le type `Role` (:60-71), divergence méthode→droit vs exigences de routes (:77-90), branche D13 `?clientId=` inatteignable (`sav/tickets/[id]:20-29`).
- Info : 0 faux mapping sur 28 préfixes, fail-closed rôle → 403, aucun oracle d'existence, `estAutorise` réutilisé (source unique), chatter à traiter au niveau route, 7/7 tests OK.

### Audit 9 — `src/lib/erreurs-postgres.ts` : 1 P1 / 2 P2 / 2 P3 / 2 Info

- **P1-1 CONFIRMÉ** — `erreurs-postgres.ts:6` : `!("code" in erreur)` → `DrizzleQueryError` (drizzle 0.45.4) n'a pas de `code`, SQLSTATE sur `.cause` → `estViolationContrainteFk`/`estViolationUniciteEmail` toujours `false` → rethrow → **500 au lieu de 409** sur ~25 sites : 21 routes `supprimerParId` + `utilisateurs/route.ts:64` + `utilisateurs/[id]/route.ts:96` + `communaute/auth/inscription/route.ts:41` (unicité email). Preuve : `"code" in e = false`, `e.cause.code = "23503"` (vérifié en runtime node).
- P2-1 — 22P02 (uuid invalide) non géré (0 occurrence dans `src/`) → `PATCH/DELETE /api/<table>/pas-un-uuid` = 500 au lieu de 400/404.
- P2-2 — fixtures plates `{code:"23503"}` dans `erreurs-postgres.test.ts:6-20` et `api.test.ts:6-16` → faux vert (la suite passe pendant que les helpers sont morts).
- P3 : `estViolationUniciteEmail` détecte tout 23505 (vrai nom de contrainte `utilisateurs_email_unique` dispo sur `cause.constraint`), correction à venir doit être robuste aux cycles `.cause` et aux codes non-SQLSTATE (`connect`…).
- Info : 100 % des erreurs SQL passent par Drizzle (aucun `client.unsafe`) → aucun chemin chanceux.

### Audit 10 — `src/lib/jeton-api-publique.ts` : 1 P1 / 3 P2 / 5 P3 / 5 Info

- **P1-1** — `jeton-api-publique.ts:72` : `revoquerJetonApiPublique` n'a aucun appelant hors tests ; `PATCH /api/cles-api/[id]/route.ts:41-51` ne pose que `revoqueeLe` en base → la liste de révocation reste vide, la révocation d'une clé n'invalide aucun jeton en circulation (T-023 « sous GO COORD1 »).
- P2-1 — `clientId === CLIENT_ID` contrôlé uniquement dans `autorisation.ts:327`, pas dans `verifierJetonApiPublique` (:127-169) → tout futur appelant direct contourne l'isolation inter-clients.
- P2-2 — store de révocation en mémoire/Map (:41-51), réinitialisé au redémarrage, non partagé entre instances.
- P2-3 — tests manquants : clé absente (dégradation propre), contrôle `clientId`, `dureeMs` hors bornes.
- P3 : payload non validé après `JSON.parse` (`expiresAt` absent = jeton sans expiration, `:146-153`), segmentation `split(".")` tolérante (:130), `dureeMs` non borné (:110), pas d'anti-replay (`jti` non consommé, :164), balayage O(5000) du Map par vérification (:56-66).
- Info : Ed25519 sans champ `alg` (pas de confusion), `jti=randomUUID()`, expiration vérifiée après signature, dégradation propre D13 (clé absente → 401), `API_PUBLIQUE_CLE_PRIVEE` absente des `docker-compose*.yml` (lacune connue).

**Total vague 4 : 3 P1 / 8 P2 / 11 P3 / 13 Info.**
**Total cumulé (10 audits) : 9 P1 / 22 P2 / 32 P3 / 46 Info.**

## Constats — vague 5 (audits lecture seule)

### Audit 11 — `src/lib/api-publique-scopes.ts` : 0 P1 / 3 P2 / 4 P3 / 6 Info

- Liste fermée stricte (6 scopes), déni par défaut, 0 orpheline, cohérent avec la MATRICE — convergence avec 6 audits antérieurs (0 P1 fonctionnel).
- P2-1 — la liste n'est consultée qu'à la création de clé ; `estAutoriseParScope` (`autorisation.ts:312-318`) ne filtre pas et l'émission du jeton signe `trouvee.scopes` brut (`cles-api/jeton/route.ts:40`) → un scope hors liste en DB devient actif.
- P2-2 — `demandesAmelioration` exposé en écriture à toute clé valide sans figurer dans la liste (divergence r3x9 P1 vs autres P2 → arbitrage COORD1).
- P2-3 — 3 tests seulement, aucun contrôle du contenu exact de la liste.
- P3 : logique dupliquée dans 2 routes, `validation.ts:423` sans `z.enum`, type `ScopeApiPublique` non consommé, écho de la saisie dans le message d'erreur.

### Audit 12 — `src/app/api/artistes/[id]/route.ts` : 0 P1 / 2 P2 / 3 P3 / 4 Info

- P2-1 — `[id]` jamais validé en uuid (route.ts:13,47) → 22P02 → 500 au lieu de 400/404.
- P2-2 — aucun test de route (modèle réutilisable : `questionnaires/[id]/route.test.ts`).
- P3 — DELETE sans `conditionAcces` (latente, inexploitable : `suppression` = administrateur seul, non filtré), `responsableId` FK non contrôlée → 500, `request.json()` sans garde → 500.
- Info : GET unitaire absent (405), `verifierDroit` bien présent sur les 2 verbes, verrou optimiste/audit conformes, clés inconnues strippées.

### Audit 13 — `src/app/api/evenements/[id]/route.ts` : 1 P1 / 2 P2 / 3 P3 / 5 Info

- **P1-1** — `route.ts:53` : `lieuId: d.lieuId ?? null` convertit un champ absent en `null` explicite → **chaque PATCH du formulaire officiel (qui n'envoie jamais `lieuId`) efface `lieu_id`** → perte de données silencieuse, la vitrine perd son affichage. Correction : `lieuId: d.lieuId` (comme `responsableId` à la ligne 58).
- P2-1 — DELETE sans condition RLS (structurellement confirmé, inexploitable aujourd'hui : `suppression` = administrateur non filtré + double filet RBAC) → dette transverse sur `supprimerParId` (24 routes).
- P2-2 — 0 test de route.
- P3 — `[id]` non uuid → 500, `evenementMajSchema` non partiel (`nom`/`date` requis en PATCH), `request.json()` sans garde.
- Info : asymétrie GET (lecture avant `accesAutorise`) vs PATCH (filtre dans WHERE), `editeur` absent de `MATRICE.evenements` (à confirmer), racine structurelle = `supprimerAvecAudit` sans `conditionAcces`, codes HTTP conformes.

**Total vague 5 : 1 P1 / 7 P2 / 10 P3 / 15 Info.**
**Total cumulé (13 audits) : 10 P1 / 29 P2 / 42 P3 / 61 Info.**

## Constats — vague 6 (audits lecture seule)

### Audit 14 — `src/app/api/cles-api/route.ts` : 1 P1 / 3 P2 / 4 P3 / 7 Info

- **P1-1** — `route.ts:24-28` (GET) et `:66-70` (POST) : double garde contradictoire `refuserSiCleInterneInvalide` (S2S, appelant = conteneur client sans cookie) + `verifierDroit` (exige cookie session) → **401 systématique → 503 « Registre central injoignable » : création/liste/révocation des clés API 100 % morte en prod**, fail-closed. Décision non réconciliée (docs/phase-3-architecture-decision.md vs rapport m7q9) → arbitrage COORD1 requis.
- P2-1 — POST émet un secret sans audit (`creerAvecAudit` absent). P2-2 — `clientId` auto-déclaré (query/corps), non lié à l'identité d'appelant → risque trans-locataire. P2-3 — tests sans assertion anti-fuite `secretHash`, sans 400 scopes/404 client/503.
- P3 : aucune expiration/rotation de clé (colonne `expireLe` absente), `catch` muets, pas d'unique `(client_id, nom)`, pas de rate-limit sur POST.
- Info : secret `randomBytes(32)` hashé en base et affiché 1 seul fois ✓, scopes liste fermée validée 2 fois ✓, garde interne `timingSafeEqual` ✓, codes `{error}` conformes.

### Audit 15 — `src/app/api/utilisateurs/[id]/route.ts` : 3 P1 / 4 P2 / 6 P3 / 6 Info

- **P1-1** — `route.ts:96-102` : 409 « e-mail déjà utilisé » jamais renvoyé → `DrizzleQueryError` enveloppe l'erreur (drizzle 0.45.4, `code` sur `.cause`) → rethrow → 500 (confirmé aussi sur `utilisateurs/route.ts:64` et `communaute/auth/inscription/route.ts:41`).
- **P1-2** — `route.ts:151-154` : `delete` hors `try` alors que 15+ FK `ON DELETE no action` référencent `utilisateurs.id` → tout compte ayant « vécu » est indeletable → 500 au lieu de 409.
- **P1-3** — `route.ts:74-88` et `:151-154` : UPDATE/DELETE bruts sans `consignerAudit` ni `modifierAvecAudit` → promotions de rôle/mots de passe/suppressions sans aucune trace (table `utilisateurs` sans colonne `version`).
- P2 : `[id]` non uuid → 500 (:46, :117), FK `artisteId` non gérée → 500 (:82-88), 0 test de route, pas de verrou optimiste (pas de `version`).
- P3 : PATCH destructeur si champ omis (`actif ?? true` réactive un compte désactivé, `artisteId || null` dissocie), TOCTOU « dernier admin » hors transaction, `estViolationUniciteEmail` sur tout 23505, e-mail non normalisé en casse (`validation.ts:278`), `.returning()` complet sur DELETE, `request.json()` sans garde.
- Info : `verifierDroit` par verbe conforme, cible `editeur` en 404 ✓, `motDePasseHash` masqué ✓, `editeur` exclu du schéma ✓.

### Audit 16 — `src/app/api/billets/[id]/entree/route.ts` : 1 P1 / 2 P2 / 4 P3 / 4 Info

- **P1-1** — `route.ts:25-36` : contrôle d'état absent — la condition ne teste que `isNull(scanneLe)`, jamais `billets.statut` → un billet `annule` (remboursé) ou `liste_attente` **se scanne comme valide** → contournement du contrôle d'entrée et de la jauge. Correction : exiger `statut = "confirme"` + 409.
- P2-1 — écriture directe sans bump `version` ni audit (contourne le verrou optimiste ; même trou sur `annulerBilletEtPromouvoir` et `chatter/mentions/.../lu`) → angle mort systémique des transitions d'état.
- P2-2 — 0 test de route (modèle : `chatter/mentions/[id]/lu/route.test.ts`).
- P3 : re-écriture manuelle de `verifierDroit` au lieu de l'appel standard (:13-20), `[id]` non uuid → 500, horodatage de réponse non fidèle (:34), `catch` muet.
- Info : double scan idempotent et atomique ✓, codes 401/403/404/200 corrects, IDOR sans effet (rôles `billets:ecriture` = admin/gestionnaire), pas de fuite publique.

**Total vague 6 : 5 P1 / 9 P2 / 14 P3 / 17 Info.**
**Total cumulé (16 audits) : 15 P1 / 38 P2 / 56 P3 / 78 Info.**

## Constats — vague 7 (audits lecture seule)

### Audit 17 — `src/lib/billetterie-anti-surreservation.ts` : 3 P1 / 5 P2 / 3 P3 / 3 Info

- **P1-1** — `:165-176` TOCTOU : le billet est lu AVANT le verrou `FOR UPDATE` sur l'événement → deux annulations concurrentes promeuvent un 2e billet → `confirmés = capacité + 1`. Correction : verrou avant lecture + condition `UPDATE ... WHERE statut <> 'annule'`.
- **P1-2** — `:71-74` : `reserverBilletAvecGestionCapacite` n'a AUCUN appelant (grep = 1 occurrence) alors que le doc-comment affirme « utilisée par les deux points d'entrée » → inserts réels contournent (`api/billets/route.ts:29-34`, `api/public/billets/route.ts:27-35`, `api/public/v1/billets/route.ts:97`) → **surréservation garantie, liste d'attente/promotion mortes**.
- **P1-3** — `:178-182`, `:194-198`, `:102-112` : annulation/promotion/insert sans `version` ni `consignerAudit` (contexte confirmé) → transitions intracifiables.
- P2 : `notifier()` hors try/catch après commit (`:127-144, :206-213`) → 500 sur action commitée → rejeu = billet en double ; rang `count+1` non unique → FIFO cassé (`:95-100`) ; 22P02/23503 non gérés (`:78, :165`) ; colonne `capacite` lue en SQL brut mais absente du schéma Drizzle (`schema-metier.ts:127-148`) → 42703 possible sur base neuve ; 0 test des fonctions transactionnelles (11 tests seulement sur la logique pure).
- P3 : doc-comment fantôme `statutBilletEnum` (:156), pas de contrôle d'ouverture de l'événement à la réservation (:77-91), annulation d'un billet déjà scanné libère une place fictive (:164-201).
- Info : atomicité réservation conforme (verrou avant comptage), alerte 85 % sérialisée, dégradation `capacite=null` documentée.

### Audit 18 — `src/lib/cle-interne.ts` : 0 P1 / 1 P2 / 4 P3 / 4 Info

- P2-1 — `:13-19` : seul rejet de la chaîne vide → le **placeholder public** `changez-moi-avec-une-valeur-aleatoire-longue` (`.env.example:17`) ou une clé de 4 caractères sont acceptés ; `CLES_API_CLE_INTERNE` jamais validée au démarrage (`env.ts:226-229` n'a que DATABASE_URL/SESSION_SECRET) → auth S2S devinable si secret faible. Correction : rejeter `trim().length < 32` ou le placeholder + contrôle au boot.
- P3 : branche `timingSafeEqual` jamais exercée par les tests (longueurs égales), `nomVariable` figé (copie Brevo en 500 vs 503), pas de validation au démarrage, corps 401 non asserté identique.
- Info : timing-safe ✓, fail-closed 503 ✓, aucun secret en message/log ✓, stubs `vi.stubEnv` non nettoyés.

### Audit 19 — `src/lib/limiteur.ts` : ARRÊTÉ — verrou `lock-t024-limiteur-multi-instance.md` `Statut: locké` (coord-20261230-125747-k3m9). Aucun audit réalisé.

**Total vague 7 : 3 P1 / 6 P2 / 7 P3 / 7 Info (2 audits livrés, 1 arrêté sur lock).**
**Total cumulé (18 audits livrés) : 18 P1 / 44 P2 / 63 P3 / 85 Info.**

## RSI — passe après vague 7

- ANALYSE : 18 audits livrés, 6 commits docs (`7495f7b`, `f182e4e`, `972b3db`, `4e5d27f`, `1e3b274`, `7dcaa9a`, `b9b3ebd`), 0 lock pris par moi, QA CI vert à la vague 1, ACK COORD1 toujours absent.
- IRRITANTS : (1) pré-vérification de lock désormais systématique — 1 lock rencontré (T-024) correctement respecté ; (2) index git partagé : risque d'embarquer des fichiers d'autres agents (géré par add nominatif + vérification `diff --cached`) ; (3) recouvrements d'audits avec d'autres coordonnés (hdz4, 3ouu, 9swh) : signaler le recoupement plutôt que de compter deux fois ; (4) zones interdites non ouvertes : aucun incident ; (5) ACK toujours absent.
- PROPOSITIONS (bus) : imposer le contrôle de lock étape 0 pour tous les enfants ; documenter la racine transverse « erreurs DrizzleQueryError / 22P02 / transitions d'état sans version+audit » comme tâche unique (voir Questions) ; conserver l'add nominatif comme pratique git standard.
- DOCUMENTÉ : faits et preuves ci-dessus ; prochaine action sûre = poursuite des audits P1 lecture seule, aucune édition hors docs/ et rapport.

## Constats — vague 8 (audits lecture seule)

### Audit 20 — `src/lib/env.ts` : 0 P1 / 5 P2 / 5 P3 / 6 Info

- P2-1 — 9 secrets typés `texte` au lieu du helper `secret` (`env.ts:70-107,133-147` : STRIPE_WEBHOOK_SECRET, API_PUBLIQUE_CLE_PRIVEE, VAPID_PRIVATE_KEY, WHATSAPP_TOKEN…) → placeholder/courte valeur acceptée sans erreur.
- P2-2 — endpoints S3/MinIO (`:129,:136`) hors du contrôle HTTPS du `superRefine` (`:155-159`).
- P2-3 — `BREVO_QUOTA_SECRET_CLIENT` utilisée en HMAC (`brevo/reserver-envoi/route.ts:57`) mais absente de `schemaEnv` ET de `.env.example`.
- P2-4 — `DB_PASSWORD` validée par l'app (`env.ts:62`) alors que l'app ne lit que `DATABASE_URL` → crash-loop possible à tort (valeur d'exemple rejetée).
- P2-5 — `verifierEnvAuDemarrage` (`:207-239`) sans aucun test.
- P3 : `entierPositif` accepte `"0"`, `booleen` strict vs commentaire d'exemple, regex `taux` refuse la virgule, placeholders détectés par substring, `urlHttp` trop permissif.
- Info : aucune fuite de valeur dans les erreurs ✓, 100 % des variables du schéma présentes dans `.env.example` ✓, lectures post-démarrage brutes `process.env`, conteneurs cron/scripts non validés, `superRefine` HTTPS sauté si `NODE_ENV` absent.

### Audit 21 — `src/app/api/billets/route.ts` : 1 P1 / 4 P2 / 6 P3 / 7 Info

- **P1-1** — `route.ts:29-34` : POST qui contourne `reserverBilletAvecGestionCapacite` (grep = 1 occurrence, la définition seule) → insert `creerAvecAudit` sans `statut` (défaut `confirme`), sans verrou, sans comptage, sans alerte 85 % → **surréservation dès que `capacite` est renseignée + liste d'attente/promotion mortes de bout en bout**.
- P2-1 — `notifier()` hors try/catch après commit (`:36-40`) → 500 post-commit → rejeu = billet dupliqué + webhook perdu.
- P2-2 — aucune prélecture de l'événement (uuid format seulement) → billets vendus sur événement annulé/terminé.
- P2-3 — `GET` liste sans scopage par ligne alors que le détail impose le contrôle IDOR (`:15` vs `billets/[id]:31-40`) → un `mc` obtient tous les billets.
- P2-4 — `prix` 100 % client, borné à `nonnegative()` sans `max`, aucune référence tarif côté serveur.
- P3 : `request.json()` sans garde (500), FK 23503 non capturée (500), GET sans pagination ni projection, GET orphelin (0 appelant), aucune idempotence (double-clic = doublon), 0 test de route.
- Info : auth/RBAC 3 niveaux conforme, audit transactionnel OK, zod strip empêche d'écrire `statut`/`version`, webhook sûr, lock T-025 (`drizzle/meta/_journal.json`) bloque la journalisation de `0033` = dépendance du correctif, colonne `capacite` absente du schéma Drizzle.

### Audit 22 — `src/app/api/billets/[id]/route.ts` : 0 P1 / 2 P2 / 9 P3 / 5 Info

- P2-1 — exemption `gestionnaire` + restriction `pilotage` du contrôle par ligne (`:16-17, :69-70, :117-118`) incohérentes avec `rls.ts` → décision produit à trancher (portefeuille vs vue d'équipe).
- P2-2 — 0 test de route (modèle `cles-api/[id]/route.test.ts`).
- P3 (9) — `DELETE` sans `verifierDroit` en tête, `[id]` non uuid → 500, `request.json()` sans garde, FK PATCH non capturée → 500, `contactId ?? null` efface le lien si omis, billet sans `contactId` = contrôle par ligne sans effet, « correctif IDOR » des écritures = code mort (`conditionAcces` jamais passé), DELETE d'un billet déjà scanné sans garde-fous, oracle 404/403 sur GET (404 avant le contrôle de portefeuille).
- Info : `verifierDroit` par verbe conforme, `version`+audit corrects, transitions de statut inmodifiables par PATCH, contrôle GET réellement efficace pour `mc`, recouvrement partiel avec `coord-audit-billets-20261230.md` (B12-B23).

**Total vague 8 : 1 P1 / 11 P2 / 20 P3 / 18 Info.**
**Total cumulé (22 audits livrés) : 19 P1 / 55 P2 / 83 P3 / 103 Info.**

## Constats — vague 9 (audits lecture seule)

### Audit 23 — `src/app/api/billets/[id]/annuler/route.ts` : 2 P1 / 3 P2 / 4 P3 / 6 Info

- **P1-1** — TOCTOU confirmé (`billetterie-anti-surreservation.ts:164-182`) : lecture AVANT verrou `FOR UPDATE`, UPDATE sans condition de statut → double promotion concurrente → capacité dépassée.
- **P1-2** — `route.ts:17-22` : `scanneLe` ignoré → un billet déjà scanné (entrée accordée) est annulable, libère une place promue à un autre → N scannés + 1 promu. Correction : 409 si `scanneLe` ou statut non annulable.
- P2-1 — écriture sans `version` ni `consignerAudit` (perte d'audit + lost update avec PATCH concurrent). P2-2 — 0 test (route + fonction). P2-3 — aucun 409 (la route ne connaît que 200/404).
- P3 : contrôle par ligne absent (inexploitable aujourd'hui), `[id]` non uuid → 500, doc `statutBilletEnum` fantôme, notification hors transaction après commit.
- Info : `verifierDroit` par verbe OK, 404 OK, idempotence hors concurrence OK ; **réfuté** : rang non unique (sous verrou, count+1 sérialisé), statut « remboursé » inexistant pour `billets`.

### Audit 24 — `src/lib/push.ts` : 2 P1 / 4 P2 / 4 P3 / 5 Info

- **P1-1** — `push.ts:28, :50-64, :95-97` : `notifier()`/`notifierMention()` peuvent lever (VAPID malformée, DB, delete dans le catch) alors que les 5 appelants sont sans try/catch → **500 post-commit** (`evenements/route.ts:44`, `billets/route.ts:36`, `echeances/route.ts:36`, `chatter/route.ts:115`, `billetterie-anti-surreservation.ts:133,208`) → doublons en retry + webhooks de création jamais déclenchés.
- **P1-2** — `push.ts:59-64` et `:114-121` : aucun filtre `utilisateurs.actif` → les comptes désactivés reçoivent toujours les notifications (fuite vers un appareil d'ancien salarié).
- P2-1 — erreurs d'envoi ≠ 404/410 avalées sans journal. P2-2 — 0 test, logique non extractible. P2-3 — `Promise.all` au lieu de `allSettled` (un échec de nettoyage ruine le lot). P2-4 — envoi push dans le chemin critique avant 201 et avant `declencherWebhook`.
- P3 : `process.env` brut au lieu de `lireEnv`, pas de troncature titre/corps/url, fan-out non borné, nettoyage abonnements uniquement à la volée.
- Info : dégradation VAPID absent conforme D13 ✓, `notifierMention` hors préférences = choix D-CHAT2 ✓, PII propre ✓, consentement D5 ✓, cleanup 404/410 ✓.

### Audit 25 — `src/app/api/evenements/route.ts` : ARRÊTÉ — verrou `lock-audit-3ouu-evenements-route.md` `Statut: locké` (coord-20261230-004111-3ouu). Aucun audit réalisé.

**Total vague 9 : 4 P1 / 7 P2 / 8 P3 / 11 Info (2 audits livrés, 1 arrêté sur lock).**
**Total cumulé (24 audits livrés) : 23 P1 / 62 P2 / 91 P3 / 114 Info.**

## Constats — vague 10 (audits lecture seule)

### Audit 26 — `src/app/api/chatter/route.ts` : 2 P1 / 3 P2 / 4 P3 / 5 Info

- **P1-1** — `route.ts:153` : seul `verifierDroit(tableDroitPour)` appelé, jamais `accesAutorise(session, responsableId)` → un gestionnaire/mc lit ET écrit le fil de fiches portées par un autre (bypass RLS inter-portefeuille).
- **P1-2** — `route.ts:100-126` : mentions sans aucun contrôle d'accès (`estAutorise` sur la table) ni de compte actif → un `mc` mentionné dans un fil `paiements`/`contacts` reçoit le corps via `/api/chatter/mentions` et push.
- P2-1 — 500 post-commit (insert mentions + `Promise.all(notifierMention)` sans try/catch) → retry = doublon. P2-2 — aucun rate-limit/anti-spam + fan-out push illimité. P2-3 — 0 test de route.
- P3 : `request.json()` → 500, `entiteId` non uuid → 500, GET sans existence de fiche ni pagination (oracle 404/200), `obtenirSession!` + troncature de mention au milieu de jeton.
- Info : codes HTTP conformes, XSS sûr (rendu JSX, aucun `dangerouslySetInnerHTML`), `/api/chatter` absent de `PREFIXES_RBAC` (route seule maîtresse de son authz), `artiste` sans aucun droit chatter (à confirmer). **Recoupement hdz4** à fusionner.

### Audit 27 — `src/app/api/push/abonnement/route.ts` : 1 P1 / 4 P2 / 4 P3 / 4 Info

- **P1-1** — `route.ts:10` : `endpoint: z.string().url()` sans restriction → `webpush.sendNotification` émet vers n'importe quel hôte → **SSRF sortant authentifié** (déclenchement via mention chatter). Correction : `https://` + allowlist hôtes push connus (FCM/Mozilla/Apple).
- P2-1 — 0 test de route. P2-2 — `request.json()` → 500. P2-3 — aucune des 3 écritures n'est auditées. P2-4 — DELETE renvoie toujours `200 {ok:true}` (ni 204 ni 404).
- P3 — 201 sur mise à jour, course select/insert → 500 sur unicité endpoint, clés `p256dh`/`auth` non formatées, aucun plafond d'abonnements.
- Info : session requise ✓, endpoint d'autrui → 403 ✓, écritures strictement sur sa propre ligne ✓, `/api/push` hors `PREFIXES_RBAC` et hors MATRICE = dérogation à vérifier (choix self-service type `/api/moi/*`).

### Audit 28 — `src/app/api/echeances/route.ts` : 2 P1 / 2 P2 / 6 P3 / 5 Info

- **P1-1** — `route.ts:28-33` + `validation.ts:166-171` : le POST perd silencieusement `sens`/`recurrence`/`actif` (strip zod) alors que le formulaire les envoie → une échéance « entrée récurrente » est créée « sortie » active → prévisionnel de trésorerie faux dès la création. Correction : enrichir `echeanceSchema` + persister (GO métier requis).
- **P1-2** — `route.ts:35-41` : `await notifier()` post-commit sans try/catch → 500 avec ligne persistée + POST non idempotent (pas de UNIQUE) → **doublon financier** au retry.
- P2-1 — 0 test. P2-2 — ambiguïté politique non arbitrée : `echeances.mc: ["lecture"]` alors que les commentaires MATRICE excluent `mc` des tables financières.
- P3 — `request.json()` → 500, GET non borné, erreurs DB non capturées, `dateSchema` sans contrôle calendrier, POST non idempotent, latence push avant le 201.
- Info : RBAC 3 niveaux conforme, audit transactionnel OK, FK/N/A, montants NaN/Infinity rejetés, codes conformes. **Antériorité** : `coord-audit-echeances-20261230.md`.

**Total vague 10 : 5 P1 / 9 P2 / 14 P3 / 14 Info.**
**Total cumulé (27 audits livrés) : 28 P1 / 71 P2 / 105 P3 / 128 Info.**

## Constats — vague 11 (audits lecture seule)

### Audit 29 — `src/app/api/evenements/[id]/diffusion/route.ts` : 2 P1 / 2 P2 / 3 P3 / 5 Info

- **P1-1** — `route.ts:19-27` : aucun contrôle `accesAutorise(session, evenement.responsableId)` après le 404 → un gestionnaire/mc hors portefeuille lit la diffusion d'un événement d'autrui (200 au lieu de 404).
- **P1-2** — `route.ts:49-50` : le GET déclenche `creerLignesDiffusionPourEvenement(id)` (écriture) sans vérifier le responsable → écriture hors périmètre, même contournement. **Lié à T-042 (A_FAIRE, libre)** : fusionner le fix dans `src/lib/diffusion.ts` + appelant.
- P2-1 — 0 test de route. P2-2 — GET mutateur sans audit (et `pilotage` lecture seule peut déclencher l'écriture).
- P3 : requête dupliquée (:29-44 vs :51-66), `[id]` non uuid → 500, race sur l'insert à la volée → 23505 → 500.
- Info : aucun appel externe, aucun secret exposé, codes conformes, locks diffusion historiques n'existent plus.

### Audit 30 — `src/app/api/chatter/mentions/route.ts` : 1 P1 / 2 P2 / 2 P3 / 4 Info

- **P1-1** — `route.ts:20,42,51` : le corps des messages est livré sans vérifier que le mentionné a `lecture` sur `tableDroitPour(entiteType)` → un `mc` mentionné dans un fil `paiements` (où il n'a aucun droit) reçoit `corps` + `entiteId`. Le statut « ✅ RÉSOLU (16bd76b) » de `phase-3-plan-developpement.md:31` est **trompeur** (seul le RBAC chatterMentions l'est, pas l'option D de scopage par ligne).
- P2-1 — les 3 tests n'assertent jamais le `.where(utilisateurId)` → suppression accidentelle du filtre horizontal passerait en vert. P2-2 — `artiste`/`editeur` reçoivent un badge de compteur mais 403 partout (notification morte, incohérence deny-by-default).
- P3 — `.limit(50)` fixe sans curseur, branche 500 jamais testée.
- Info : filtre `actif` non applicable (pas de colonne), codes HTTP conformes, **la même fuite sort aussi par le push** (`chatter/route.ts:115-125`, `corps.slice(0,200)`), rapports antérieurs à mettre à jour (`constats-securite-routes-16…` obsolète, plan « RÉSOLU » trompeur).

### Audit 31 — `src/lib/chatter.ts` : 0 P1 / 2 P2 / 3 P3 / 5 Info

- P2-1 — `extraireIdsMentionnes` (`:40-46`) sans filtre d'accès : le déni d'accès ne se joue que sur l'existence → fuite via la boîte de mentions (racine commune à l'audit 30).
- P2-2 — `MENTION_REGEX` (`:34`) accepte des ids non-UUID (36 tirets) → cast 22P02 **après** l'insertion du message → 500 post-commit + doublon au retry.
- P3 : `valeur in CHATTER_ENTITES` remonte la chaîne de prototypes (`:19`, fail-closed aujourd'hui → `Object.hasOwn`), `jetonMention` sans échappement `]`/`(` + spoofing de nom affiché (`:74-76`), 6 tests avec trous (0 test `tableDroitPour`).
- Info : énumération fermée deny-by-default ✓, dédup ids ✓, pas de ReDoS (flag `g` partagé à documenter), échappement React sûr (aucun `dangerouslySetInnerHTML`).

**Total vague 11 : 3 P1 / 6 P2 / 8 P3 / 14 Info.**
**Total cumulé (30 audits livrés) : 31 P1 / 77 P2 / 113 P3 / 142 Info.**

## Constats — vague 12 (audits lecture seule)

### Audit 32 — `src/lib/diffusion.ts` : 1 P1 / 3 P2 / 3 P3 / 4 Info

- **DF-A1 P1** — `diffusion.ts:25-40` + appelant `evenements/[id]/diffusion/route.ts:14,49-50` : `creerLignesDiffusionPourEvenement` s'exécute sans session ni contrôle de `evenements.responsableId` → un `mc` (lecture seule) ou un gestionnaire hors portefeuille provoque des écritures par simple GET avec UUID deviné → **T-042 CONFIRMÉ**. Correction : garde `accesAutorise` + droit `ecriture` dans la route (la fonction sert aussi un script hors HTTP).
- DF-A2 P2 — pas d'onConflictDoNothing malgré `unique(evenementId, plateformeId)` → 500 concurrent. DF-A3 P2 — TOCTOU « communication lancée » (UPDATE non conditionnel, :52-68) → l'invariant « forcée → jamais automatique » violable. DF-A4 P2 — insert + update `evenements.communicationLancee` sans audit.
- P3 : aucun mapping d'erreur PG (23503/22P02 → 500), 0 test sur le fichier, SELECT/INSERT non atomiques + script à détection partielle.
- Info : aucun appel externe/secret (D13 sans objet), table `diffusion` sans `responsableId` (scoper par jointure), `inArray` non borné, **recoupement c411 DF1-DF16 à fusionner avant agrégation**.

### Audit 33 — `src/app/api/chatter/mentions/[id]/lu/route.ts` : 0 P1 / 2 P2 / 4 P3 / 3 Info

- P2-1 — `id` non uuid → 500 (`route.ts:19,27`).
- P2-2 — droit `chatterMentions:ecriture` (`route.ts:16`) alors que `mc`/`pilotage` n'ont que `lecture` et `artiste` rien → auto-marquage 403 pour 3 rôles, et le client (`mentions-notifications.tsx:42-50`) ignore `r.ok` → UI « lu » mensongère. Décision droits = GO requis.
- P3 : update non audité, tests sans assertion sur le filtre `utilisateurId` (le garde-fou central), double lecture session, `/api/chatter/mentions` absent de `PREFIXES_RBAC`.
- Info : codes 401/403/404/204 corrects, marquage strictement sur sa propre mention ✓, ré-marquage non idempotent (écrase `luLe`).

### Audit 34 — `src/app/api/chatter/mentions/non-lues/route.ts` : ARRÊTÉ — verrou `lock-audit-c411-chatter-mentions.md` `Statut: locké` (coord-20261230-160431-c411). Aucun audit réalisé.

**Total vague 12 : 1 P1 / 5 P2 / 7 P3 / 7 Info (2 audits livrés, 1 arrêté sur lock).**
**Total cumulé (32 audits livrés) : 32 P1 / 82 P2 / 120 P3 / 149 Info.**

## Constats — vague 13 (audits lecture seule)

### Audit 35 — `src/app/api/cles-api/[id]/route.ts` : 2 P1 / 3 P2 / 3 P3 / 5 Info

- **P1-1** — `route.ts:22-26` : double garde contradictoire (clé interne S2S + `verifierDroit` par cookie session) alors que l'unique appelant (`cles-api-registre.ts:72-77`) n'envoie aucun cookie et que `proxy.ts:58` exempté → 401 systématique → **révocation de clé inopérante en prod** (`revoqueeLe` reste NULL, une clé compromise continue d'émettre les jetons). Recoupements : k9t4, 3ouu, m7q9, r9en, ff3b (aucun corrigé).
- **P1-2** — `route.ts:42-51` : `revoquerJetonApiPublique` sans appelant hors tests, aucun `jti`/`cleId` persisté, store de révocation = `Map` mémoire par process → même après correction de P1-1, **un jeton volé reste valide 1 h après révocation** (menace T-023).
- P2-1 — `clientId` auto-déclaré dans le corps + `CLES_API_CLE_INTERNE` globale partagée → IDOR trans-locataire si P1-1 corrigé à l'aveugle (les deux sont indissociables). P2-2 — aucune audit de la révocation. P2-3 — gardes mockées dans les tests → P1-1 structurellement invisible.
- P3 — `id` non uuid → 500, re-révoque écrase l'horodatage, `encodeURIComponent` absent côté appelant.
- Info : secret/hash jamais renvoyé ✓, codes complets, garde clé interne `timingSafeEqual` + 503 ✓, 404 uniforme ✓, 5 audits antérieurs sans correctif.

### Audit 36 — `src/lib/diffusion-calcul.ts` : 0 P1 / 2 P2 / 3 P3 / 3 Info

- P2-1 — `totales = 0` → état `complete` (`:53,61,70-71`) qui se propage : badge vert, KPI Pilotage faux, et **déclenche `synchroniserCommunicationLancee` → `communicationLancee = true` sans communication** (`diffusion.ts:50`).
- P2-2 — « Aujourd'hui » par défaut en UTC (`:50`) → J-restants/`enRetard` décalés d'un jour entre 00:00 et 02:00 heure de Paris.
- P3 : ordre de priorité des états diverge du commentaire de spec, aucun contrôle de format date (→ `RangeError` latent), tests 5/5 mais trous (`classeBadgeDiffusion` 0 test, défaut UTC non testé).
- Info : fonction pure conforme au pattern AGENTS ✓, division par zéro gardée, passage d'année géré.

### Audit 37 — `src/app/api/evenements/[id]/diffusion/[ligneId]/route.ts` : INEXISTANTE — « rien à auditer » (le répertoire ne contient que `route.ts`, déjà audité).

**Total vague 13 : 2 P1 / 5 P2 / 6 P3 / 8 Info (2 audits livrés, 1 cible inexistante).**
**Total cumulé (34 audits livrés) : 34 P1 / 87 P2 / 126 P3 / 157 Info.**

## Constats — vague 15 (audits lecture seule)

### Audit 41 — `src/lib/api-publique-v1.ts` : 1 P1 / 2 P2 / 4 P3 / 5 Info

- **P1-1** — `filtrerChamps(ligne, null)` (`:199-211`) renvoie la ligne brute sans `?champs=` → **toutes les colonnes sortent par défaut** (billets : `version`/`statut`/`rangListeAttente` ; contacts : `origineImportId`/`version`) → toute future colonne sera publique par défaut (dérive RGPD silencieuse).
- P2-1 — 0 test de `verifierDroitApiV1` (point d'entrée de sécurité de l'API v1). P2-2 — `id` injecté après le contrôle whitelist (`:131`) sans vérification d'appartenance.
- P3 : pas de `WWW-Authenticate` sur les 401 (RFC 9110), `detail` potentiellement révélateur si adopté sur 403, env absente = 401 silencieux sans journal, clock skew nul sur `expiresAt`.
- Info : Bearer/scope deny-by-default ✓, erreurs sans fuite ✓, curseur opaque non signé mais utilisé en SQL paramétré, 9/9 tests verts, **Info-5 hors périmètre** : POST `public/v1/billets:114` renvoie la ligne complète sans `filtrerChamps`.

### Audit 42 — `src/app/api/parametres-api/cles/route.ts` : 1 P1 / 3 P2 / 3 P3 / 6 Info

- **P1-1** — `route.ts:15-21,46-52` : toute réponse non-2xx du registre (y compris son **401** dû à la double garde `/api/cles-api`) devient `503 "Registre central injoignable"` → création/liste de clés probablement toujours en erreur en prod avec diagnostic faux (conflits #202/#302 ouverts). Correction : arbitrer l'auth S2S + propager le statut réel.
- P2-1 — `request.json()` sans garde → 500. P2-2 — 0 test. P2-3 — émission de secret sans audit (ni côté client, ni côté registre).
- P3 — `scopes` sans bornes, réponse registre castée `as T` non validée, pas de `Cache-Control: no-store` sur le 201 secret.
- Info : la double garde n'est PAS sur cette route (refuté) — couverture triple proxy/RBAC/route ✓, scopes liste fermée ✓, clientId injecté par le conteneur (pas d'IDOR) ✓, secret affiché 1 fois + hashé ✓, D13 ✓ ; même sort sur `cles/[id]` (PATCH révocation → 503).

### Audit 43 — `src/app/api/chatter/[id]/pieces-jointes/route.ts` + `chatter/pieces-jointes/[id]/fichier/route.ts` : 0 P1 / 3 P2 / 9 P3 / 5 Info

- P2-1 — taille vérifiée APRÈS `formData()` intégral, pas de pré-contrôle `Content-Length` ni de 413 → DoS mémoire. P2-2 — `id` non uuid → 500 sur les 2 routes. P2-3 — 0 test sur ces routes.
- P3 (9) — ordre 404 avant 403 (énumération), type validé par en-tête client sans magic bytes, fichier écrit avant l'insert DB sans rollback (orphelins), `readFile` sans catch → 500, aucun contrôle `startsWith(DOSSIER_CHATTER)` sur `cheminFichier`, aucune audit de création, aucune limite de nombre de PJ, `nomOriginal` non borné, pas de `Cache-Control` sur le téléchargement.
- Info : contrôle par ligne conforme au design D-CHAT1 ✓, `/api/chatter` hors `PREFIXES_RBAC`, `artiste` reçoit 403 silencieux sur le composant chatter, aucune route DELETE de PJ, rapport `coord-audit-chatter-20261230.md` (STOP) obsolète.

**Total vague 15 : 2 P1 / 8 P2 / 16 P3 / 16 Info.**
**Total cumulé (39 audits livrés) : 37 P1 / 102 P2 / 151 P3 / 182 Info.**

## Constats — vague 16 (audits lecture seule)

### Audit 44 — `src/lib/sante.ts` (+ `src/app/api/health/route.ts`) : 1 P1 / 1 P2 / 4 P3 / 9 Info

- **P1-1** — `/api/health` est dans `CHEMINS_PUBLICS` et chaque GET anonyme déclenche `select 1` sans aucun rate-limit → saturation du pool Postgres (max 10 connexions) → 503 généralisés (DoS de disponibilité). Correction : `limiteur.ts` + singleflight ~5 s.
- P2-1 — pas de `Cache-Control: no-store` sur la réponse de santé (cache = alerte retardée).
- P3 : catch vide sans journal (MTTR), `Promise.race` n'annule pas la requête DB (fuite de connexion), `delaiMs` non borné, mapping HTTP non testé.
- Info : auth absente = vouu (ADR 0007, healthcheck Docker) ✓, aucune fuite version/env/secret ✓, `select 1` statique ✓, timers propres ✓, `startsWith` exempte aussi `/api/healthfoo` (404 public).

### Audit 45 — `src/app/api/parametres-api/cles/[id]/route.ts` : 1 P1 / 1 P2 / 4 P3 / 3 Info

- **P1-1** — chaîne de révocation inopérante CONFIRMÉE ligne à ligne : navigateur→conteneur OK, conteneur→registre sans cookie → `verifierDroit` côté registre = 401 aplatis en `503 "registre injoignable"` → `revoqueeLe` reste NULL → **une clé compromise continue d'émettre des jetons**. Arbitrage COORD1 requis (contrat S2S, conflits #202/#302/#395).
- P2-1 — 0 test sur `parametres-api/**` et tests registre qui mockent `verifierDroit` → le P1 est invisible en CI.
- P3 — `id` non uuid ni `encodeURIComponent` (500 registre aplati en 503, PATCH potentiel vers un autre chemin), tous les statuts non-2xx aplatis en 503 sans log, aucune audit de révocation, droit divergent route (`suppression`) vs filet RBAC (`ecriture`).
- Info : `refuserSiCleInterneInvalide` volontairement absent ici (correct), `clientId` fixé par env + re-filtré en base (pas d'IDOR), double filet proxy+RBAC conforme, bouton UI qui n'affiche qu'une seule alerte quel que soit le code.

### Audit 46 — `src/lib/chatter-stockage.ts` : 0 P1 / 3 P2 / 5 P3 / 2 Info

- P2-1 — aucune fonction d'IO avec gestion d'erreur FS (les routes font du fs nu → 500 opaque). P2-2 — taille 10 Mo testée APRÈS `formData()` complet, pas de garde `Content-Length`. P2-3 — aucun mécanisme de suppression/cleanup (volume `chatter_data` qui croît à l'infini, fichiers orphelins après échec d'insert).
- P3 — chemin brut sans helper de résolution sûre, MIME basé sur l'en-tête client sans magic bytes, `stockage/` absent de `.gitignore` (fuite par `git add -A` en dev), homonyme `EXTENSIONS_PAR_MIME`, 0 test.
- Info : nom de fichier UUID4 non prédictible ✓, dossier hors `public/` ✓, allowlist MIME fermée (3 entrées) ✓, aucun secret/URL/env ✓, pas de plafond cumulatif = choix délibéré documenté.

**Total vague 16 : 2 P1 / 5 P2 / 13 P3 / 14 Info.**
**Total cumulé (42 audits livrés) : 39 P1 / 107 P2 / 164 P3 / 196 Info.**

## Constats — vague 17 (audits lecture seule)

### Audit 47 — `src/app/api/health/route.ts` : 1 P1 / 1 P2 / 2 P3 / 6 Info

- **P1-1** (confirmé côté route) — `/api/health` dans `CHEMINS_PUBLICS`, chaque GET anonyme prend une connexion du pool postgres.js (max 10) sans rate-limit → DoS de disponibilité générale. Correction : limiteur dédié (`health:<ip>`, ~60/min) + singleflight.
- P2-1 — pas de `Cache-Control: no-store` (cache = alerte `HealthCheckHorsLigne` retardée).
- P3 — 0 test du mapping `ok→200 / degrade→503`, handler sans try/catch global.
- Info : corps minimal sans fuite ✓, `force-dynamic` redondant mais inoffensif, coût `select 1` léger borné à 2 s, en-têtes sécurité via `next.config.ts` ✓, `startsWith` → `/api/healthfoo` (404 public).

### Audit 48 — `src/app/api/communaute/auth/inscription/route.ts` : 1 P1 / 3 P2 / 4 P3 / 3 Info

- **P1-1** — `route.ts:40-48` : 409 « e-mail déjà utilisé » **mort** (enveloppe `DrizzleQueryError`, `code` sur `.cause`) → 500, même racine que les ~27 sites. Correctif transverse unique dans `src/lib/erreurs-postgres.ts` (GO requis).
- P2-1 — **aucun rate-limit sur l'inscription** alors que `connexion` et `login` sont freinés (création de masse de comptes + oracle d'e-mails). P2-2 — `request.json()` avant le try → 500. P2-3 — 0 test.
- P3 — pas d'audit de création de compte, e-mail non normalisé en casse (`validation.ts:586`), `motDePasse`/`email` sans `.max()`, message 409 = oracle d'énumération.
- Info : **rôle par défaut `contributeur` seulement, admin impossible depuis l'inscription** ✓ (contexte réfuté), cookie `session_communaute` httpOnly/secure/lax/12h ✓, `verifierDroit` non applicable (routes auth sans session) ✓.

### Audit 49 — `src/app/api/admin/modules/route.ts` : 1 P1 / 3 P2 / 2 P3 / 2 Info

- **P1-1** — `route.ts:79-103` (POST) et `:132-143` (PATCH) : aucune écriture audité (ni `creerAvecAudit`, ni `consignerAudit`) → catalogue/prix/statuts du store central sans aucune traçabilité.
- P2-1 — `/api/admin` **absent de `PREFIXES_RBAC`** (confirmé) → filet central inopérant, route sur contrôle unique. P2-2 — POST non transactionnel (2 inserts) + course slug → 500 au lieu du 409. P2-3 — 0 test de route.
- P3 — `request.json()` → 500, PATCH `statut: "approuve"` sans stamp `valideLe` (tri store incohérent selon le chemin d'approbation).
- Info : `verifierDroit` deny-by-default conforme (administrateur seul) ✓, validation zod stricte + 409 slug ✓, aucun DELETE (choix produit probable), GET sans pagination (catalogue admin).

**Total vague 17 : 3 P1 / 7 P2 / 8 P3 / 11 Info.**
**Total cumulé (45 audits livrés) : 42 P1 / 114 P2 / 172 P3 / 207 Info.**

## Constats — vague 18 (audits lecture seule)

### Audit 50 — `src/app/api/communaute/auth/connexion/route.ts` : 2 P1 / 2 P2 / 2 P3 / 6 Info

- **P1-1** — `route.ts:17` : `request.json()` non protégé → 500 au lieu du 400 de la sœur `/api/auth/login:32-37`.
- **P1-2** — `route.ts:23` : clé de rate-limit `communaute:${x-forwarded-for}:${email}` → XFF non normalisé (contournable, clé différente à chaque tentative) et clé IP×email sans plafond IP-seul → credential stuffing non freiné. Même faiblesse sur `/api/auth/login:45` (hors périmètre, à réaffecter).
- P2-1 — 0 test de route. P2-2 — aucune traçabilité des échecs (compteur mémoire volatil seul).
- P3 — `identifiantsSchema` sans `.max()`, Map du limiteur non purgée (suivi T-024, locké k3m9 → ne pas y toucher).
- Info : message 401 identique (pas d'énumération) ✓, anti-énumération par timing `HASH_FACTICE` ✓, codes 400/429/401/200 corrects, cookie conforme, requête bornée `.limit(1)`.

### Audit 51 — `src/lib/communaute-auth.ts` : 0 P1 / 2 P2 / 4 P3 / 5 Info

- P2-1 — jeton partagé avec l'ERP (mêmes claims, aucun marqueur de contexte) → un jeton ERP copié dans `session_communaute` passe la vérification (pas d'escalade vers `moderateur`, mais porte d'entrée communauté contournable). Correction : claim `contexte: "communaute"`.
- P2-2 — 7 tests tous nominaux (0 jeton altéré/expiré, 0 assertion d'attributs cookie, 0 test de suppression).
- P3 — durée 12 h dupliquée, cast de rôle sans validation runtime, pas de re-check DB `actif`, env posée en dur dans le test.
- Info : attributs cookie conformes ✓, HMAC `timingSafeEqual` + révocation T-007bis livrée ✓ (liste volatile par processus), erreurs génériques ✓, `path: "/"` plus large que l'usage.

### Audit 52 — `src/app/api/modules/[id]/revue/route.ts` : 2 P1 / 2 P2 / 5 P3 / 7 Info

- **P1-1** — `route.ts:49-67` : 2 UPDATE indépendants sans transaction → état version/module divergent non réparable (déjà P1-D11/M7/9swh).
- **P1-2** — aucun WHERE de transition (`statut="en_revue"`) ni chemin 409 → deux revues concurrentes s'écrasent, un module `suspendu`/`rejete` peut redevenir `approuve` sans condition (grade divergent P1 vs P2 → arbitrage COORD1).
- P2-1 — aucune écriture audité (`grep consignerAudit` = 0 dans `api/modules/**`). P2-2 — 0 test de route (nouveau).
- P3 — `id` non uuid → 500, `request.json()` → 500, approbation avec `capacitesApprouvees=[]` (module public inerte), rejet qui rétrograde un module publié et efface `valideLe`, rejet toujours sans motif (UI n'envoie jamais `commentaireRevue`).
- Info : droit `modules:ecriture` = administrateur seul + double filet RBAC ✓, validation solide, plafond capacités correct, 404 avant écriture, traçabilité partielle (`revuPar`/`revuLe`), voie jumelle `store/modules/[slug]/revue` **verrouillée hdz4** (ne pas réparer partiellement).

**Total vague 18 : 4 P1 / 6 P2 / 11 P3 / 18 Info.**
**Total cumulé (48 audits livrés) : 46 P1 / 120 P2 / 183 P3 / 225 Info.**

## Constats — vague 19 (audits lecture seule)

### Audit 53 — `src/app/api/modules/[id]/suspendre/route.ts` : 2 P1 / 4 P2 / 3 P3 / 4 Info

- **P1-1** — `route.ts:28` : toggle sans machine à états → `soumis → suspendu → approuve` en 2 POST = **publication d'un module jamais revu** au catalogue store (seule une garde UI protège), avec `valideLe NULL` = module fantôme en tête du tri `NULLS FIRST` (M16/P1-D12 confirmé).
- **P1-2** — `route.ts:30-34` : bascule sans transaction ni `consignerAudit` (et `modules` sans colonne `version` → `modifierAvecAudit` inapplicable) → impossible de reconstituer qui a suspendu quoi.
- P2 : TOCTOU (UPDATE sans WHERE de transition, retour non vérifié), POST non idempotent (retry = action inversée), `id` non uuid → 500, suspension incomplète (versions restent `approuve` → binaire toujours exécutable).
- P3 : 0 test, corps ignoré/non validé, requêtes DB sans try/catch.
- Info : `verifierDroit` `modules:ecriture` administrateur seul + filet RBAC ✓, `valideLe` non touché, réponse brute sans secret.

### Audit 54 — `src/app/api/modules/[id]/executer/route.ts` : 0 P1 / 5 P2 / 7 P3 / 7 Info

- P2 : `id` non uuid → 500, select/`readFile`/`executerModule` hors try → 500 (jamais de 404), corps non borné (pas de garde `Content-Length` → DoS mémoire), **module `suspendu` toujours exécutable** (jointure `modules.statut` absente, la jumelle store la fait), 0 test.
- P3 : 409 au lieu de 404, aucun rate-limit sur l'exécution WASM (CPU), `wasmHacheSha256` jamais re-vérifié (contrat documenté non implémenté), aucune audit d'exécution, tri `revuLe DESC` = `NULLS FIRST`, `contexteClient` codé en dur, « registre central uniquement » non appliqué côté serveur.
- Info : `verifierDroit` en tête + double filet ✓, sandbox saine (WASI off, hôtes fermés, 1 Mo, 2 s) ✓, 0 appel externe (D13 sans objet) ✓, route orpheline (aucun appelant), doc `etat-courant.md:50` obsolète (« lecture » vs `ecriture` réel).

### Audit 55 — `src/app/api/auth/login/route.ts` : 0 P1 / 2 P2 / 6 P3 / 4 Info

- P2-1 — clé `IP:email` sans plafond IP-seul (confirmé) → attaque distribuée ou balayage d'e-mails illimité. P2-2 — 1re valeur XFF falsifiable si l'app joignable hors proxy (conditionnel) → 429 neutralisé (à traiter avec T-024/T-025 lockés, ne pas fixer seul).
- P3 : repli clé `inconnue:<email>` = lockout DoS du compte, aucune journalisation des échecs, 0 test de route, e-mail non normalisé en casse, corps non borné + validation avant limiteur (bypass partiel par requêtes 400), **le 429 est écrasé par l'UI login** (affiche toujours « Identifiants invalides »).
- Info : **contexte transmis réfuté** — XFF déjà normalisé ici, message 401 unique ✓, hash factice anti-timing ✓, JSON protégé ✓, cookie conforme ✓, 429 avant DB + reset au succès ✓ ; `src/lib/auth.ts` non ouvert ; `limiteur.ts` mémoire = T-024 locké.

**Total vague 19 : 2 P1 / 11 P2 / 16 P3 / 15 Info.**
**Total cumulé (51 audits livrés) : 48 P1 / 131 P2 / 199 P3 / 240 Info.**

## Constats — vague 20 (audits lecture seule)

### Audit 56 — `src/lib/modules-sandbox.ts` : 3 P1 / 4 P2 / 2 P3 / 4 Info

- **P1-1** — `modules-sandbox.ts:69` : `timeoutMs: 2000` sans `runInWorker: true` → le SDK Extism rc13 **rejette systématiquement** `createPlugin` (`TypeError: "timeout" requires "runInWorker"`, vérifié empiriquement) → **exécution des modules 100 % cassée en prod, en 500**.
- **P1-2** — `createPlugin` + `construireFonctionsHote` appelés hors du `try` (l.62-72 vs l.74) → toute exception sort en 500 au lieu du 422 contractuel, `finally plugin.close()` jamais atteint.
- **P1-3** — hachage SHA-256 du binaire (`wasmHacheSha256`) **jamais re-vérifié** à l'exécution → TOCTOU disque, contournement possible de la revue d'approbation.
- P2 : `memory.maxPages` ne borne PAS la mémoire guest (commentaire inexact, DoS possible), entrées/sorties non bornées, message d'erreur brut renvoyé au client (fuite d'implémentation), 0 test d'exécution (raison pour laquelle P1-1 est passé inaperçu).
- P3 : `plugin.close()` peut masquer le résultat, `capacitesApprouvees` non typé défensivement.
- Info : allowlist D3 ✓, `useWasi: false` ✓, `allowedHosts: []` + `allowedPaths: {}` ✓ (aucune fuite réseau/disque/env), format d'entrée borné.

### Audit 57 — `src/app/api/modules-actifs/[slug]/executer/route.ts` : 1 P1 / 3 P2 / 5 P3 / 7 Info

- **P1-1 (connu/redondé)** — aucun `verifierDroit` (seule une session) et `/api/modules-actifs` absent de `PREFIXES_RBAC` (`correspond()` exige une frontière `/`) → `artiste`/`pilotage`/`editeur` peuvent déclencher une exécution, à l'encontre du deny-by-default (atténué : capacités lecture seule, abonnement contrôlé amont, sandbox bornée). Q213/Q294 ouverte.
- P2-1 — `request.json()` non canonné → 500. P2-2 — `entree: z.unknown()` non bornée + corps sans plafond (DoS). P2-3 (nouveau) — commentaire annonçant `redirect: "error"` + filtre `raisonPropageable` **non implémenté** → `X-REGISTRE-SECRET` réexpédié vers un hôte d'un 3xx.
- P3 : slug brut sans zod, tous les échecs amont recompilés en 503 (404/403/422/401 perdus), 0 test, aucun rate-limit, indexation `RAISONS_CONNUES[brut]` sans garde `hasOwnProperty` côté UI (crash React possible).
- Info : route orpheline confirmée pour l'autre porte, D13 conforme (timeout 5 s, replis, secret fail-closed), T-031/035 non régressés, page `/modules-actifs` protégée par session.

### Audit 58 — `src/app/login/page.tsx` : ARRÊTÉ — verrou `lock-t046b-audit-recon.md` `Statut: locké` (recon-t046b, périmètre `/login`). Aucun audit réalisé.

**Total vague 20 : 4 P1 / 7 P2 / 7 P3 / 11 Info (2 audits livrés, 1 arrêté sur lock).**
**Total cumulé (53 audits livrés) : 52 P1 / 138 P2 / 206 P3 / 251 Info.**

## Constats — vague 21 (audits lecture seule)

### Audit 59 — `src/lib/modules-capacites.ts` : 0 P1 / 2 P2 / 4 P3 / 4 Info

- P2-1 — rien n'oblige une capacité ajoutée à la liste à avoir une branche hôte sandbox correspondante (capacité « fantôme » silencieuse) → test itératif liste↔sandbox. P2-2 — `z.enum(CAPACITES_DISPONIBLES)` jamais testé (`validation.test.ts`).
- P3 : aucun test dédié, `contexteClient` codé en dur dans `executer`, filtre de revue qui n'intersecte pas la liste fermée (défense en profondeur), Map « dernière `en_revue` gagne » incohérente avec le tri de la revue.
- Info : source unique + deny-by-default réel en 3 points ✓, `text[] NOT NULL` (pas de null à gérer) ✓, UI échappée ✓, règle de classification déjà documentée en tête de fichier.

### Audit 60 — `src/app/api/modules/[id]/wasm/route.ts` : 0 P1 / 7 P2 / 3 P3 / 6 Info

- P2 (W1) — **contrôle d'intégrité mort** : `wasmHacheSha256` écrit (`route.ts:71`) jamais relu (2 occurrences dans tout `src/`) → TOCTOU disque, contrat `schema.ts:340` non tenu (gradé P2, cohérent K1/M25/SB4).
- W2 — corps bufferisé avant contrôle de taille, pas de garde `Content-Length`. W3 — validation limitée à 4 octets, pas de `WebAssembly.validate`. W4 — anciens binaires jamais purgés (`unlink` absent, purge hebdo hors `wasm-modules`, commentaire « remplace » trompeur). W5 — écriture disque non compensée si l'update échoue. W6 — aucune audit du dépôt d'un binaire exécutable. W7 — zéro test sur toute la famille `api/modules/**`.
- P3 — `id` non uuid → 500, `formData()` sans try → 500, 201 = ligne complète (fuite de `wasmChemin` absolu) + WHERE sans `eq(statut,"approuve")` + 201 vide possible.
- Info : `verifierDroit` + filet RBAC + proxy = 3 niveaux ✓, chemin UUID hors `public/` ✓, codes 400×3/409/201, **route orpheline** (aucun appelant), tri `revuLe DESC` = `NULLS FIRST`.

### Audit 61 — `src/app/api/store/modules/[slug]/executer/route.ts` : 1 P1 / 3 P2 / 4 P3 / 4 Info

- **P1-1** — aucun `route.test.ts` alors que la matrice de codes (503/401/400/403×2/404×2/409×2/500/422) et les 2 gardes IDOR sont testables sur le modèle de la jumelle `activer/route.test.ts`.
- P2-1 — `executerModule` appelé hors `try` (`route.ts:173-182`) + `createPlugin` hors du try interne → 500 non-JSON sur binaire corrompu. P2-2 — comparaison `secret !== REGISTRE_SECRET` non `timingSafeEqual` (contrairement au reste de la codebase). P2-3 — `entree` sans borne de taille.
- P3 — aucune trace d'exécution, aucun limiteur, `readFile` en échec → 500 au lieu de 409, `deploiements.limit(1)` sans tri (non déterministe).
- Info : auth `X-REGISTRE-SECRET`+`X-CLIENT-ID` conforme D13 ✓, double contrôle anti-IDOR ✓, filtre `approuve`→404 + abonnement→403 + WASM→409 confirmés ✓, matrice de codes complète avec 422 ✓.

**Total vague 21 : 1 P1 / 12 P2 / 11 P3 / 14 Info.**
**Total cumulé (56 audits livrés) : 53 P1 / 150 P2 / 217 P3 / 265 Info.**

## Constats — vague 22 (audits lecture seule)

### Audit 62 — `src/app/api/store/modules/[slug]/activer/route.ts` : 0 P1 / 2 P2 / 6 P3 / 4 Info

- P2-1 — `secret !== REGISTRE_SECRET` non `timingSafeEqual` (`route.ts:23-26`), contrairement à la convention (`cle-interne.ts`, `webhooks.ts`, `brevo/reserver-envoi`) ; même faiblesse sur la jumelle `executer`. P2-2 — aucun contrôle `modules.statut === "approuve"` avant activation → un module brouillon/rejeté/suspendu peut recevoir un abonnement actif (la jumelle refuse, incohérence de porte).
- P3 : TOCTOU select/upsert hors transaction (201/200 erroné), prix non re-normalisé à 0 à la réactivation, commentaire faux sur `clientId` (le schéma l'exige bien), oracle 404/403 (existence avant appartenance), aucune trace d'activation, 2 cas de tests manquants (module payant, `clientId` invalide).
- Info : idempotence upsert conforme (contrainte unique + 201/200 testés) ✓, `X-CLIENT-ID` comparé strictement ✓, pas d'appelant in-repo (route appelée hors dépôt ?), pas de rate-limit.

### Audit 63 — `src/app/api/modules/route.ts` : 0 P1 / 2 P2 / 5 P3 / 5 Info

- P2-1 — Map des capacités `en_revue` sans `orderBy` (incohérent avec `desc(soumisLe)` de la revue) — **atteignabilité nulle aujourd'hui** (invariant ≤1 version `en_revue` tenu par construction) → P2 et non P1. P2-2 — 0 test, logique inline hors du pattern « fonctions pures testables ».
- P3 — liste non bornée, `auteurEmail` exposé mais jamais affiché (minimisation RGPD), 2 requêtes séquentielles, tri `createdAt` vs `soumisLe` (vue admin jumelle), `capacitesDemandees` fondé sur le statut de version sans croiser le statut de module.
- Info : `verifierDroit(lecture)` + double filet RBAC ✓, pas de brouillon exposé (route admin-only, publication = `store/modules`) ✓, lecture seule (pas d'audit requis) ; **Info-5 à affecter** : matrice `modulesSignalements` (mc/pilotage en lecture) **inatteignable** — la route mappe sur `modules` (admin seul).

### Audit 64 — `src/app/api/store/modules/route.ts` : 1 P1 / 3 P2 / 5 P3 / 5 Info

- **P1-1** — `route.ts:30-96` : POST 100 % anonyme sans aucun rate-limit (`verifierDroit` absent = vouu pour le store, mais aucun `estLimite`, aucun middleware, aucune règle Traefik) → 3 INSERT après 3 SELECT par appel, seul endpoint d'écriture anonyme sans filet → remplissage base/file de modération, DoS.
- P2-1 — tri `desc(valideLe)` = `NULLS FIRST` (confirmé) : un module approuvé via le PATCH admin (qui n'écrit jamais `valideLe`) remonte en tête — **même motif aux 2 autres endroits** (`api/store/route.ts:26`, `store/page.tsx:20`) → corriger les 3. P2-2 — 0 test de route (les 4 sœurs ont leur test). P2-3 — squatting de slug définitif (409 quel que soit le statut, pas d'expiration) amplifié par P1-1.
- P3 — `request.json()` → 500, `prixMensuelCentimes` sans `.max()` (overflow integer PG → 500), 3 écritures sans transaction, TOCTOU slug → 500 au lieu de 409, GET sans limite ni try/catch.
- Info : GET public sans fuite de champ interne (liste blanche 6 champs) ✓, filtre `statut='approuve'` strict ✓, réponse POST = ligne complète (sensibilité faible), incohérence d'autorisation entre les 3 chemins du catalogue (à clarifier avec l'architecte), guideline sans tie-breaker.

**Total vague 22 : 1 P1 / 7 P2 / 16 P3 / 14 Info.**
**Total cumulé (59 audits livrés) : 54 P1 / 157 P2 / 233 P3 / 279 Info.**

## Constats — vague 23 (audits lecture seule)

### Audit 65 — `src/app/api/store/modules/mes-abonnements/route.ts` : 1 P1 / 3 P2 / 3 P3 / 3 Info

- **P1-1** — `route.ts:11-33` : GET **zéro-authentification** avec `clientId` auto-déclaré en query → IDOR trans-tenant (n'importe qui lit l'état contractuel d'un autre client). Les 3 filets sont neutralisés : `/api/store` dans `CHEMINS_PUBLICS` (session+RBAC court-circuités), aucun préfixe `/api/store` dans `PREFIXES_RBAC`, aucun contrôle route. Le commentaire promet « même principe que executer et licence/verifier » alors que rien n'est appliqué. Correction : `X-REGISTRE-SECRET` à temps constant (modèle T-028 `licence/verifier`) + mise à jour de `listerModulesSouscritsDistant()` avec repli D13. Chantier S2S atomique déjà ouvert (#54/#177, synthèse P1-A02).
- P2-1 — oracle d'existence d'abonnements sans auth (400/200 vide/200 plein). P2-2 — `clientId` non validé en uuid. P2-3 — 0 test de route.
- P3 — requête sans try/catch (500 non JSON), réponse nue sans borne ni tri, commentaire faux.
- Info : aucune écriture (audit non applicable) ✓, pas de montant ni PII exposés (liste blanche 4 champs), consommateur D13 déjà strict (anti-poisonnement), convergent ff3b/3ouu/hdz4.

### Audit 66 — `src/app/api/modules/signalements/route.ts` (+ `[id]`) : 1 P1 / 3 P2 / 4 P3 / 4 Info

- **P1-1** — `route.ts:9` et `[id]/route.ts:12` : `verifierDroit("modules", …)` au lieu de `"modulesSignalements"` → **droits morts confirmés** : `mc`/`pilotage`/`gestionnaire` reçoivent 403 alors que la matrice leur accorde `lecture` (+ `ecriture` gestionnaire). Dérive vers MOINS d'accès (pas de faille d'ouverture). Correction : changer la table dans les 2 routes + aligner la nav (`barre-navigation.tsx:91-96` filtre aussi sur `modules`).
- P2-1 — 0 test sur le périmètre. P2-2 — POST anonyme du store sans rate-limit ni dédup (flood de la file de modération). P2-3 — PATCH sans machine à états (`ouvert` exclu, toute transition acceptée, `traitePar/traiteLe` écrasés).
- P3 — GET sans pagination/filtre (PII `emailSignalant` en clair), GET sans try/catch, nav qui rend le P1 invisible côté UI, échecs API silencieux dans l'UI.
- Info : codes GET 401/403/200 ✓, PII à masquer AVANT d'ouvrir les droits, aucune table d'audit dans le registre (cohérent), périmètre respecté.

### Audit 67 — `src/app/api/store/modules/[slug]/signalements/[signalementId]/route.ts` : 0 P1 / 3 P2 / 5 P3 / 6 Info

- P2-1 — double contrôle RBAC absent sur tout `/api/store` (risque structurel, aucun trou actuel — la route a le bon garde `modulesSignalements:ecriture`). P2-2 — écriture de modération sans transaction ni audit (`traitePar/traiteLe` écrasés). P2-3 — **`slug` ignoré** : aucun rattachement signalement↔module (contrat d'URL trompeur, divergence de grade P2/P3 à arbitrer Q23).
- P3 — `signalementId` non uuid → 500, `request.json()` → 500, transitions libres sans 409 (réouverture silencieuse, plan produit `ouvert→en_cours→resolu|rejete` non codé), course select→update (200 trompeur), 5 cas de tests manquants (6/6 verts aujourd'hui, tsc/eslint OK).
- Info : re-vérification de session morte mais inoffensive, PATCH seul (405), PII dans la réponse (modérateur autorisé), **aucun lien signalement→suspension du module** (acte manuel séparé, à documenter), doublon console RBAC divergent (Q3 en attente).

**Total vague 23 : 2 P1 / 9 P2 / 12 P3 / 13 Info.**
**Total cumulé (62 audits livrés) : 56 P1 / 166 P2 / 245 P3 / 292 Info.**

## Constats — vague 24 (audits lecture seule)

### Audit 68 — `src/app/api/store/commandes/route.ts` : 2 P1 / 4 P2 / 5 P3 / 6 Info

- **P1-1** — `route.ts:25,39` (GET : `clientId` choisi en query) et `:57-66,90-98` (POST : `clientId` déduit d'un `sousDomaine` du corps) : aucun lien appelant↔client → tout rôle avec `commandes` (admin/gestionnaire/pilotage) listecrée des commandes pour n'importe quel client (fuite de montants, création cross-client).
- **P1-2** — `route.ts:14-18` vs `:20,46` : commentaire promettant un appel S2S « sans session » alors que l'unique garde est `verifierDroit` (cookie requis) → **401 systématique** pour le chemin documenté ; aucun appelant dans le repo. Choix de modèle d'auth = GO requis.
- P2-1 — écriture non atomique (`creerAvecAudit` committe, insert lignes hors transaction → commande orpheline payable). P2-2 — modules non `approuve` commandables (pas de filtre statut). P2-3 — `request.json()` → 500. P2-4 — tests sans les cas 404/409 ni l'assertion « montant recalculé serveur ».
- P3 — `clientId` non uuid → 500, GET non paginé, doublons `moduleIds` → 404 trompeur, lignes non auditées, pas de rate-limit ni `.max()` sur `moduleIds`.
- Info : montant 100 % serveur ✓, `creerAvecAudit` sur la commande ✓, MATRICE deny-by-default ✓, requêtes paramétrées ✓, rapport do0t antérieur toujours d'actualité (éviter le double comptage).

### Audit 69 — `src/app/api/store/modules/[slug]/commandes/route.ts` : 1 P1 / 4 P2 / 2 P3 / 3 Info

- **P1-1** — `route.ts:158-174,179-193` : garde anti-doublon qui vérifie l'**abonnement** (créé seulement après paiement) au lieu de la commande, aucun `UNIQUE (client_id, module_id)` sur `commandes_modules`, fenêtre non verrouillée → **commandes dupliquées `en_attente` → encaissements Stripe doublons**. Correction : `FOR UPDATE` ou unicité partielle SQL.
- P2-1 — insert ligne hors transaction (commentaire « ensemble ou pas du tout » faux). P2-2 — GET non paginé. P2-3 (nouveau, régression `557e608`) — schéma zod **recopié inline** au lieu de `commandeModuleManuelleSchema` + `as { clientId: string }` qui neutralise le typage. P2-4 — 0 test.
- P3 — insert ligne non audité, FK non maîtrisée → 500.
- Info : RBAC 2 verbes ✓, montant serveur ✓, JSON gardé ✓, codes complets, devise implicite `eur`, GET `clientId` inexistant → `200 []`.

### Audit 70 — `src/app/api/store/modules/[slug]/signalements/route.ts` : 3 P1 / 4 P2 / 3 P3 / 5 Info

- **P1-1** — POST 100 % anonyme sans aucun rate-limit (`verifierDebit` ni `estLimite` absents) → flood possible. **P1-2** — aucune dédup, aucun index unique sur `(module_id, motif, emailSignalant)` → file de modération sature. **P1-3** — 0 test sur la route.
- P2-1 — signalement accepté sur module `brouillon`/`rejete`/`suspendu` (pas de filtre `statut`, alors que la route `commandes` refuse avec 409) + oracle d'existence. P2-2 — `request.json()` non borné (DoS mémoire) et → 500 (modèle `lireCorpsJson` déjà dispo). P2-3 — aucune écriture auditable. P2-4 — `emailSignalant` sans `.max(320)`.
- P3 — validation APRÈS lookup DB (404 = oracle avec corps garbage), 201 = ligne interne complète, déviation `verifierDroit` justifiée mais non encadrée.
- Info : codes 404/400/201 ✓, pas de fuite majeure, **route sœur communauté `communaute/contributions/[id]/signalements` a les mêmes lacunes** (à auditer).

**Total vague 24 : 6 P1 / 12 P2 / 10 P3 / 14 Info.**
**Total cumulé (65 audits livrés) : 62 P1 / 178 P2 / 255 P3 / 306 Info.**

## Constats — vague 25 (audits lecture seule)

### Audit 71 — `src/app/api/communaute/contributions/[id]/signalements/route.ts` : 2 P1 / 5 P2 / 3 P3 / 3 Info

- **P1-1** — POST 100 % anonyme (commentaire « signaler ne requiert aucun compte » = vouu, **contexte « session requise » REFUTÉ**) sans aucun `estLimite` → flood illimité. **P1-2** — aucun dédup ni index unique sur `(contributionId, motif, description)` → pas de 409 possible, flood idempotent, file de modération noyée.
- P2 — aucune écriture auditable (`creerAvecAudit` absent), garde 404 AVANT le parse (oracle d'existence) + aucun filtre `statut = "publie"` (signalement sur `soumis`/`rejete` possible), `request.json()` → 500, `params.id` non uuid → 500, 0 test.
- P3 — bouton UI jamais désactivé (multi-clics), course SELECT→INSERT (FK → 500), `signaleParEmail` stocké en clair sans usage ni mention RGPD.
- Info : aucune table communautaire dans la MATRICE (système séparé à confirmer en architecture), 201 = ligne brute, codes 201/400/404 seulement.

### Audit 72 — `src/app/api/communaute/contributions/[id]/route.ts` : 0 P1 / 5 P2 / 6 P3 / 4 Info

- **Contexte réfuté en partie** : l'ownership EST vérifié dans les 3 handlers (GET 404, PATCH/DELETE 403) — « jamais aligné » est faux.
- P2-1 — TOCTOU : UPDATE auteur sans `AND statut = 'soumis'` → une décision de modération (publication + motif) est écrasée silencieusement ; pas de colonne `version`. P2-2 — DELETE sans garde de statut, sans try/catch, **sans audit**, cascade des signalements effacée sans trace. P2-3 — `request.json()` → 500 (avant même le contrôle d'ownership). P2-4 — `params.id` non uuid → 500 sur les 3 handlers, y compris le GET public. P2-5 — 0 test.
- P3 — GET = UPDATE `vues+1` anonyme illimité sans `AND statut='publie'` (200 vide possible), incohérence 404/403 (énumération), `.returning()` vide → 200 undefined, `motifDecision` facultatif pour `rejete`, branche modérateur inaccessible sans `statut` string, aucune machine à états modérateur.
- Info : cast de rôle sans validation, `contributeurId` exposé dans le GET public, système communautaire hors MATRICE (transverse), codes complets sauf 500.

### Audit 73 — `src/app/api/communaute/contributions/route.ts` : 0 P1 / 3 P2 / 5 P3 / 6 Info

- P2-1 — confusion de jeton confirmée au niveau enveloppe (mêmes fonctions que le cookie ERP, sans audience) → POST avec jeton ERP = **500 FK** non catché, `?mine=1` = liste vide silencieuse. P2-2 — aucun rate-limit ni dédup sur le POST (déjà tracé T5). P2-3 — session non revalidée en base (12 h, `actif` jamais revérifié à l'écriture).
- P3 — `request.json()` → 500, aucune audit de création, GET non bornés (public + `?mine=1`), `select()` complet expose `motifDecision`/`contributeurId` en liste publique, 0 test.
- Info : filtre `statut='publie'` strict ✓, `?mine=1` bien scopé ✓, statut `soumis` forcé par défaut DB ✓, `type` invalide ignoré silencieusement, codes 200/201/401/400 seulement, SameSite lax (pas de CSRF notable).

**Total vague 25 : 2 P1 / 13 P2 / 14 P3 / 13 Info.**
**Total cumulé (68 audits livrés) : 64 P1 / 191 P2 / 269 P3 / 319 Info.**

## Constats — vague 26 (audits lecture seule)

### Audit 74 — `src/app/api/communaute/moderation/route.ts` : 0 P1 / 3 P2 / 3 P3 / 6 Info

- P2-1 — décisions de modération non auditées (les 2 PATCH écrivent `statut`/`motifDecision` sans historique ; aucune table d'audit dans le projet) → impossible de prouver/contester. P2-2 — route dupliquée et **non consommée** (la page lit la DB directement, 0 `fetch`) → divergence silencieuse future. P2-3 — 0 test (0 handler de décision testé).
- P3 — listes non bornées, rôle modérateur figé 12 h dans le jeton (révocation effective seulement à expiration), aucun rate-limit sur le GET.
- Info : `verifierModerateur` en tête (401/403 JSON) ✓, PII `signaleParEmail` exclue de la liste ✓, **file globale multi-clients** (choix d'architecture à confirmer), codes 401/403 seulement, concordance avec l'audit existant (E1/E2) + nouveau P2-2.

### Audit 75 — `src/app/evenements/page.tsx` : 1 P1 / 1 P2 / 0 P3 / 3 Info

- **P1-1 CONFIRMÉ** — `page.tsx:13-18,25-29` : session **jamais lue** (0 import cookies/`verifierJetonSession`) et requête DB sans aucun `clauseResponsable`/`accesAutorise` alors que l'API (`api/evenements/route.ts:20`) filtre → un `gestionnaire`/`mc` voit **tout le portefeuille** dans l'UI (y compris archives), un `artiste` voit la liste complète alors que l'API lui renverrait 403 → divergence UI/API + fuite inter-équipes. Correction : lire le cookie session + composer `and(archive=false, clauseResponsable(...))`.
- P2-1 — requête non bornée (archives = tout l'historique) + filtre « retard » appliqué en mémoire après coup.
- Info : échappement JSX conforme (aucun `dangerouslySetInnerHTML`, liens uuid, filtres via `URLSearchParams`), 0 test = normal pour une page, params non validés mais sûrs.

### Audit 76 — `src/app/api/pages-publiques/route.ts` : 0 P1 / 4 P2 / 5 P3 / 7 Info

- Auth/RBAC **conforme** (verifierDroit en 1re instruction, MATRICE admin+gestionnaire, filet RBAC présent, hors `CHEMINS_PUBLICS`, droits avant parse) — aucun P1.
- P2 (tous **déjà tracés et ouverts** chez 9swh/az2a/k9t4/ff3b → passer en correction, ne pas re-auditer) : insert non audité (`creerAvecAudit` absent), TOCTOU quota pages (count→insert hors transaction = plafond contournable en rafale), `date` sans `dateSchema` (→ 500 `22007`), `urlPhotoValide` contournable par octets de contrôle (correction à porter dans `texte-riche.ts`).
- P3 — `request.json()` → 500, GET non paginé, `Number()` sans garde sur les plafonds env (`NaN` = fail-open dev), `contenu`/`photoUrls` sans `.max()`, 0 test de route.
- Info : codes 401/403/400/409/201 ✓, quota helper + 6 tests ✓, upload = route sœur distincte (déjà auditée), contenu échappé au rendu par `rendreTexteRiche` ✓, `joursValiditePages` dupliqué 3× (fail-closed amorti).

**Total vague 26 : 1 P1 / 8 P2 / 8 P3 / 16 Info.**
**Total cumulé (71 audits livrés) : 65 P1 / 199 P2 / 277 P3 / 335 Info.**

---

## Constats — vague 27 (audits lecture seule — pages RSC sans garde)

### Audit 77 — `src/app/artistes/page.tsx` : 2 P1 / 1 P2 / 1 P3 / 4 Info

- **P1-1** — session/role **jamais vérifiés** (imports limités à link/db/schema) : `mc`, `artiste`, `pilotage`, `editeur` lisent la liste en URL directe (noms, statuts sociaux, UUID en href) alors que l'API homologue leur renvoie 403. **P1-2** — `db.select()` sans aucun `.where` alors que l'API applique `clauseResponsable` → le gestionnaire voit le portefeuille de ses collègues.
- P2-1 — `select()` complet (8/11 colonnes chargées, jamais rendues — pas de fuite navigateur avérée, risque latent + RGPD). P3-1 — requête non bornée ni triée (`force-dynamic`).
- Info : échappement JSX OK, accès anonyme exclu (proxy), **déjà couvert eaa3/ff3b/7k2m → dédup conflit #372 avant correction**.

### Audit 78 — `src/app/artistes/[id]/page.tsx` : 1 P1 / 2 P2 / 3 P3 / 5 Info

- **P1-1** — `page.tsx:15-25` : session jamais lue, aucun `accesAutorise` → la fiche (nom/email/téléphone/statut social) s'ouvre en 200 pour un gestionnaire hors portefeuille alors que l'API renvoie 404 (contexte confirmé). **Dédup obligatoire** : 7k2m P1-3, eaa3 C1/C2, c411 P2, conflits #31/#372 ouverts → ne pas recompter sans arbitrage.
- P2-1 — aucun contrôle de rôle côté page (MATRICE contournée par URL ; calibration P1 vs P2 divergente c411/ff3b → P2 retenu en alignement majoritaire). P2-2 — ligne complète sérialisée dans le payload RSC (`telephone`, `justificatifStatut` non affichés mais présents ; correctif déjà écrit par eaa3).
- P3 — `id` non uuid → 500, `<Chatter>` sans branche 403 (« Chargement… » éternel), 0 test.
- Info : auth globale OK via `proxy.ts` (Next 16, pas `middleware.ts` — piège documenté), requête `.limit(1)` bornée, échappement OK, écritures bien protégées (PATCH `clauseResponsable`, DELETE admin seul), 2 constats seulement réellement nouveaux.

### Audit 79 — `src/app/evenements/[id]/page.tsx` : 2 P1 / 2 P2 / 3 P3 / 6 Info

- **P1-1** — `page.tsx:18-26` : aucun `accesAutorise`/`clauseResponsable` → fiche complète (nom, date, statut, communication, checklist, Chatter) en 200 pour un gestionnaire hors portefeuille alors que l'API fait 404. **P1-2** — aucun `estAutorise(role, "evenements", "lecture")` côté page → `artiste`/`editeur` lisent la fiche (MATRICE les exclut).
- P2-1 — GET `api/evenements/[id]/diffusion` sans `accesAutorise` (livre plateformes/statuts/URLs pour n'importe quel id) — **route hors périmètre → à transmettre**. P2-2 — PATCH `api/diffusion/[id]` sans appartenance de la ligne au portefeuille → écriture croisée + recalcul `communicationLancee` sur l'événement d'autrui — **hors périmètre → à transmettre**.
- P3 — boutons Enregistrer/Suppression affichés aux rôles lecture seule, double-clic sur la checklist, libellé d'état potentiellement `undefined`.
- Info : auth OK via proxy (contexte « page sans session » réfuté), échappement OK, PII faible, requêtes bornées, **recouvrement avec 4b17 (2 P1) et eaa3 → fusionner avant correction**.

**Total vague 27 : 5 P1 / 5 P2 / 7 P3 / 15 Info.**
**Total cumulé (74 audits livrés) : 70 P1 / 204 P2 / 284 P3 / 350 Info.**

## Constats — vague 28 (audits lecture seule)

### Audit 80 — `src/app/billets/page.tsx` : 2 P1 / 2 P2 / 3 P3 / 4 Info

- **P1-1** — aucune lecture de session ni `estAutorise(role, "billets", "lecture")` → un `artiste`/`editeur` (exclus de la MATRICE) lit la liste complète en URL directe. **P1-2** — `db.select()` sans `.where` (aucun join `contacts.responsableId`) → fuite inter-portefeuille. **Rectification** : l'API liste `api/billets/route.ts:15` ne filtre pas non plus (seul le détail `[id]` contrôle par ligne) — corriger page ET API ensemble sinon nouvelle divergence.
- P2 — requête non bornée (table `billets` = la plus grosse), `contactNom` affiché à des rôles sans `contacts:lecture` (réidentification possible, masquer).
- P3 — pas d'état vide, lien « Nouveau billet » visible en lecture seule, duplication page/API à factoriser.
- Info : échappement OK, accès anonyme infirmé (proxy), `force-dynamic` correct, `data-openreplay-obscured` sur le prix mais pas sur `contactNom`.

### Audit 81 — `src/app/pilotage/page.tsx` : 0 P1 / 2 P2 / 3 P3 / 10 Info

- **Modèle de garde CONFIRMÉ** (`page.tsx:63-77` : session + rôles + `redirect` avant toute requête) et lecture seule respectée (0 écriture).
- P2-1 — **mais aucun `clauseResponsable`** : le gestionnaire (autorisé par la garde) agrège et voit les événements d'autres portefeuilles (KPI, tableau diffusion `:311-330`) alors que l'API filtre → seul `evenements` des 7 tables est concerné. P2-2 — liste de rôles codée en dur au lieu de `estAutorise(role, "tableauBord", "lecture")` (dérive future).
- P3 — 7 selects non bornés + `mouvements` chargé 2×, `Infinity` possible dans les sommes, incohérence de filtre archivés entre cartes.
- Info : aucune PII affichée ✓, échappement ✓, `inArray` borné ✓, cohérence MATRICE ✓, 4 dédups (sens inversé, UTC, états vides traités, 0/0 diffusion).

### Audit 82 — `src/app/api/moi/paiements/route.ts` : 0 P1 / 3 P2 / 2 P3 / 5 Info

- **IDOR structurellement impossible** (session exigée ×2, `artisteId` relu en base, projection minimale) — dérogation `verifierDroit` documentée et conforme au patron self-service.
- P2-1 — rôle et `actif` lus dans le jeton, jamais revalidés en base (fenêtre 12 h après désactivation/déclassement). P2-2 — 0 test sur une règle anti-IDOR. P2-3 — **logique dupliquée avec `/mes-paiements` qui, elle, ne teste PAS `role === "artiste"`** → un gestionnaire lié à un artiste lit ses paiements via la page (défaut actif côté page, hors périmètre ici → à replanifier).
- P3 — liste non bornée, requêtes sans try/catch (500 hors convention).
- Info : 401 redondant = défense en profondeur, codes 401/403/200 `[]` fail-closed, aucune PII d'autrui, audit non requis (GET seul), pas de `Cache-Control` nécessaire.

**Total vague 28 : 2 P1 / 7 P2 / 8 P3 / 19 Info.**
**Total cumulé (77 audits livrés) : 72 P1 / 211 P2 / 292 P3 / 369 Info.**

## Constats — vague 29 (audits lecture seule — famille self-service /api/moi/*)

### Audit 83 — `src/app/mes-paiements/page.tsx` : 1 P1 / 2 P2 / 3 P3 / 3 Info

- **P1-1 CONFIRMÉ + escalade faisable** — `page.tsx:20-26` : seule condition `if (session)`, jamais `role === "artiste"` → un gestionnaire/mc lié à un artiste (champ `artisteId` persistant après changement de rôle, aucune contrainte DB) lit montants/factures/dates de versement via l'URL, alors que la route API refuse en 403 (divergence de contrôle sur les mêmes données).
- P2-1 — duplication exacte page ≡ route (un correctif partiel recréerait le bug ; déjà signalé, non corrigé). P2-2 — requête non bornée, aucun index `paiements(artiste_id)`.
- P3 — pas de redirection session absente (200 + tableau vide), montants bruts sans devise ni formatage, **réfuté partiellement** : `artisteId` EST relu en base (ne pas casser).
- Info : échappement OK, `/mes-evenements` et `/mes-documents` ont la même structure sans garde de rôle (non audités), correctifs antérieurs non appliqués.

### Audit 84 — `src/app/api/moi/evenements/route.ts` : 0 P1 / 2 P2 / 3 P3 / 4 Info

- **IDOR impossible** (aucun paramètre d'entrée, `artisteId` relu en base depuis `session.userId`), projection minimale `{id,nom,date,statut}`, codes 401/403/200 conformes, dérogation `verifierDroit` assumée et documentée.
- P2-1 — rôle lu dans le jeton, `actif` jamais relu (fenêtre 12 h) — **lot commun avec `moi/paiements` et `moi/documents`**. P2-2 — 0 test.
- P3 — requête non bornée, divergence page↔route (`/mes-evenements/page.tsx:21` ne teste pas le rôle — famille déjà signalée), aucun filtre `archive` (à trancher : volontaire ?).
- Info : aucune PII, garde ad hoc ≠ `verifierDroit` mais correcte, erreurs DB = 500 standard.

### Audit 85 — `src/app/api/moi/documents/route.ts` : 0 P1 / 2 P2 / 4 P3 / 6 Info

- **IDOR OK**, `cheminFichier`/`nomOriginal` jamais projetés (aucun path traversal), whitelist `["contrat","attestation"]` fermée sur enum à 9 valeurs, `retireLe IS NULL`, GET pur, codes 401/403/405 OK, GED inactive → `200 []` (D13 conforme).
- P2-1 — rôle/`actif` non revalidés (fenêtre 12 h, lot commun). P2-2 — 0 test (fonction de scoping inline non testable).
- P3 — GET non borné, exceptions DB → 500 hors convention, contrat GED inactive divergent (`200 []` vs `403`), tri `desc` sur colonne nullable (NULL en tête).
- Info : annexe `mes-documents/page.tsx` ne vérifie pas le rôle (contenu protégé par la route fichier), pas de `verifierDroit` = choix documenté, audit 3ouu concordant (confirmer, ne pas réécrire).

**Total vague 29 : 1 P1 / 6 P2 / 10 P3 / 13 Info.**
**Total cumulé (80 audits livrés) : 73 P1 / 217 P2 / 302 P3 / 382 Info.**

## Constats — vague 30 (audits lecture seule)

### Audit 86 — `src/app/api/consentements/[id]/route.ts` : 3 P1 / 3 P2 / 1 P3 / 6 Info

- **P1-1** — aucun `conditionAcces`/`accesAutorise` sur les 3 handlers alors que `gestionnaire` est un rôle filtré et que `consentements` n'a pas de colonne de périmètre → un gestionnaire lit/réécrit/supprime les preuves RGPD de TOUS les contacts (arbitrage Q-C1 « historique partagé » ouvert). **P1-2** — PATCH accepte `contactId`/`type`/`accorde` → réécriture d'une preuve append-only (inverse un retrait, ré-attribue une preuve, Q-C3/#125/#132). **P1-3** — DELETE hard sans motif RGPD exigé (Q-C4).
- P2 — `id` non uuid → 500 (3 handlers), FK `contactId` → 500, **UI d'édition cassée** (PATCH exige `version`, le formulaire ne l'envoie pas → 400 systématique). P3 — 0 test de route.
- Info : `verifierDroit` 8/8 handlers ✓, seul handler du projet avec le try/catch JSON de référence ✓, double filet RBAC ✓, mass-assignment strip ✓, écritures auditées (mais motif absent), concordance avec `coord-audit-consentements` + synthèse P1-A09/A10/G04.

### Audit 87 — `src/app/mes-evenements/page.tsx` : 0 P1 / 1 P2 / 2 P3 / 4 Info

- P2 — garde `role === "artiste"` absente (confirmée) : la page ne teste que la présence de session, la route jumelle refuse en 403 → URL directe = lecture des dates pour un gestionnaire/mc lié (nav masquée ≠ garde). Latent : table `evenements_artistes` jamais alimentée (0 écriture).
- P3 — pas de redirection sans session (200 + « Aucune date »), liste non bornée.
- Info : scopage `artisteId` relu en base ✓, duplication exacte page ≡ route (extraire une fonction `src/lib/`), échappement JSX OK, `session.role` disponible sans toucher à `auth.ts`.

### Audit 88 — `src/app/api/lieux/route.ts` + `[id]/route.ts` : 0 P1 / 4 P2 / 6 P3 / 7 Info

- Auth 3 niveaux conforme (4/4 handlers), MATRICE `lieux` deny-by-default ✓, **audit des écritures conforme** (`creerAvecAudit`/`modifierAvecAudit`/`supprimerAvecAudit`), zod strip ✓ — aucun P1.
- P2 — `request.json()` non gardé → 500 (2 handlers, chantier transverse ~25 routes), 0 test de route, **409 FK probablement jamais atteint** (catch FK dans une transaction sans SAVEPOINT → COMMIT échoue 25P02 → 500 ; racine dans `ecriture-auditee.ts` verrouillé hdz4 → GO COORD1 requis).
- P3 — GET non paginé/non trié avec `contact` (nom+tel tiers) alors que la page liste lit la DB directement, POST non idempotent (pas d'`UNIQUE(nom)`), `capacite` sans `.max()` (overflow PG), `id` non uuid → 500, 409 renvoie `actuel` complet.
- Info : antériorité confirmée sans aucun correctif appliqué (e9ad/k9t4/3ouu/do0t), locks partagés à coordonner (`ecriture-auditee.ts`, `validation.ts`).

**Total vague 30 : 3 P1 / 8 P2 / 9 P3 / 17 Info.**
**Total cumulé (83 audits livrés) : 76 P1 / 225 P2 / 311 P3 / 399 Info.**

## Constats — vague 31 (audits lecture seule)

### Audit 89 — `src/app/api/materiel/route.ts` + `[id]/route.ts` : 1 P1 / 3 P2 / 6 P3 / 7 Info

- **P1-1** — `materiel-form.tsx:29-34` n'envoie jamais `version` alors que le PATCH l'exige (`champVersion` requis) → **édition de matériel impossible : 400 systématique** (création et suppression OK, modification jamais). Correction : 1 ligne côté formulaire (fichier non locké). Déjà noté par v0hf, convergent.
- P2 — `id` non uuid → 500 (3 verbes), `request.json()` → 500 (2 handlers), GET liste non borné/non trié.
- P3 — PATCH non partiel (`.partial()` absent), projection complète (`origineImportId`, `rangAlerte`), 0 test (dont 0 test MATRICE `materiel`), `verifierDroit suppression` pas littéralement en 1re ligne du DELETE, POST non idempotent (pas d'`UNIQUE(nom)`), 0 try/catch.
- Info : autorisation 4/4 handlers + double couche ✓, audit des écritures ✓, codes conformes ✓, zod strip ✓, `pilotage` sans droit `materiel` (arbitrage MATRICE), `rangAlerte` colonne morte, GET `[id]` orphelin.

### Audit 90 — `src/app/api/adherents/route.ts` + `[id]/route.ts` : 1 P1 / 4 P2 / 5 P3 / 5 Info

- **P1-1** — aucun `conditionAcces`/`clauseResponsable` sur les 3 verbes et GET liste sans `.where` alors que la table n'a AUCUNE colonne de périmètre → un gestionnaire lit/modifie/supprime tous les adhérents (arbitrage Q-C1/P1-A09 : migration `responsableId` OU « vue globale assumée » → rétrogradation Info). Divergence de calibration synthèse (P1) vs c411/3ouu (P2).
- P2 — `request.json()` → 500, GET non borné, **aucune unicité `contact_id`** → adhérents dupliqués (migration additive + 409), **éditeur cassé** : `adherent-form.tsx:37-41` n'envoie pas `version` → 400 systématique (déjà 4b17/eaa3).
- P3 — `id` non uuid → 500, FK `contact_id` → 500, PATCH `?? null`/`?? false` efface les champs omis, 0 test, lectures non journalisées.
- Info : MATRICE + middleware cohérents (gestionnaire sans suppression = conforme), aucune PII dans la table `adherents` (jointure contacts absente), codes conformes, zod strip + verrou optimiste corrects.

### Audit 91 — `src/app/api/cotisations/route.ts` + `[id]/route.ts` : 1 P1 / 2 P2 / 4 P3 / 6 Info

- **P1-1** — aucune unicité `(adherent_id, annee)` (confirmé schema + migrations) → double cotisation = impact comptable/trésorerie/rapprochement bancaire. Correction : index unique additif + 409 (GO COORD1 migration). Déjà relevé 3 fois, non corrigé.
- P2 — FK `adherentId` inexistant → 500, `id` non uuid → 500 (3 verbes).
- P3 — `request.json()` → 500, GET non paginé, PATCH `datePaiement ?? null` efface la date si omise, `montant` sans `.max()`.
- Info : droits 4/4 + double filet ✓, audit complet (création/modification/suppression) ✓, NaN/Infinity rejetés ✓, 0 test de route, lock `ecriture-auditee.ts` actif (corrections à faire dans les routes), `cotisations/[id]/paiement` (Stripe) hors périmètre non audité.

**Total vague 31 : 3 P1 / 9 P2 / 15 P3 / 18 Info.**
**Total cumulé (86 audits livrés) : 79 P1 / 234 P2 / 326 P3 / 417 Info.**

## Constats — vague 32 (audits lecture seule)

### Audit 92 — `src/app/api/consentements/route.ts` : 2 P1 / 3 P2 / 3 P3 / 6 Info

- **P1-A** — GET `route.ts:13` sans aucun `where` → un gestionnaire lit le statut RGPD de TOUS les contacts (contacts, lui, est filtré) — jointure `contacts.responsable_id` impossible sans colonne périmètre → arbitrage Q-C1. **P1-B** — POST `route.ts:26` accepte n'importe quel `contactId` → création d'une preuve rattachée à un contact hors portefeuille puis relisible (même arbitrage). Déjà tracés P1-A09, non corrigés.
- P2 — `request.json()` → 500 (le PATCH sœur a le garde), FK `contactId` → 500, GET non borné (table append-only).
- P3 — doublons de preuves possibles (helper anti-doublon non appelé, « doublon 409 » ouvert), pas de `Cache-Control: no-store`, 0 test.
- Info : `verifierDroit` par verbe + double filet ✓, append-only côté POST (`date` = `defaultNow()`, pas de rétro-dating) ✓, zod strip ✓, pas d'entrée API publique, `pilotage` sans `consentements` (Q-C5), **UI rappel** : `consentements/page.tsx` sans garde de rôle + `consentement-form.tsx` sans `version` (PATCH 400 systématique) — non corrigés.

### Audit 93 — retours utilisateurs / `demandes-amelioration` : 0 P1 / 2 P2 / 8 P3 / 10 Info

- Chemin réel : `api/public/demandes-amelioration` (+ jumeau v1) + page RSC ; `api/retours-utilisateurs` n'existe pas ; **`api/erreurs/route.ts` est verrouillée (T-055, c411) → non auditée**.
- P2-1 — jumeau v1 sans aucun test (v0 en a 11). P2-2 — page : littéral `role !== "editeur"` au lieu de `estAutorise(..., "demandesAmelioration", "lecture")`.
- P3 (8) — GET duplique le corps de `verifierDroit`, droit `suppression` orphelin (aucun DELETE), tests v0 sans 413 ni 403-session, OpenAPI sans 429/413, ordre d'auth hétérogène v0/v1 (400 vs 401 d'abord), pas de contrôle `origin`/CSRF sur le POST cookie, `utilisateurEmail` lu inutilement, création non audité.
- Info : `lireCorpsJson` 64 Ko ✓, MATRICE/session/jeton corrects ✓, codes 201/400/401/403/413/429 + RFC7807 v1 ✓, notification Brevo best-effort ✓, T-048h corrigé au HEAD (ne pas rouvrir), `statut` enum sans endpoint PATCH (écart produit).

### Audit 94 — `src/app/api/artistes/route.ts` : 0 P1 / 1 P2 / 6 P3 / 4 Info

- Saine sur les 7 critères P1 (conforme c411/ff3b) : `verifierDroit` par verbe, MATRICE admin+gestionnaire, **`clauseResponsable` présente sur le GET**, POST audité transactionnellement, zod strip, double filet RBAC, 405 sur PATCH/DELETE de collection.
- P2-1 (nouveau) — 0 test de route + `creerAvecAudit` jamais testé (0 test) + MATRICE `artistes` testée seulement en dénégation.
- P3 — `request.json()` → 500, FK `responsableId` → 500, POST sans règle d'affectation du responsable (auto-dénégation/NULL possible), GET non borné/non trié, **nouveau** : colonne `artistes.langue` orpheline (jamais dans le schéma de validation → fonctionnalité multi-langues inopérante), **nouveau** : `artistes.email` sans unicité (doublons, seed dédup fragile).
- Info : double lecture session, `select()` complet, conformité des 7 critères, `email: ""` stocké tel quel vs `NULL`.

**Total vague 32 : 2 P1 / 6 P2 / 17 P3 / 20 Info.**
**Total cumulé (89 audits livrés) : 81 P1 / 240 P2 / 343 P3 / 437 Info.**

## Constats — vague 33 (audits lecture seule)

### Audit 95 — `src/app/consentements/page.tsx` + `consentement-form.tsx` : 2 P1 / 2 P2 / 3 P3 / 4 Info

- **P1-1 CONFIRMÉ** — `page.tsx:8-19` : aucune session lue, aucun `estAutorise` → tout rôle authentifié (`artiste`, `mc`, `editeur`, `pilotage` exclus de la MATRICE `consentements`) ouvre `/consentements` par URL et lit **PII + données RGPD de tous les tiers** (noms de contacts, accord/refus) alors que l'API refuse en 403. **P1-2 CONFIRMÉ** — `consentement-form.tsx:37` n'envoie jamais `version` → PATCH toujours en 400 : **droit de rectification RGPD non exercable par l'UI**.
- P2 — page sans `clauseResponsable` (gestionnaire voit tous les noms de contacts hors périmètre) ; liste API `api/consentements/route.ts:13` elle-même sans filtre (même fuite côté JSON).
- P3 — requête non bornée, champ `type` sans `maxLength` côté client + erreur masquée, colonne Date absente du tableau alors que le tri date existe.
- Info : échappement conforme, branche « Contact suprimé » probablement morte (FK NOT NULL), pages `nouveau`/`[id]` hors périmètre (déjà listées P1), données exposées = personnes physiques RGPD.

### Audit 96 — `src/app/api/echanges/route.ts` : 0 P1 / 3 P2 / 3 P3 / 6 Info

- Triple barrière d'autorisation conforme (verifierDroit par verbe + RBAC central + proxy), audit du POST transactionnel OK, validation/codes conformes.
- P2-1 — GET `route.ts:13` sans `clauseResponsable` (jointure `contacts.responsableId` requise — table sans colonne périmètre) → gestionnaire lit `contactId`/`canal`/`resume` de tout le portefeuille (confirmé à date, déjà tracé non corrigé). P2-2 — `request.json()` → 500. P2-3 — FK `contactId` → 500 (`creerAvecAudit` sans catch FK).
- P3 — GET non borné, `echangeSchema` entièrement optionnel (`{}` → 201 ligne vide), 0 test de route.
- Info : `[id]` déjà audité par e9ad (non ré-auditée), page liste déjà couverte ff3b/4b17, aucun import registre (D13 sans objet).

### Audit 97 — `src/app/lieux/page.tsx` : 1 P1 / 1 P2 / 3 P3 / 2 Info

- **P1-1** — aucune lecture de session ni garde de rôle → `pilotage`/`artiste`/`editeur` (exclus de la MATRICE `lieux`) ouvrent `/lieux` par URL et lisent la liste (UUID en href = chaîne vers la fiche) ; déjà demandé par 3 rapports (eaa3 Q5, statistiques T1, synthèse P1-E03) — **ACK Q5 en attente, ne pas ré-auditer**.
- P2 — requête non bornée ni triée (`force-dynamic`). P3 — projection absente (PII `contact` lue inutilement, non affichée), aucun état vide, lien « Nouveau lieu » affiché aux rôles lecture seule (`mc`).
- Info : échappement conforme, `force-dynamic` correct, garde-fou nav = défense client uniquement.

**Total vague 33 : 3 P1 / 6 P2 / 9 P3 / 12 Info.**
**Total cumulé (92 audits livrés) : 84 P1 / 246 P2 / 352 P3 / 449 Info.**

## Constats — vague 34 (audits lecture seule)

### Audit 98 — `src/app/adherents/page.tsx` : 3 P1 / 1 P2 / 2 P3 / 4 Info

- **P1-1** — aucune garde de rôle (session exigée par le proxy, mais RBAC proxy limité à `/api/`) → `mc`/`artiste`/`editeur` lisent la liste en URL directe alors que l'API refuse (reconfirmé eaa3/4b17/ff3b). **P1-2** — PII `contacts.nom` affichée à `pilotage` qui n'a PAS `contacts:lecture` → contournement du droit contacts par la RSC (arbitrage Q-C1). **P1-3** — liste non scopée au portefeuille (`adherents` sans colonne périmètre, jointure `contacts.responsable_id` possible) — sous Q-C1.
- P2 — requête non bornée/non ordonnée (`force-dynamic`). P3 — lien « Nouvel adhérent » pour rôles lecture seule, état vide absent.
- Info : échappement OK, select déjà minimal (4 colonnes), session portée par le proxy, **0 anomalie nouvelle** vs ff3b/4b17/eaa3.

### Audit 99 — `src/app/lieux/[id]/page.tsx` (+ `lieu-form.tsx`) : 2 P1 / 0 P2 / 4 P3 / 3 Info

- **P1-A** — aucune garde de rôle → `pilotage`/`artiste`/`editeur` ouvrent la fiche + bouton Supprimer par URL (UUID distribué par la liste) alors que l'API refuse. **P1-B CONFIRMÉ** — `db.select()` sans projection → ligne complète sérialisée dans le flight RSC du composant client → **`contact` (nom+téléphone d'un tiers), `adresse`, `createdAt` exposés inutilement** (le form n'utilise que 5 champs).
- P3 — `id` non uuid → 500, **delta eaa3** : 409 en boucle bloquante (pas de `router.refresh()`), affordances d'écriture pour `mc`, **delta** : `ville ""` persistée au lieu de NULL.
- Info : **réfuté** — `lieu-form` envoie bien `version` (pas de 400), `.limit(1)` borné, échappement OK, doublon eaa3 (Q6 clos, Q5/Q7 en attente de GO — ne pas relancer l'audit), ~29 pages `[id]` partagent la structure (motif systémique Q8/Q10).

### Audit 100 — `src/app/api/public/lieux/route.ts` : 0 P1 / 0 P2 / 3 P3 / 8 Info

- Route saine : ordre **débit → auth → DB**, Bearer Ed25519 + scope fermé `lieux:lecture`, codes 401/403/429/431 conformes, aucune PII hors contrat (contact/adresse = schéma OpenAPI), structurellement lecture seule (aucun `lieux:ecriture`).
- P3 — `SELECT *` expose `version` (colonnes internes + **toute colonne future = publique automatiquement**), aucune pagination (vs curseur v1 — divergence de grade à arbitrer avec `coord-a7f3`), 0 test de handler (modèle `public/contacts/route.test.ts`).
- Info : 400 non applicable, pas de `Cache-Control: no-store`, doc OpenAPI « lecture/écriture » trompeuse (déjà signalée m7q9).

**Total vague 34 : 5 P1 / 1 P2 / 9 P3 / 15 Info.**
**Total cumulé (95 audits livrés) : 89 P1 / 247 P2 / 361 P3 / 464 Info.**

## Constats — vague 35 (audits lecture seule)

### Audit 101 — `src/app/api/chatter/mentions/non-lues/route.ts` : 1 P1* / 0 P2 / 2 P3 / 3 Info

- _*P1* (compté P1, texte soutenant P2 — divergence Q74/Q154 à arbitrer)_* — lock c411 **libéré** → audit mené. `route.ts:10-13` : session seule, **aucun `verifierDroit`** alors que la MATRICE `chatterMentions` refuse `artiste`/`editeur` → ces rôles reçoivent `200 {nombre}` là où la liste sœur renvoie 403 (le client avale le 403 → badge). Donnée exposée = **uniquement le propre compteur scopé `session.userId`** (aucun IDOR) → COORD1 tranche P1 (c411 MEN1) vs P2 (r9en BM1). Correction : 1 ligne `verifierDroit(request, "chatterMentions", "lecture")`.
- P3 — DB sans try/catch (500 brut), 0 test de route.
- Info : `/api/chatter` hors `PREFIXES_RBAC` (le correctif DOIT être dans la route), badge rendu pour tous les rôles mais 403 avalé silencieusement = **correctif sans régression UX**, scoping strict conforme.

### Audit 102 — `src/app/api/public/evenements/route.ts` (v0) : 0 P1 / 3 P2 / 4 P3 / 4 Info

- Locks T-048e/T-052 **libérés** → audit mené. Saine : ordre débit → auth → DB, scope exact (`evenements:lecture/écriture`), 431/429/401/403, corps borné 64 Ko.
- P2 — GET non paginé (table entière, v1 a le curseur), 0 test de route, erreurs DB non capturées (FK/`dateSchema` sans calendrier → 500 non JSON).
- P3 — `select()` complet expose `version`/`capacite`/`responsableId`/`communicationForcee` (POST renvoie la ligne complète en 201), `responsableId` validé puis silencieusement ignoré à l'insert (v0 vs v1), tri sans tie-breaker, `declencherWebhook` après insert sans garde (500 post-création possible).
- Info : cumul quotas v0/v1 inégal GET (2×120/min) vs POST (cumul 30/min voulu), GET inclut archivés/annulés (choix produit), doc OpenAPI.

### Audit 103 — `src/app/api/public/billets/route.ts` : 1 P1 / 3 P2 / 2 P3 / 3 Info

- Locks libérés → audit mené. Conforme : débit → auth → DB, scope `billets`, quotas 120/30 min, corps borné 64 Ko.
- **P1-1** — POST `route.ts:53-61` : insertion nue, **capacité jamais appliquée** (`reserverBilletAvecGestionCapacite` toujours sans appelant) → **surréservation côté public**, aucun billet `liste_attente` → promotion à l'annulation inopérante. **Router vers l'agent qui détient le correctif anti-surréservation (R4 : 1 fichier = 1 agent)**.
- P2 — GET legacy : dump complet 12 colonnes (`contactId`, `prix`, `scanneLe/Par`, `version`…) — arbitrage RGPD ff3b en cours (pas de code sans GO), 0 test de route, POST sans pré-vérification événement/tarif (prix libre, FK possible).
- P3 — insert hors try/catch, tri sans tie-breaker.
- Info : push `notifier` absent côté public (parité à arbitrer), tableau brut non enveloppé (legacy assumé), OpenAPI `Billet` = schéma de requête (mismatch documenté).

**Total vague 35 : 2 P1 / 6 P2 / 8 P3 / 10 Info.**
**Total cumulé (98 audits livrés) : 91 P1 / 253 P2 / 369 P3 / 474 Info.**

## Constats — vague 36 (audits lecture seule)

### Audit 104 — `src/app/api/questionnaires/route.ts` : 0 P1 / 2 P2 / 5 P3 / 1 Info

- Lock 3ouu **libéré** → audit mené. Saine : `verifierDroit` en 1re instruction (bons verbes), MATRICE deny-by-default, filet `PREFIXES_RBAC`, zod strip, 6 tests (401/403/400/201), requêtes paramétrées.
- P2-1 — POST `route.ts:30-40` : insert nu, **zéro `creerAvecAudit`** (création + publication immédiate `accesPublic` sans trace immuable — calibration P2 : attribution en ligne via `createdBy`). P2-2 — `request.json()` → 500 (chantier transverse).
- P3 — GET non paginé, POST non idempotent (pas d'`UNIQUE(titre)`), exceptions DB → 500 hors `{error}`, `modele` libre non validé contre le catalogue fermé, tests sans cas corps malformé ni vérification `audit_log`.
- Info : portefeuille GET inapplicable (table sans `responsableId` — conformité à confirmer avec l'architecte), concordance totale avec l'audit 3ouu (toujours non corrigé).

### Audit 105 — `src/app/api/public/v1/billets/route.ts` : 1 P1 / 4 P2 / 4 P3 / 7 Info

- Locks libérés → audit mené. Conforme : débit → auth → DB, quota écriture 30/min cumulé v0/v1 (T-052), RFC7807, pagination curseur 1-100, zod strip, webhook best-effort.
- **P1-1** — POST `route.ts:114-122` : insertion nue, **capacité jamais appliquée** (helper toujours sans appelant) → surréservation identique à la v0, promotion/liste d'attente inopérantes. GO prioritaire : brancher `reserverBilletAvecGestionCapacite` (coordonner avec le détenteur du correctif, R4).
- P2 — `filtrerChamps` no-op par défaut sans `?champs=` (colonnes internes `statut`/`rangListeAttente`/`version` + toute future colonne = publique), insert FK hors try/catch → 500 au lieu du problem+json promis, réponse POST sans projection (ligne complète, schéma OpenAPI violé), 0 test de route.
- P3 — curseur `id` non uuid → 500, requêtes DB sans try/catch, aucune audit/notification de création (clé API non traçable), quota lecture v0/v1 non cumulé (240/min au lieu de 120).
- Info : pagination/validation/webhook conformes, OpenAPI sans 413/429, `contactId/scannePar/scanneLe` exposés au scope lecture (documenté).

### Audit 106 — `src/app/api/modules-actifs/**` : RIEN À AUDITER (seule route = `[slug]/executer`, déjà auditée ×4 ; famille close 0 P1 nouveau).

**Total vague 36 : 1 P1 / 6 P2 / 9 P3 / 8 Info (2 audits livrés, 1 périmètre vide).**
**Total cumulé (100 audits livrés) : 92 P1 / 259 P2 / 378 P3 / 482 Info.**

## Constats — vague 37 (audits lecture seule)

### Audit 107 — `src/lib/expiration-pages.ts` : 0 P1 / 1 P2 / 4 P3 / 3 Info

- Locks 4b17/c411 **libérés** → audit mené. Module pur (aucun effet de bord, aucune env lue, dégradation D13 côté appelant conforme).
- P2-1 — `calculerExpiration` sans garde : `NaN`/débordement → `RangeError` → 500 sur création, renouvellement ET webhook Stripe ; `PAGES_PUBLIQUES_EXPIRATION_JOURS` validée `^\d+$` sans borne haute au démarrage prod.
- P3 — fuseau UTC vs Europe/Paris (expiration décalée d'un jour sur la fenêtre 00:00-02:00), aucune borne basse sur `joursValidite` (`-30` = page déjà expirée), comparaison lexicographique dans `estExpiree` non validée (fail-open potentiel), 5 tests sans cas NaN/négatif/fuseau.
- Info : dégradation propre, module pur conforme au pattern AGENTS, `renouveler(null)` efface l'expiration (choix produit à trancher).

### Audit 108 — `src/app/api/public/v1/lieux/route.ts` : 0 P1 / 0 P2 / 6 P3 / 4 Info

- Conforme : débit en 1re instruction, scope fermé, listes fermées `tri`/`champs`, pagination 1-100 avec découpe, RFC7807, requêtes paramétrées.
- P3 — défaut `filtrerChamps` non sûr (ligne entière sans `?champs=` → `version` exposé ; **T-071 = décision de rupture API à trancher**), quota lecture v0/v1 non cumulé (240/min), curseur `id` non uuid → 500 non JSON, OpenAPI sans 429/431, schéma `Lieu` désynchronisé de la réponse, 0 test de route.
- Info : curseur non lié au `tri` (erreur client), `timestamp` sans fuseau (OK en Docker UTC), enveloppe conforme.

### Audit 109 — `src/app/api/public/v1/evenements/route.ts` : 0 P1 / 1 P2 / 5 P3 / 5 Info

- Conforme T-048e/T-052 : quota POST cumulé 30/min (`fae08ea`), débit 1re instruction, Ed25519 + `clientId` + scope, pagination saine (tri déterministe `champ`+`id`), GET paginé (v0 non corrigé ici).
- P2-1 — insert FK hors `try/catch` → 500 non RFC7807 (déjà signalé 2× sans correction ; calibration P2 à confirmer vs P3 antérieur).
- P3 — curseur `tri=date` sans garde NaN (contrairement aux 3 sœurs) → 500, GET sans try/catch, défaut `filtrerChamps` non sûr (`capacite`/`version` — même famille que T-071), POST sans `creerLignesDiffusion` ni `notifier` (choix produit à arbitrer), 0 test de route.
- Info : quota/ordre/auth conformes, 431 en `{error}` délibéré, contrat OpenAPI `?champs=` violé (m7q9).

**Total vague 37 : 0 P1 / 2 P2 / 15 P3 / 12 Info.**
**Total cumulé (103 audits livrés) : 92 P1 / 261 P2 / 393 P3 / 494 Info.**

## Constats — vague 38 (audits lecture seule — familles de pages restantes)

### Audit 110 — `src/app/materiel/page.tsx` : 1 P1 / 2 P2 / 3 P3 / 3 Info

- **P1** — aucune garde session/rôle (layout rend `children` même sans session, RBAC proxy limité à `/api/`) → `pilotage`/`artiste`/`editeur` lisent l'inventaire par URL (MATRICE `materiel` = admin/gestionnaire/mc). **Note COORD1 : ré-acquisition de lock exigée avant tout correctif.**
- P2 — requête non bornée/non triée, lien « Nouveau matériel » non conditionné. P3 — état vide absent, cellules `etat`/`localisation` NULL vides, colonnes `alerte`/`rangAlerte` non exposées (choix produit à confirmer).
- Info : échappement OK, `force-dynamic` cohérent, concordance 4b17.

### Audit 111 — `src/app/echanges/page.tsx` : 1 P1 / 2 P2 / 5 P3 / 7 Info

- **P1-1** — aucun contrôle avant `db.select` → **PII de contacts (nom) + `resume` (notes libres 2000 car.) + `canal` lisibles par TOUT rôle connecté** (`mc`/`artiste`/`pilotage`/`editeur`) alors que la MATRICE `echanges` ET `contacts` = admin+gestionnaire. Même `pilotage` est exclu ici.
- P2 — aucun filtre portefeuille (`contacts.responsableId`, Q40 ouverte), lien « Nouvel échange » pour rôles sans écriture. P3 — liste non bornée, colonne `date` sélectionnée mais jamais rendue, état vide absent, `resume` non tronqué, `canal` champ libre.
- Info : `force-dynamic` OK, échappement OK, PII = nom seul (pas d'email/tél), `?? "Contact suprimé"` propre, **arbitrage** : commentaire `autorisation.ts:224` auto-contradictoire (« pilotage en lecture comme echanges » vs MATRICE) à trancher avant garde.

### Audit 112 — `src/app/adherents/[id]/page.tsx` : 2 P1 / 2 P2 / 3 P3 / 4 Info

- **P1-1** — aucune garde session/rôle → visiteur non connecté (layout sans condition) et rôles hors MATRICE lisent la fiche + formulaire + bouton suppression. **P1-2** — `select({id,nom}).from(contacts)` **sans condition** → carnet de contacts entier (noms) dans le `<select>` (email/téléphone NON affichés — contexte partiellement réfuté).
- P2 — `id` non uuid → 500 (pas de `notFound`), actions d'écriture affichées à `pilotage` (lecture seule). P3 — erreur 409 masquée en message générique, contacts non triés/limités, titre statique `<h1>Adhérent</h1>`.
- Info : échappement OK, **`version` DÉJÀ envoyée (correctif `2f257ee`, PATCH 400 = réfuté)**, 404 OK, audit antérieur livré.

**Total vague 38 : 4 P1 / 6 P2 / 11 P3 / 14 Info.**
**Total cumulé (106 audits livrés) : 96 P1 / 267 P2 / 404 P3 / 508 Info.**

## Constats — vague 39 (audits lecture seule — pages détail restantes)

### Audit 113 — `src/app/echanges/[id]/page.tsx` (+ form) : 3 P1 / 4 P2 / 7 P3 / 7 Info

- **P1-1** — aucun contrôle avant `db.select` → rôles hors MATRICE (`mc`/`artiste`/`pilotage`/`editeur`) lisent `canal` + `resume` (2000 car.) alors que l'API refuse. **P1-2** — annuaire `contacts {id,nom}` sans filtre → noms hors portefeuille. **P1-3** — `select()` sans projection → PII complète + annuaire en props du composant client (extraction en masse par lecture HTML).
- P2 (dont 1 nouveau) — `id` non uuid → 500 (`idSchema` jamais utilisé dans les pages), 2 requêtes séquentielles non bornées, requête contacts triplicée (3 pages identiques sans helper), 403 masqué en message générique (409/400/500 identiques).
- P3 — titre générique, contacts non triés, `.limit(1)` redondant, 404 = oracle, pas de metadata, bouton Supprimer pour tout rôle, `canal` champ libre.
- Info : auth proxy OK (autorisation KO), 404 OK hors format, échappement OK, **`version` corrigée (`aed3292`)**, lock `champversion-echange-form` à **double statut** (nettoyage COORD1), arbitrage `autorisation.ts:224` à trancher.

### Audit 114 — `src/app/materiel/[id]/page.tsx` (+ form) : 1 P1 / 1 P2 / 3 P3 / 4 Info

- **P1** — aucune garde session/rôle → inventaire (nom/état/localisation/alerte) + formulaire à tout visiteur et rôles deny (MATRICE admin/gestionnaire/mc).
- P2 — `id` non uuid → 500 (la route API valide via `idSchema` → 400). P3 — 409 version en message générique sans reprise, 401/403 non traités (pas de redirect login), bouton Supprimer pour tout rôle.
- Info : échappement OK, 404 OK, **P1 « form sans version » soldé** (`35c5573`, lock libéré), problème systémique = même profil sur toutes les pages (ré-acquisition exigée pour la liste `materiel/page`).

### Audit 115 — `src/app/cotisations/**/page.tsx` (liste + [id] + nouveau + form) : 1 P1 / 2 P2 / 10 P3 / 8 Info

- **P1-1 (3 fichiers)** — aucune garde de rôle sur les 3 pages → `mc`/`artiste`/`editeur` lisent `contactNom` (PII), `montant`, `annee`, ligne complète (règle E06 : données sensibles sans garde = P1) ; **pages jamais auditées** (exclues lot25 par c411).
- P2 — liste non bornée/non triée, montants non formatés FR (`12.5 €` au lieu de `12,50 €`).
- P3 (10) — id non uuid → 500, fetch form sans try/catch, message 400 masqué, `lien-paiement` sans contrôle de type/protocole, états vides absents, `datePaiement` sélectionné jamais rendu, inputs sans min/max, `pilotage` voit les actions d'écriture, champ montant non masqué OpenReplay (écart famille).
- Info : auth proxy OK, échappement OK, verrou optimiste côté serveur OK, **famille `adherents/page` = même profil (déjà noté E06)**, 0 test = conforme convention, **nouveauté totale** vs audits routes.

**Total vague 39 : 5 P1 / 7 P2 / 20 P3 / 19 Info.**
**Total cumulé (109 audits livrés) : 101 P1 / 274 P2 / 424 P3 / 527 Info.**

---

## Constats — vague 40 (audits lecture seule — pages « nouveau »)

### Audit 116 — `src/app/echanges/nouveau/page.tsx` : 1 P1 / 1 P2 / 3 P3 / 6 Info

- **N1 (P1)** — aucun contrôle avant `db.select({id,nom}).from(contacts)` → annuaire PII chargé pour tout rôle connecté (MATRICE `contacts`/`echanges:ecriture` = admin+gestionnaire) — famille E06 confirmée ; ff3b avait déjà noté, confirmé à date.
- N2 (P2) — aucun `clauseResponsable` (grep dans les pages = **0 usage au projet**) → gestionnaire voit tout l'annuaire (Q40 ouverte).
- P3 — select non trié, non borné, état vide absent (nouveau).
- Info : échappement OK, `force-dynamic` OK, projection `{id,nom}` minimale, écriture bloquée côté serveur ✓, patron de garde `pilotage` existant, lock `champversion-echange-form` à double statut (nettoyage).

### Audit 117 — `src/app/adherents/nouveau/page.tsx` : 1 P1 (déjà compté E06, non recompté) / 2 P2 / 3 P3 / 5 Info

- P1-1 confirmé — annuaire `contacts` chargé sans session ni garde (`ecriture adherents` requise) ; **dédup** 4b17/eaa3/ff3b → lot E06, pas de re-comptage.
- P2-1 confirmé 3ouu — aucun anti-join des déjà-adhérents + pas d'état `enCours` → double-clic = double adhésion (relance d'impayé à tort). P2-2 nouveau — pas de filtre portefeuille (Q-C1/Q40).
- P3 — annuaire non borné/non trié (nouveau), état vide absent (ff3b), 401/403/409/400 avalés en message générique.
- Info : anonyme exclu par proxy (DF3 non applicable), échappement OK, `contactId` nullable = choix métier à clarifier, requête contacts copiée mot pour mot = helper à extraire.

### Audit 118 — `src/app/artistes/nouveau/page.tsx` : 0 P1 / 5 P2 / 3 P3 / 6 Info

- **0 P1** : page sans aucune donnée (pas de select, pas de fetch de lecture) → critère E06 non rempli, déni d'écriture serveur OK — lock 23VR libéré, doublon assumé (23VR : 0 P1/4 P2) confirmé.
- P2 — fetch sans try/catch, corps d'erreur ignoré (400/401/403/500 = même message), validation client déconnectée d'`artisteSchema`, **double-clic = 2 artistes créés** (aucune unicité `nom`), garde rôle absente côté page (classée P2, pas E06).
- P3 — accessibilité (autoComplete/focus/aria-busy), `maxLength`/`inputMode` absents, pas de confirmation avant navigation.
- Info : `version` non requise sur ce POST (correct), échappement OK, `email` optionnel = volontaire, question 37 de 23VR ouverte (fusionner avec `lieux/nouveau`).

**Total vague 40 : 1 P1 neuf (+1 dédup E06 non recompté) / 8 P2 / 9 P3 / 17 Info.**
**Total cumulé (112 audits livrés) : 102 P1 / 282 P2 / 433 P3 / 544 Info.**

## Constats — vague 41 (audits lecture suite — pages « nouveau »)

### Audit 119 — `src/app/lieux/nouveau/page.tsx` : 1 P1 / 2 P2 / 2 P3 / 2 Info

- **P1-1** — aucun état `enCours`/`disabled` + aucune `UNIQUE(nom)` sur `lieux` → double-clic = **doublon de lieu persisté** silencieusement (pattern `module-actif.tsx` à recopier).
- P2 — page `"use client"` sans garde de rôle (`mc`/`pilotage`/`artiste`/`editeur` atteignent le formulaire → 403 perdu en message générique), `fetch` sans try/catch (formulaire mort sur panne réseau).
- P3 — message d'erreur unique masquant 401/403/400, `capacite` mal convertie (`NaN`/`Infinity`/`12,5`).
- Info : échappement OK, garde serveur API correcte, **GO coordonnateur** demandé car le même modèle (`artistes/nouveau`) devra être corrigé en même temps.

### Audit 120 — `src/app/consentements/nouveau/page.tsx` : 1 P1 / 1 P2 / 3 P3 / 3 Info

- **P1** — `db.select({id,nom}).from(contacts)` avant toute vérification → **annuaire PII complet rendu sans session ni garde** sur une page RGPD (MATRICE `contacts`/`consentements:ecriture` = admin+gestionnaire) ; correction = garde `budget/nouveau` + `estAutorise("consentements","ecriture")` + `estAutorise("contacts","lecture")`.
- P2 — annuaire non borné/non trié/non scoppé (`clauseResponsable` inapplicable sans la garde — les 2 correctifs vont ensemble).
- P3 — état vide du select absent, champ `type` en saisie libre (deux libellés = deux catégories RGPD), erreur POST 401/403 non distinguée.
- Info : échappement OK, création API auditable ✓, **sœurs `consentements/page` et `[id]/page` = même défaut (tâche séparée)**.

### Audit 121 — `src/app/evenements/nouveau/page.tsx` : 1 P1 / 3 P2 / 3 P3 / 3 Info

- **P1-1** — champ `capacite` envoyé mais **jamais persisté** : absent d'`evenementSchema` (zod strip) et de la route POST → `evenements.capacite` toujours NULL → **anti-sur réservation et liste d'attente inopérants** (la jauge n'est définissable depuis AUCUNE route). Correction : ajouter `capacite` au schéma + persistance (⚠️ `validation.ts` sous lock `t063-lirecorps` actif → coordination requise).
- P2 — aucun sélecteur lieu/responsable (endpoints prêts mais jamais appelés → tous les événements créés avec NULL → RLS/diffusion sans responsable), double-clic non neutralisé (amplifié par les appels post-création avant réponse), fetch sans try/catch.
- P3 — garde rôle absente (**arbitrage E06** : page sans donnée → P2/P3 selon lecture ; sœurs `budget/nouveau` et `cotisations/nouveau` ont une garde), `date` sans `min`, message sans status HTTP.
- Info : échappement OK, pattern route conforme, a11y correcte.

**Total vague 41 : 3 P1 / 6 P2 / 8 P3 / 8 Info.**
**Total cumulé (115 audits livrés) : 105 P1 / 288 P2 / 441 P3 / 552 Info.**

## Constats — vague 42 (audits lecture suite)

### Audit 122 — `src/app/consentements/[id]/page.tsx` : 2 P1 / 2 P2 / 3 P3 / 4 Info

- **P1-1** (préexistant ff3b/E06, non recompté) — aucune garde → preuve RGPD rendue à tout rôle hors MATRICE (`pilotage`/`mc`/`artiste`/`editeur`) alors que l'API refuse en 403. **P1-2** — annuaire `contacts` complet sans `where` sérialisé en props du form (PII massive).
- P2-1 nouveau — `id` non uuid → 500 (`notFound()` inatteignable). P2-2 — form d'édition cassé : PATCH sans `version` → 400 systématique (divergence de grade P1 vs P2 avec ff3b à arbitrer Q-C8).
- P3 — annuaire non borné, bouton Supprimer affiché au gestionnaire (403 systématique), erreur unique générique.
- Info : `notFound()` + `.limit(1)` + `force-dynamic` ✓, échappement OK, pas d'accès anonyme (proxy), `select()` sans projection (hygiène).

### Audit 123 — `src/app/billets/nouveau/page.tsx` (+ form) : 1 P1 / 3 P2 / 2 P3 / 4 Info

- **P1-1** — aucun contrôle avant 2 `db.select()` dont `contacts` → annuaire complet (`id+nom`) à `mc`/`pilotage`/`artiste`/`editeur` (MATRICE `billets:ecriture` = admin+gestionnaire) ; cohérent 4b17, non corrigé. Correction : garde `erreurs/page` + `estAutorise("billets","ecriture")`.
- P2 — double-clic non neutralisé (pas d'`UNIQUE`, pas d'idempotence, helper anti-sur réservation non appelé → billets en double), sélecteur événements sans filtre `archive`/`statut` (billet sur événement archivé), les 2 sélecteurs non bornés.
- P3 — `Infinity` possible dans `prix` → 500, `source` sans `maxLength` + messages serveur jetés.
- Info : échappement OK, garde API correcte, prix libre = choix produit, **motif systémique « module billets sans garde UI » à traiter en vague dédiée** (4b17 I-12).

### Audit 124 — `src/app/materiel/nouveau/page.tsx` (+ form) : 2 P1 / 2 P2 / 4 P3 / 1 Info

- **P1-1** — garde session/rôle absente (famille « nouveau » : `documents`/`budget`/`cotisations`/`support` ont la garde, pas `materiel`) — atténué : formulaire vide, écriture protégée. **P1-2** — double-clic → doublon `materiel` confirmé (pas d'état `enCours`, pas d'`UNIQUE(nom)`).
- P2 — message d'erreur générique (corps `{error}` ignoré, 33 formulaires font mieux), fetch sans try/catch.
- P3 — `force-dynamic` absent sur la page, `maxLength` absent, `?? ""` redondants + import mort, `router.push` non awaité.
- Info : échappement OK. ⚠️ `materiel-form.tsx` = lock `lock-p1b-materiel-form-version` à **double statut** (5 = locké / 12 = libéré) → ré-acquisition/explicitation COORD1 avant écriture.

**Total vague 42 : 5 P1 / 7 P2 / 9 P3 / 9 Info.**
**Total cumulé (118 audits livrés) : 110 P1 / 295 P2 / 450 P3 / 561 Info.**

## Constats — vague 43 (audits lecture suite)

### Audit 125 — `src/app/billets/[id]/page.tsx` (+ `billet-form.tsx`) : 3 P1 / 1 P2 / 2 P3 / 4 Info

- **P1-1** — aucune session ni garde de rôle (layout ne redirige jamais, pas de middleware) → anonyme et rôles deny (`artiste`/`editeur`) lisent la fiche billet. **P1-2** — aucun contrôle par ligne (`contacts.responsableId`) alors que le détail API le fait → IDOR inter-portefeuille pour `mc`/`gestionnaire`. **P1-3** — annuaire `contacts {id,nom}` complet rendu sans filtre (PII protégée ailleurs) — motif systémique 4b17 I-12.
- P2 — `id` non uuid → 500 (API répond 400). P3 — boutons d'écriture rendus à tout visiteur (serveur refuse), QR recalculé à chaque rendu.
- Info : échappement OK, écritures serveur protégées, **divergence API** `pilotage` vue globale vs `rls.ts` à ne pas copier, `billet-form.tsx` partagé `[id]`+`nouveau` (coordination R4), lock page libéré (ré-acquisition avant correction).

### Audit 126 — `src/app/billets/scan/page.tsx` (+ `scanner-billets.tsx`) : 1 P1 / 3 P2 / 4 P3 / 5 Info

- **P1-1** — page de scan sans session ni garde → anonyme déclenche la permission caméra sur le domaine de l'ERP (surface phishing), scans en 401 silencieux.
- P2 — 401/403/500 masqués derrière « QR non valide » (opérateur re-scanne en boucle), **fuite caméra + boucle rAF infinie** si démontage pendant la permission (2 lignes à corriger), arbitrage produit : `ecriture` exclut `mc` de la porte (cohérent nav/API, à trancher).
- P3 — route qui re-copie `verifierDroit` au lieu de l'appeler, id non uuid → 500, `dejaScanne` en 200 au lieu de 409, lookahead `next.config` qui exclut tout préfixe `billets/scan*` des en-têtes communs.
- Info : exception caméra correctement bornée (`camera=(self)` + `DENY` conservé), échappement OK, pas de fuite de donnée, anti-abus (UUID + debounce 3 s), **`/billets` liste déjà auditée (audit 80)**.

### Audit 127 — `src/app/communaute/moderation/page.tsx` (+ actions) : 1 P1 / 1 P2 / 7 P3 / 9 Info

- **P1 XSS STOCKÉ** — `<a href={contribution.urlRessource}>` sans contrôle de schéma, **zod 4.6.7 accepte `javascript:`** (vérifié) → tout inscrit dépose une fiche, le modérateur clique = **script exécuté origine MidasERP** (cookies `session_communaute` + `session` ERP) → takeover de session modérateur. Correction : refine `http/https` + affichage conditionnel.
- P2 — motif de rejet non obligatoire ni client ni serveur (label sans enforcement).
- P3 — session recodée à la main, refus en 200 (révèle l'existence de la file), `select()` complet, duplication page/API, listes non bornées, fetch sans try/catch, décisions en 1 clic sans confirmation.
- Info : contrôle rôle EFFECTIF (vérifié avant toute requête), scoping stricts, `signaleParEmail` exclu de la projection ✓, échappement ✓ (hors `href`), PATCH sûr (pas d'escalade), CSRF `sameSite=lax` ✓, états vides ✓, **même motif `href` dans `communaute/[id]/page.tsx:81` (même lot)**.

**Total vague 43 : 5 P1 / 5 P2 / 13 P3 / 18 Info.**
**Total cumulé (121 audits livrés) : 115 P1 / 300 P2 / 463 P3 / 579 Info.**

## Constats — vague 44 (audits lecture suite — famille communauté + vérif)

### Audit 128 — `src/app/communaute/[id]/page.tsx` (+ `formulaire-signalement.tsx`) : 1 P1 / 1 P2 / 4 P3 / 6 Info

- **P1-1 XSS STOCKÉ (motif confirmé)** — `contributionCommunauteSchema.urlRessource = z.url()` en zod 4.6.7 accepte `javascript:`/`data:` (advisory GHSA + issue zod #2353) et `page.tsx:81` rend `<a href>` brut, **y compris sur les statuts non publiés** → un contributeur dépose `javascript:…`, le **modérateur** clique = script en contexte modérateur ; après publication, tout visiteur. **Aucune CSP** dans `next.config.ts`. Correction : filtre `http(s)` AU RENDU (fichier non verrouillé, neutralise les lignes déjà en base) + schéma sous coordination `lock-t063` (owner c411).
- P2 — `id` non uuid → 500 (`notFound()` jamais atteint ; les routes API font `idSchema.safeParse`).
- P3 — `motifDecision` (note interne) rendu publiquement sur contribution publiée, écriture `vues+1` sur GET avec `undefined` possible → 500, POST signalement sans limiteur (à réaffecter), session re-dupliquée dans la page.
- Info : page réellement publique (CHEMINS_PUBLICS) mais garde statut/role correcte + `notFound()` uniforme (pas d'oracle), échappement OK hors `href`, PII absente, `rel=noopener` ne neutralise PAS `javascript:`.

### Audit 129 — `src/app/communaute/nouveau/page.tsx` + `mes-contributions/page.tsx` : 0 P1 / 3 P2 / 6 P3 / 15 Info

- 0 P1 : `mes-contributions` lit la session AVANT toute requête et scrope strict sur `contributeurId` ✓ ; `nouveau` délègue la garde à la route POST (401).
- P2 (`nouveau`) — fetch sans try/catch, aucun état d'envoi (double-clic → contributions en double, route sans limiteur), **`urlRessource` sans restriction de protocole** (recoupement T13/r3x9/4b17 — ne pas dupliquer le lot ; `validation.ts` locké t063).
- P3 — `nouveau` : 4 `maxLength` absents, garde session seulement à la soumission, message « rien n'est stocké » inexact ; `mes-contributions` : non borné, gate doux 200 au lieu de `redirect`, `select()` complet (dont `motifDecision` jamais affiché).
- Info : échappement OK, CSRF `sameSite=lax` ✓, état vide géré, scoping conforme, `communaute/page.tsx` liste déjà auditée 4b17.

### Audit 130 — `src/app/billets/page.tsx` : DÉJÀ COUVERT (audit 80) — pas de ré-audit.

**Total vague 44 : 1 P1 / 4 P2 / 10 P3 / 21 Info.**
**Total cumulé (123 audits livrés) : 116 P1 / 304 P2 / 473 P3 / 600 Info.**

## Constats — vague 45 (audits lecture suite)

### Audit 131 — `src/app/utilisateurs/page.tsx` + `[id]/page.tsx` : 2 P1 / 1 P2 / 1 P3 / 7 Info

- **P1 liste** — aucune garde session/rôle (MATRICE `utilisateurs` = admin seul) → tout visiteur (anonyme URL devinée) liste **noms, e-mails, rôles** de tous les comptes. **P1 détail** — même absence sur la fiche (nom/e-mail/role/artisteId sur n'importe quel UUID).
- P2 — `[id]` non uuid → 500 (`idSchema` jamais utilisé). P3 — liste non bornée/non triée.
- Info : exclusion `editeur` ✓ ×2, `motDePasseHash` jamais chargé ✓ ×2, `data-openreplay-hidden` redondant ✓, échappement ✓, `.limit(1)` ✓, **API écrites bien gardées** (seule la lecture SSR échappe), `utilisateurs/nouveau` aussi sans garde (hors périmètre, à confirmer).

### Audit 132 — `src/app/parametres-api/page.tsx` : 0 P1 / 3 P2 / 4 P3 / 7 Info

- 0 P1 : aucun secret/hash exposé (affichage 1 seul fois conforme), échappement OK, pas d'accès anonyme.
- P2-1 nouveau — aucune garde → tout rôle non-admin reçoit la liste des clés API (noms/scopes/statut) alors que l'API refuse (calibration P2 vs critère E06 « bypass MATRICE = P1 » **à arbitrer**). P2-2 doublon A1/B1 — chemin nominal cassé (contrat S2S) = message « indisponible » permanent. P2-3 doublon RIAT — réponse registre castée sans zod (repli D13 absent sur forme invalide).
- P3 — `Invalid Date` possible, message « momentanément indisponible » ambigu, scopes en brut vs libellés FR, a11y (th vide, aria-label).
- Info : secret 1× ✓, échappement ✓, état vide ✓, `force-dynamic` ✓, double-clic porté par les composants (GO 43 en attente), lib D13 avec timeout 5 s.

### Audit 133 — `src/app/modules/moderation-modules.tsx` (+ `modules/page.tsx`) : 1 P1 / 2 P2 / 5 P3 / 6 Info

- **P1-1** — aucun `disabled`/état `enCours` sur les 3 actions + `POST /suspendre` non idempotent (toggle) → **double-clic sur « Suspendre » réactive silencieusement le module au catalogue public**.
- P2 — double-clic Approuver/Rejeter = faux échec (404 « aucune version » après 1er succès), `recharger()` ignore `!ok` (écrans vides silencieux sur session expirée).
- P3 — corps d'erreur lu incohéremment (409 non préparé), rejet sans motif côté UI (M13), état de capacités résiduel + liste non intersectée `CAPACITES_DISPONIBLES`, pas d'état chargement/vide, enums bruts.
- Info : garde page admin conforme ✓, échappement ✓, PII déclarée mais jamais rendue, mono-importeur, MATRICE `modulesSignalements` plus large que la page (à trancher), 0 test.

**Total vague 45 : 3 P1 / 6 P2 / 10 P3 / 20 Info.**
**Total cumulé (126 audits livrés) : 119 P1 / 310 P2 / 483 P3 / 620 Info.**

## Constats — vague 46 (audits lecture suite)

### Audit 134 — `src/app/utilisateurs/nouveau/page.tsx` : 0 P1 / 1 P2 / 4 P3 / 4 Info

- 0 P1 (page sans donnée au montage, API admin-only) — **contexte corrigé** : T-083E vient de livrer les gardes sur la liste et le détail `utilisateurs` → `nouveau` = dernier maillon du dossier.
- P2-1 — aucune garde session/rôle (page `"use client"` → correctif via `layout.tsx` server, droit `ecriture`).
- P3 — double-clic (sans risque doublon grâce à l'unicité email, mais faux 409), `artisteId` résiduel envoyé pour un rôle non-artiste, FK `artisteId` inexistant → 500, email non normalisé en casse (unicité cassée).
- Info : enums sans `editeur` ✓, mot de passe `type=password` + hash jamais renvoyé ✓, échappement ✓, API `verifierDroit` ✓.

### Audit 135 — `src/app/retours-utilisateurs/page.tsx` : 0 P1 / 1 P2 / 2 P3 / 4 Info

- 0 P1 — garde présente et fonctionnellement équivalente.
- P2 — littéral `role !== "editeur"` au lieu de `estAutorise(..., "demandesAmelioration", "lecture")` (écart de convention deny-by-default ; route sœur utilise `estAutorise`).
- P3 — `utilisateurEmail` sélectionné jamais rendu (PII inutile), commentaire qui perpétue la dérive.
- Info : échappement ✓, requête bornée (500), PII = nom+role sur page editeur ✓, fail-safe ✓.

### Audit 136 — `src/app/communaute/connexion/page.tsx` + `inscription/page.tsx` : 0 P1 / 4 P2 / 5 P3 / 9 Info

- 0 P1 : message unique anti-énumération + `HASH_FACTICE` anti-timing ✓, rate-limit connexion 5/15min propagé à l'écran ✓, échappement ✓, auto-connexion après inscription ✓.
- P2 (×2 pages) — aucun état de soumission (double-clic = 2 POST / faux 409 après succès), fetch sans try/catch.
- P3 — `maxLength`/`autoComplete` absents, email non normalisé côté client (unicité case-sensitive), `corps?.error` non typé (crash React si objet).
- Info — **transverse** : `api/communaute/auth/inscription` sans aucun rate-limit (spam + énumération 409 automatisable) → à réaffecter en tâche API avec contrôle de lock ; clé limiteur sur XFF brut ; `request.json()` non borné côté API ; `limiteur` mémoire = lock T-024.

**Total vague 46 : 0 P1 / 7 P2 / 14 P3 / 18 Info.**
**Total cumulé (129 audits livrés) : 119 P1 / 317 P2 / 497 P3 / 638 Info.**

## Constats — vague 47 (audits lecture suite)

### Audit 137 — `src/app/store/proposer/page.tsx` : 0 P1 / 2 P2 / 4 P3 / 5 Info

- 0 P1 (publique assumée via `CHEMINS_PUBLICS`, échappement React, anti double-clic T-082 déjà livré, zod côté serveur).
- P2 — `prixMensuel` non borné côté client/serveur (≥ ~21,5 M€ → overflow integer PG → 500), état « charte absente » indistinguable (fetch sans `.catch` = blocage silencieux avec message qui blâme l'utilisateur).
- P3 — garde `if (enCours) return` absente du handler (Entrée pendant envoi), 7 champs sans `maxLength`, prix > 0 arrondi à 0 → module « payant 0 € », écran de confirmation sans lien de sortie.
- Info : garde rôle N/A (page publique), divergence doc OpenPlay/AGENTS, échappement ✓, liste fermée capacités ✓.

### Audit 138 — `src/app/api/public/docs/route.ts` : 0 P1 / 3 P2 / 5 P3 / 7 Info

- 0 P1 (publique délibérée D4 + rate-limit 360/min en 1re ligne + 431, zéro secret, 10/10 chemins réels, scopes synchronisés sur le code) — cohérent 3ouu/az2a/do0t.
- P2 — 0 test de route (seul filet des P3-3), 6 opérations legacy sans aucune erreur déclarée + 429/413/431 absents côté v1, schémas de réponse = schémas de requête (types générés cassés).
- P3 — description « Lieux en lecture/écriture » fausse (lecture seule), `responsableId` proposé mais ignoré legacy, `toJSONSchema` sans try/catch (un futur `.transform()` casserait toute la doc), POST 201 sans schéma de contenu, scopes non vides sur `type: http` (non conforme OAS 3.1).
- Info : auth/rate-limit ✓, divulgation de surface assumée (commentée), aucun secret, 10 paths exacts, `demandes-amelioration` session hors doc = cohérent, pas de `Cache-Control` (borné).

### Audit 139 — `src/app/pages-publiques/**` (3 pages + form) : 0 P1 / 1 P2 / 6 P3 / 13 Info

- 0 P1 — locks ff3b libérés ; **concurrence** : `page.tsx` et `[id]/page.tsx` modifiées EN COURS (WIP non commité : garde + `idSchema` ajoutés → ff3b P2-A/P3-1 résolus) → **ne rien lancer avant commit/revue (R1)**.
- P2 — `nouveau/page.tsx` **sans aucune garde** (seule des 3) → correction recommandée via **`layout.tsx` serveur unique** (couvre les 3 en 1 fichier, calibre P2 comme le lot #31).
- P3 (3 nouveaux) — état vide liste absent, double-clic « Créer » (2 pages créées), fetch sans try/catch ; (3 confirmés ff3b non recomptés) projection/bornage, Host-snippet, double `estExpiree`.
- Info : `dangerouslySetInnerHTML` limité à `rendreTexteRiche` (échappement OK), double-clic déjà traité sur Renouveler/sélecteur photos, suppression protégée par `confirm`.

**Total vague 47 : 0 P1 / 6 P2 / 15 P3 / 25 Info.**
**Total cumulé (132 audits livrés) : 119 P1 / 323 P2 / 512 P3 / 663 Info.**

## Constats — vague 48 (audits lecture suite)

### Audit 140 — `src/app/api/docs/route.ts` (+ `src/lib/page-docs-api.ts`) : 0 P1 / 1 P2 / 5 P3 / 5 Info

- 0 P1 (choix public assumé + commenté, échappement avec test, zéro secret, `noindex`).
- P2 — CDN `@scalar/api-reference` chargé **sans version figée ni `integrity`** (flotte `latest` sur page publique) → chaîne d'approvisionnement = XSS total si compromis.
- P3 — aucun rate-limit sur `/api/docs`, aucune CSP (filet du P2), `echapperAttribut` sans échappement de l'apostrophe, pas de `cache-control`, `toJSONSchema` sans try/catch ni test (doc vide silencieuse).
- Info : XSS propre, aucun secret, en-têtes DENY/nosniff ✓, divergence doc hors périmètre signalée ; converge c411 (0 P1) → ne pas re-auditer.

### Audit 141 — `src/app/widget/page.tsx` (+ `next.config.ts`, `badge-midaserp`) : 0 P1 / 2 P2 / 4 P3 / 7 Info

- 0 P1 (lecture seule, requêtes paramétrées, publicité minimale conforme, aucun `dangerouslySetInnerHTML`, 0 route API widget).
- P2-A — la page iframable est rendue **dans le layout applicatif** → si cookie `session` same-site présent, l'iframe embarque chrome authentifié + `userId` + bannière de consentement (phishing crédible) ; correction = `src/app/widget/layout.tsx` (fichier nouveau, aucun lock).
- P2-B — exception `frame-ancestors` **jamais déclarée** + regex d'exclusion trop large (`/widgetfoo` sans aucun en-tête).
- P3 — aucun cache/débit (2-3 SELECT/hit), expiration filtrée APRÈS `.limit(3)` (widget vide), ignore `portfolioActif()` (fail-open vs fail-closed vitrine, hors périmètre à arbitrer), badge `noopener` sans `target="_blank"` (quitte le site du client dans l'iframe).
- Info : `?lang=` whitelist ✓, aucune injection, liens actus conformes, UTC cohérent, 0 test, antériorité ×4 sans correctif (2 constats propres).

### Audit 142 — `src/app/repondre/[id]/**` + `api/questionnaires/[id]/reponses/route.ts` : 1 P1 / 3 P2 / 5 P3 / 4 Info

- **P1** — route POST **100 % publique sans aucun rate-limit** (exemptée RBAC, 64 Ko bornés seulement) → spam/DoS en écriture, stats falsifiables, croissance disque illimitée. Correction : `estLimite` + plafond (⚠ `limiteur.ts` locké t024 → appeler sans modifier, sinon escalader).
- P2 — GET exposant PII (`repondantNom/Email`) à `mc`/`pilotage` alors qu'aucune UI ne l'appelle (à arbitrer avant suppression), aucune idempotence (double-clic = 2 réponses), 0 test de route.
- P3 — `id` non uuid → 500 page publique, aucune validation par type de question, 2 inserts non transactionnés (réponse orpheline), `reponses` sans `.max`, `maxLength` côté client absents.
- Info : échappement ✓, 404 uniforme (pas d'oracle), exemption POST voulue mais absente de `CHEMINS_EXCLUS`, aucun lock.

**Total vague 48 : 1 P1 / 6 P2 / 14 P3 / 16 Info.**
**Total cumulé (135 audits livrés) : 120 P1 / 329 P2 / 526 P3 / 679 Info.**

## Constats — vague 49 (audits lecture suite — famille store UI)

### Audit 143 — `src/app/store/[slug]/page.tsx` : 0 P1 / 0 P2 / 4 P3 / 7 Info

- 0 P1/0 P2 : 404 uniforme (slug inconnu ET non approuvé — pas d'oracle), requête paramétrée, JSX échappé, aucun champ interne sérialisé (`statut`/`auteurId` lus pour garde mais jamais rendus), `cheminPackage` jamais joint, `force-dynamic` cohérent.
- P3 — `select()` sans projection (5 colonnes rendues sur 11 chargées), lien `<a>` brut au lieu de `Link`, `<p>` vide sur description `''`, `generateMetadata` absente (SEO).
- Info : prix NULL/0 = « Gratuit » cohérent, `.limit(1)` unique par slug, 0 test.

### Audit 144 — `src/app/store/charte/page.tsx` : 0 P1 / 1 P2 / 2 P3 / 2 Info

- **`dangerouslySetInnerHTML` = SÉCURISÉ** : `charte.contenu` écrit uniquement par `modules:ecriture` puis systématiquement échappé par `rendreTexteRiche` (échappement AVANT transformation) + test XSS dédié.
- P2 — aucune CSP dans `next.config.ts` (seul vrai gap, connu 4b17). P3 — page publique `force-dynamic` sans cache (1 SELECT/hit), commentaire « une seule ligne vivante » inexact (insert-only versionné).
- Info : page publique conforme aux conventions, protection sur l'écriture ✓.

### Audit 145 — `src/app/store/[slug]/signaler/**` (+ route API) : 1 P1 / 1 P2 / 5 P3 / 7 Info

- **P1** — POST signalements anonyme sans rate-limit → INSERT illimité (déjà attribué à **T-085** lock libéré mais écriture en attente GO Q123 → transmis en appui, pas de doublon). P2 — aucun dédoublonnement (N lignes identiques).
- P3 — `maxLength` absent côté client (corriger dans la page, `validation.ts` locké t063), aucun filtre `statut="approuve"` (T-085), 404 affiché brut, garde `if (enCours) return` absente (Enter résiduel), `route.test.ts` absent (périmètre T-085).
- Info : anonymat volontaire et documenté, `encodeURIComponent` déjà corrigé, anti double-clic déjà en place, échappement OK, codes 404→400/413→400→201 corrects, `.returning()` complet (mineur).

**Total vague 49 : 1 P1 / 2 P2 / 11 P3 / 16 Info.**
**Total cumulé (138 audits livrés) : 121 P1 / 331 P2 / 537 P3 / 695 Info.**

## Constats — vague 50 (audits lecture suite)

### Audit 146 — `src/app/parametres-api/nouvelle/**` : 0 P1 / 3 P2 / 2 P3 / 6 Info

- 0 P1 : garde admin `clesApi:ecriture` en tête (`page.tsx:14-20`, livrée T-087) + doublon route, secret uniquement en `useState` (0 `localStorage`), échappement React ✓, `redirect` non révélant ✓.
- P2 (convergents 23VR) — aucun `enCours` (double-clic = 2 clés), fetch sans try/catch, `response.json()` sans `.catch` sur 201 (clé créée mais secret perdu → resoumission = 2e clé).
- P3 — 401 sans redirection `/login`, `LIBELLE_SCOPE` doublon de la liste fermée.
- Info : 503 registre affiché (scénario A connu), validation serveur robuste, lien d'entrée masqué si registre indisponible.

### Audit 147 — UI push (`notifications/page.tsx` + `preferences/mentions-notifications`) : 0 P1 / 3 P2 / 6 P3 / 4 Info

- 0 P1 : permission déclenchée en geste utilisateur, endpoint venu de `pushManager.subscribe` (le SSRF de la route API n'est pas aggravé côté client), échappement ✓, `href` préfixé `/`.
- P2 (cause unique) — **aucune des 3 mutations client ne vérifie `r.ok`** : POST abonnement → faux « activées » sur 403/500, DELETE → `unsubscribe()` local quand même = ligne zombie serveur, marquage « lu » optimiste sur 403 (rappel P2-2 antérieur).
- P3 — rollback absent sur `changerPreference`, `r.json()` sans `r.ok`, aucun timeout sur `serviceWorker.ready` (bouton bloqué), fetch mentions sans `.catch`, lien sur `entiteType` inconnu, permission demandée avant vérif config serveur.
- Info : double-clic correctement géré ✓, échappement ✓, `convertirClePublique` extractible/testable (0 test famille), effet sans cleanup mineur.

### Audit 148 — `src/app/api/licence/verifier/route.ts` : 0 P1 / 2 P2 / 3 P3 / 7 Info

- **Pas de conflit S2S ici** : clé interne seule, sans `verifierDroit` (cohérent appelant + `CHEMINS_PUBLICS`), ordre garde→quota→validation→base ✓, aucun fuite pré-auth ✓ (contrôle négatif validé), réponse 200 limitée à 4 champs.
- P2-1 **candidat P1 à arbitrer** — `registre-cache` classe tout non-2xx (dont 5xx/429) en `refus` → panne transitoire du registre = **coupure immédiate des options payantes sur tous les conteneurs** (pas de repli D13 annoncé). P2-2 — 0 test de quota 429 ni d'invariants post-garde.
- P3 — fenêtre fixe vs commentaire « glissante », `retry-after` toujours 60, clé interne partagée sans binding clientId (fuite inter-clients si fuite de clé).
- Info : quota en mémoire (documenté), pas de `no-store`, zod déprécié mais cohérent, **Info-6 à transférer** : conflit clé+session `/api/cles-api` confirmé (hors périmètre).

**Total vague 50 : 0 P1 / 8 P2 / 11 P3 / 17 Info.**
**Total cumulé (141 audits livrés) : 121 P1 / 339 P2 / 548 P3 / 712 Info.**

## Constats — vague 51 (audits lecture suite)

### Audit 149 — consommateur UI `mes-abonnements` (`modules-actifs/page.tsx` + `module-actif.tsx`) : 0 P1 / 0 P2 / 2 P3 / 6 Info

- 0 P1/0 P2 : garde session + MATRICE AVANT l'appel registre (D13), message « registre injoignable » affiché (jamais d'exception), échappement React intégral, `slug` validé par regex amont (défense à ne pas casser), IDOR trans-tenant du chantier S2S non propagé côté UI.
- P3 — fallback d'erreur brut non borné (max 200 c. à ajouter), `url_non_https` présenté comme transitoire (message trompeur).
- Info : états exhaustifs, `catch` réseau avec `role="alert"` + `finally`, `key={slug}` (doublure = warning seulement).

### Audit 150 — `src/app/api/modules/signalements/[id]/route.ts` (PATCH console) : 0 P1 / 4 P2 / 2 P3 / 5 Info

- 0 P1 : droit en tête, `idSchema`, **`lireCorps` T-063 bien appliqué**, 404 via `.returning()` (meilleur que le jumeau store).
- P2 — verbe de droit divergent console (`modules`) vs store (`modulesSignalements`) + commentaires MATRICE contradictoires → **QCM COORD1 requis** (règle R5) ; aucune machine à états (transition depuis états terminaux acceptée, écrasement `traiteLe/traitePar`) ; écriture non auditée (`consignerAudit` — appeler depuis la route, libs sous lock hdz4) ; 0 test (jumeau store en a 7).
- P3 — pas de colonne `version` (pas de 409 possible, migration additive), double `obtenirSession` (double HMAC).
- Info : `lireCorps` conforme, 404 propre, montants sans objet, réponse admin-only.

### Audit 151 — `src/app/api/modules/signalements/route.ts` (GET collection) : 0 P1 / 2 P2 / 4 P3 / 2 Info

- 0 P1 : 100 % authentifié (le POST anonyme vit sur la route store sœur, déjà traitée par T-085 avec rate-limit 5/15min).
- P2 — **mauvaise table MATRICE** (`modules` au lieu de `modulesSignalements`) + préfixe RBAC absent → entrée MATRICE (gestionnaire/mc/pilotage) **morte**, gestionnaire traite via store mais 403 en console (arbitrage commun avec l'audit 150) ; GET non borné (DUP 4b17/do0t).
- P3 — PII `emailSignalant` projetée alors que l'UI ne l'affiche jamais, machine à états absente (confirmé nouveau), `traitePar/traiteLe` écrits mais jamais projetés, 0 test.
- Info : aucun filtre `modules.statut` (doute sémantique déjà posé), `.returning()` complet en PATCH.

**Total vague 51 : 0 P1 / 6 P2 / 9 P3 / 13 Info.**
**Total cumulé (144 audits livrés) : 121 P1 / 345 P2 / 557 P3 / 725 Info.**

## Constats — vague 52 (audits lecture suite)

### Audit 152 — `src/app/retours-utilisateurs/[id]/page.tsx` : RIEN À AUDITER (page inexistante — seule la liste existe, auditée 135).

### Audit 153 — `src/app/erreurs/page.tsx` : 0 P1 / 2 P2 (déduplés, 0 nouveau) / 1 P3 / 7 Info

- 0 P1 : **modèle de garde conforme** (fail-closed avant le premier `db.select`, `redirect` NEXT_REDIRECT), assainissement à l'écriture (point unique via `enregistrerErreur`), échappement React complet, stacks stockées seulement hors prod.
- P2 déduplés — littéral `role !== "editeur"` vs `estAutorise` (ff3b :536), e-mail PII rendu en clair vs `retours-utilisateurs` qui le masque (4b17 C10, sous arbitrage `notification-feedback.md`).
- P3 — `.limit(500)` sans pagination (500 floods masquent les vraies erreurs — partagé avec la route API).
- Info : 6 nouveaux (ordre de garde conforme, `assainirMessageErreur` OK, échappement OK, fuseau eaa3, `leftJoin` propre, `force-dynamic` requis) ; **recommandation : micro-corriger 1 ligne dans le chantier transverse gardes Q12/Q28**.

### Audit 154 — `src/app/api/communaute/signalements/[id]/route.ts` + `auth/deconnexion/route.ts` : 0 P1 / 2 P2 / 7 P3 / 13 Info

- 0 P1/0 P2 sur la déconnexion ; les 2 routes = **les plus propres du sous-arbre** (verifierModerateur avant le corps, `idSchema`, `lireCorps` T-063, 404 vérifié, révocation T-007bis avant suppression cookie).
- P2-1 — PATCH décision de modération **sans aucune trace** (ni `consignerAudit`, ni `traitePar/traiteLe`/`version` → migration = lock `drizzle` → **arbitrage COORD1** ; correctif sans migration possible : tx + `consignerAudit`). P2-2 — 0 test sous `communaute/` (calibration interne = P2).
- P3 — pas de machine à états (signalement déjà clos réécritable), réponse PATCH inclut `signaleParEmail` alors que la page l'exclut, UPDATE sans try/catch, logout CSRF (atténué Lax) + sans rate-limit (appeler `estLimite` sans toucher au lib locké), 0 test déconnexion.
- Info : **route `deconnexion` sans appelant UI** (Q3 ouverte : instrumentation ou suppression ?), révocation robuste (pas de pollution de la Map), aucun corps lu (constat 500 sans objet), SameSite Lax, jeton partagé ERP (dédup audit 51).

**Total vague 52 : 0 P1 / 4 P2 / 8 P3 / 20 Info (3 périmètres, 1 vide).**
**Total cumulé (147 audits livrés) : 121 P1 / 349 P2 / 565 P3 / 745 Info.**

## Constats — vague 53 (audits lecture suite — 150e audit)

### Audit 155 — `src/app/billets/**` : RIEN À AUDITER (4 pages déjà couvertes : audits 80/123/125/126 ; locks tous libérés).

### Audit 156 — `src/app/confidentialite/page.tsx` + `src/app/mentions-legales/page.tsx` : 3 P1 (DUP c411 PL1/PL2) / 2 P2 / 5 P3 / 7 Info

- **P1-C1/M1 (DUP)** — 7 placeholders d'env (`CLIENT_NOM`, `HEBERGEUR_*`, `EDITEUR_*`…) **jamais injectés** : `docker-compose.prod.yml` n'en injecte aucune et `.env.example` les déclare vides → en prod, l'infolegale RGPD affiche en permanence « à renseigner » (art. 13 non communiqué) et l'éditeur/hébergeur ne sont **pas identifiés** (LCEN art. 5-2). **Correctif unique compose + `provisionner-client.sh` = 3 P1 résolus.**
- **P1-M2 (DUP)** — `mentions-legales` : section **propriété intellectuelle / droits d'usage absente** (LCEN art. 6) + pas de CGU.
- P2 — section OpenReplay conditionnée à une env compilée non passée en `build.args` côté client (divergence « tracker actif » vs « déclaration art. 13 »), responsable de la publication = personne morale seule (LCEN exige identité).
- P3 — transferts hors UE sans garanties nommées (art. 46), conservation sans durées chiffrées (art. 13(2)(a)), droits incomplets (opposition art. 21, délai 1 mois), 0 test, `ASSOCIATION_SIREN` jamais affiché.
- Info : échappement OK ×2, `force-dynamic`, promesses OpenReplay internes cohérentes, `/mentions-legales` figée depuis le 26/12 (désynchronisée), commentaire « provisionné par le script » contredit par le code.
- **Ne pas repartir en correction sans révocation des GO c411** (PL1/PL2).

### Audit 157 — pages UI `src/app/questionnaires/**` : 0 P1 / 2 P2 / 7 P3 / 9 Info

- 0 P1 : garde RSC + `idSchema` + `limit(1)` présents sur les 3 pages (T-083J → eaa3/ff3b corrigés), RBAC serveur conforme, 0 XSS, builder déjà audité 4b17 (exclu).
- P2 (nouveaux) — **en-tête `Host` pilotable** → lien de réponse `/repondre/{id}` fabriqué par l'admin (motif partagé par **5 fichiers** → lot unique), branche `reponses` du composant stats affiche emails/textes bruts à `mc`/`pilotage` (localisation UI du P1 serveur 4b17, ne pas recompter le serveur).
- P3 — liste non projetée/non bornée (ff3b F2/I2), lien « Nouveau questionnaire » pour rôles lecture seule (F3), état vide absent (F4), `questions` non bornées, fetch stats sans abort, état vide stats, `key` dupliquables, largeur barre >100 %, `enCours` absent sur « Créer » (double-clic = 2 questionnaires), `json()` sans `.catch`.
- Info : `nouveau` sans garde = **T-089 annulée à rouvrir sous GO**, échappement ✓, `statut` épuisé, aucun PII répondant dans la page.

**Total vague 53 : 3 P1 (DUP) / 4 P2 / 12 P3 / 16 Info (3 périmètres, 1 vide).**
**Total cumulé (150 audits livrés) : 124 P1 / 353 P2 / 577 P3 / 761 Info.**

## Constats — vague 54 (audits lecture suite)

### Audit 158 — `src/lib/questionnaire-stats.ts` (+ route stats) : 2 P1 / 5 P2 / 5 P3 / 8 Info

- **P1-1 CONFIRMÉ (4b17 inchangé)** — branche texte renvoie les **réponses brutes** dont e-mails/dates des répondants (`TYPES_TEXTE` contient `email`+`date`) aux rôles `mc`/`pilotage` qui ont `questionnaires:lecture` mais PAS `contacts:lecture` → contourne le rôle « KPI agrégés » de `pilotage`. Correction : exclure `email`/`date` du renvoi brut ou restreindre à admin/gestionnaire + aligner le commentaire de la route.
- **P1-2 CONFIRMÉ** — moyenne d'échelle **non bornée** : `options` jamais lues (`QuestionPourStats` ne les porte pas), POST public sans session accepte `{"<id>":"999999"}` → « Moyenne : 999999.0 » affichée. Correction : lire les bornes et borner + valider côté POST.
- P2 — `split("\n")` appliqué à `texte_long` (2 réponses pour 1 réponse multi-lignes), fail-open `questionId` orphelin (dégradé de 4b17 P1-3 — FK cascade le rend non atteignable, arbitrer), type inconnu → branche `choix` silencieuse, **route stats sans `idSchema`** (500 22P02), select non borné.
- P3 — `Number("")=0` pollue la moyenne, décompte non trié, moyenne non arrondie, barres >100 %, `[]` → option fantôme `""`.
- Info : fonction pure ✓, div. par zéro gérée, PII non transitée par le select (la fuite vient de la branche texte), 5/5 tests verts mais 8 cas manquants, **0 fix depuis 4b17**, route sœur `GET /reponses` renvoie `repondantNom/Email` complets (contexte), artefact `.ts.patch` à vérifier.

### Audit 159 — `src/lib/modeles-questionnaires.ts` (+ `questionnaires/nouveau`) : 2 P1 / 4 P2 / 5 P3 / 7 Info

- **P1-1** — boucle de POST des 5 questions **sans `reponse.ok` ni rollback** puis `router.push` inconditionnel → questionnaire créé à moitié présenté comme réussi (convergent 4b17 P1-1 / c411 M1, inchangé). **P1-2** — invariant des 7 types de question en **triple copie** (TS/zod/pgEnum) jamais réconcilié ni testé → ajout futur = 400 silencieux absorbé par P1-1.
- P2 — 0 test de fichier, `modele` non validé côté serveur (chaîne libre ≤100), fail-open clé inconnue `?? []`, création non atomique (1 POST + N POST, `ordre` réécrit).
- P3 — `MODELES` mutable (pas d'`as const`), unicité des `clé` non garantie, page `nouveau` sans garde (défaut systémique des 7 pages `nouveau`, pas isolable), bornes zod non portées par le type, `ordre` sans `.min(0)`.
- Info : fichier 100 % déclaratif, échappement OK, droits OK sur les routes, validation des modèles conforme aujourd'hui, **numéros de lignes 4b17/c411 périmés**, aucune route API publique des modèles.

### Audit 160 — `src/app/api/modules/guideline/route.ts` (+ `api/store/guideline`) : 0 P1 / 2 P2 / 5 P3 / 3 Info

- 0 P1 : droit admin en 1re instruction + double filet, `lireCorps` T-063 **résolu** (413/400), zod strip, GET public à 4 colonnes, XSS aval neutralisé (`texte-riche`), isolation par base.
- P2 (confirmés swh/M35/M36) — écriture **sans audit** (`creerAvecAudit` applicable tel quel), **écrasement silencieux** de la charte courante (aucune `UNIQUE(version)` → contenu changé sans changer la chaîne acceptée par l'auteur → consentement vidé de sens ; migration additive requise).
- P3 — **neuf** : borne corps 64 Ko < borne contenu 20 000 UTF-16 (413 sur contenu non-ASCII légitime), DB sans try/catch (500 non JSON ×2), endpoint write-only orphelin (aucun écran d'édition), départage `misAJourLe` non déterministe, schéma local vs `validation.ts`.
- Info : 401/403/400/413/201/404 conformes, route sur les 2 déploiements (pas de fuite inter-clients), pas de rate-limit acceptable admin-only, 3 constats swh résolus.

**Total vague 54 : 4 P1 / 11 P2 / 15 P3 / 18 Info.**
**Total cumulé (153 audits livrés) : 128 P1 / 364 P2 / 592 P3 / 779 Info.**

## Constats — vague 55 (audits lecture suite)

### Audit 161 — `src/app/api/questionnaires/[id]/reponses/route.ts` : DÉJÀ COUVERT (audit 142) — pas de ré-audit.

### Audit 162 — `src/lib/openreplay.ts` : 0 P1 / 2 P2 / 3 P3 / 6 Info

- **0 P1** : les 3 P1 RGPD historiques (v0hf) sont **vérifiés corrigés et non régressés** — chaîne de consentement câblée de bout en bout (bannière hors condition de session → 3 gates d'instanciation → `discard()` au retrait), pages sensibles exclues avec patch de navigation fail-closed, `privateMode`+`domSanitizer`+pseudonymisation, D13 propre (0 levée), 23 tests trackés.
- P2 — `ingestPoint` transmis brut (prouvé : la SDK écrase le défaut même par `""`) → soit suivi **mort en silence** avec la config Docker, soit exfiltration vers un domaine arbitraire si la variable est erronée (UX10/Q87 ouvert). P2-2 — `tenantDepuisHote()` = 1er label du hostname alors que tous les clients partagent un projet (cloisonnement non assuré, v0hf P2-4).
- P3 — regex `CLES_PII` non ancrée (sur-blocage), `appliquerIdentite` jamais rejoué après démarrage en cours, `masquerTexte` ne couvre pas les noms libres.
- Info : clé projet `NEXT_PUBLIC_` non secrète par conception, `connexion_echouee` devenu mort (page exclue), aucun `unmask` (replays opaques — chantier UX11), art. 13 couvert (UX12), **incohérence de lock t052 à arbitrer**, aucun lock actif.

### Audit 163 — routes `src/app/api/questionnaires/[id]/questions/**` : 1 P1 / 5 P2 / 6 P3 / 4 Info

- **P1-1** — DELETE de question avec `ON DELETE cascade` sur `reponses_valeurs` → **destruction irréversible des réponses collectées** sans décompte, sans 409 (la FK cascade évite le catch), sans trace « avant » dans l'audit ; seule protection = `window.confirm` client. Correction : compter + journaliser le décompte (décision produit : 409 vs confirmation serveur).
- P2 — POST sans existence du questionnaire (FK → 500 non JSON), PATCH `?? false`/`|| null` qui reset `obligatoire`/`options` si absents (fenêtre réduite par le schéma non partiel mais défaut réel), INSERT/PATCH bruts sans audit (seuls les DELETE sont audités), `options` jamais exigée pour `choix_*`/`echelle` (question sans réponse possible), **enum des 7 types dupliquée en 4 endroits** (pgEnum/zod/TS/UI — dérivation impossible).
- P3 — GET sans 404 sur le parent (200 `[]`), GET non borné, `ordre` par COUNT non atomique + tri sans second critère, `ordre` sans bornes, `await` sur fonction synchrone + double vérif suppression, aucun garde `statut="publie"` (questionnaire publié modifiable à chaud — à arbitrer).
- Info : fichier parasite `route.ts.patch` tracké dans git (à supprimer), commentaire FK trompeur (409 inatteignable), `mis_a_jour` snake_case, table absente de la MATRICE (cohérent, à commenter), **droits 4 handlers + IDOR + `lireCorps` T-063 conformes** (T6 corrigé ; E1/F1/F2/G1/G2/T7/T8 restent ouverts).

**Total vague 55 : 1 P1 / 7 P2 / 9 P3 / 10 Info (3 périmètres, 1 déjà couvert).**
**Total cumulé (156 audits livrés) : 129 P1 / 371 P2 / 601 P3 / 789 Info.**

## Constats — vague 56 (audits lecture suite)

### Audit 164 — `src/app/questionnaires/[id]/questionnaire-builder.tsx` : DÉJÀ COUVERT (audit 4b17 : 0 P1 / 1 promotion / 3 P2 / 6 P3) — pas de ré-audit.

### Audit 165 — `src/components/banniere-consentement-suivi.tsx` : 0 P1 / 1 P2 / 5 P3 / 6 Info

- **0 P1** : mécanique de consentement saine — « Refuser » = abandon complet (`retirerConsentementSuivi` + `discard()` + mémorisation), cohérent avec `openreplay.ts` (le composant n'écrit jamais la clé directement), fail-safe stockage, échappement texte statique, a11y correcte (`role=region`, focus à l'ouverture, Échap).
- P2 — après « Retirer mon accord », le mode gestion propose « Accepter » qui affiche **« accord actif »** alors que le tracker refuse une 2e instance sans rechargement → promesse RGPD/UI fausse.
- P3 — focus jamais restitué au déclencheur (WCAG 2.4.3), contraste du lien « Gérer » non garanti (réversibilité art. 21 difficile à repérer), `setEtat("accorde")` même si le stockage a échoué, bannière montée aussi dans l'iframe `/widget`, test à littéral auto-référentiel.
- Info : clé refus locale distincte mais cohérente, refus = aucun redémarrage sans reload, bannière sur toutes les pages (tracker reste bloqué sur les sensibles), 0 XSS, handlers React non testés (limite node documentée).

### Audit 166 — `src/app/export-fec/page.tsx` (+ `export-fec-form.tsx`) : 0 P1 / 1 P2 / 4 P3 / 8 Info

- **0 P1** : garde conforme (`mouvements:lecture` → `redirect` avant toute donnée), triplet page ↔ API ↔ RBAC ↔ nav aligné sur la même table MATRICE (triple contrôle deny-by-default), double-clic couvert, échappement OK, aucune PII d'autrui.
- P2 — changer les dates n'invalide pas l'aperçu → téléchargement en 1 clic d'une **période jamais vérifiée** (FEC généré sur des totaux qui mentent — conformité A47).
- P3 — `try/finally` sans `catch` (échec silencieux), aucun contrôle `debut<=fin`/état vide, date du jour en UTC (période inversée le 1er janvier 00-02h), lien actif malgré les lacunes (avertissement textuel seulement ; le refus serveur est déjà porté par `coord-audit-export-fec`, non recompté).
- Info : garde conforme, aucun `db.` en page, doublons équilibre/select non borné non recomptés, champs morts `periode`/`nombreLignesEcritures`, **note T-087 fausse** (annonce `billets:lecture`, le code a `mouvements:lecture` → corriger la note), réserve c411 : classement `export-fec` en zone finance/lot25 **à confirmer**.
- **MILESTONE** : après cet audit, toutes les pages hors zones interdites ont un audit dédié.

**Total vague 56 : 0 P1 / 2 P2 / 9 P3 / 14 Info (3 périmètres, 1 déjà couvert).**
**Total cumulé (159 audits livrés) : 129 P1 / 373 P2 / 610 P3 / 803 Info.**

## Constats — vague 57 (audits lecture suite — libs d'intégration)

### Audit 167 — `src/lib/notification-feedback.ts` : 1 P1 / 2 P2 / 4 P3 / 5 Info

- **P1-1 (intégrité de livraison)** — le fix timeout T-053b (`AbortSignal.timeout(10s)` + 2 tests) est dans le **working tree non committé** (HEAD ne l'a pas) → aucun état QA valide (R14 interdit de QA sur working tree), `git checkout` perdrait le fix. Correction : commit dédié lib+test avant toute clôture.
- P2 — réponses Brevo non-OK ignorées (`!res.ok` jamais testé → clé invalide = notification muette à vie), `await` de l'envoi avant la 201 (jusqu'à 10 s de latence sur le POST public).
- P3 — nom **et e-mail** de l'auteur envoyés à Brevo alors que l'UI n'affiche que nom+rôle (divergence à trancher), sauts de ligne dans le `subject`, quota Brevo contourné (0 appelant de `reserverEnvoiBrevo`, plafond journalier absent — dette T-048b), lacunes de tests.
- Info : D13 propre (clé absente = early return, aucun throw), non-forçabilité du destinataire, aucun secret logué, env déclarées mais absentes des compose (inerte en Docker conforme), recouvrement `coord-audit-notification-feedback`.

### Audit 168 — `src/lib/traduction.ts` (+ cron) : 0 P1 / 4 P2 / 6 P3 / 4 Info

- 0 P1 : clé cloisonnée au service cron, hôtes codés en dur en HTTPS (pas de SSRF), contenu échappé à l'affichage via `rendreTexteRiche`, D13 conforme sur les chemins requête.
- P2 — cron nocturne **sans filtrage** (`publie=false`/expirées re-traduites, `onConflictDoUpdate` qui écrase toujours) → quota DeepL 500k car./mois épuisé en quelques nuits, `fetch` **sans `AbortSignal.timeout`** (seul du repo), 429/402/503 non gérés + 1re erreur qui avorte tout le run, **`langueValide()` (gate fail-closed du widget) sans aucun test**.
- P3 — `DEEPL_API_KEY` en `texte` au lieu de `secret`, `VITRINE_LANGUES_CIBLES=en` par défaut actif sans clé (lien « EN » qui sert toujours du FR), `traduireTexte` lève si clé absente (contraire à la règle optionnelle), réponse non validée = texte FR marqué « traduit », 1 requête par texte (pas de lot), tests sans branche `!ok`/hôte payant.
- Info : clé non fuite, D13 scripts silencieux, échappement prouvé hors zone vitrine, contenu envoyé à DeepL = fonctionnalité assumée (runbook rotation).

### Audit 169 — `universign*` (lib + webhook + route callback) : 1 P1 / 7 P2 / 5 P3 / 7 Info

- **P1-1** — idempotence du callback **sans claim atomique** et dédup T-051 (`cleWebhookUniversign`…) **jamais importée dans la route** = code mort → re-livraisons concurrentes = double téléchargement + PDF orphelin UUID jamais supprimé. Correction : câbler la dédup + `WHERE ... AND statutSignature <> 'signe'`.
- P2 — `UNIVERSIGN_API_URL` non validée sur le chemin public du callback (ancien P1-B T-048f), anti-rejeu JWS absent (ancien P1-A, décision d'architecture à escalader), téléchargement sans borne de taille, clé rate-limit sur 1re valeur XFF (chantier transverse #158/#178/#190), pas de garde `universignConfigure()` en tête (instance non configurée → 502 → re-livraison en boucle), échec JWKS transitoire confondu avec signature invalide → 400, chemin nominal `completed` non testé.
- P3 — DB/`ecrireDocument` hors try, `payload.id` sans pattern (502 au lieu de 400), `signatureFichierUrl` hors garde URL, test XFF absent, dédup mémoire par process à répercuter en README.
- Info : callback fail-closed correct (alg épinglé PS256, rejet avant tout appel réseau), aucun secret fuité, zod + `ID_RE` + bornure corps 64 Ko + rate-limit avant lecture conformes, 53 tests verts, worktree propre.

**Total vague 57 : 2 P1 / 13 P2 / 15 P3 / 16 Info.**
**Total cumulé (162 audits livrés) : 131 P1 / 386 P2 / 625 P3 / 819 Info.**
