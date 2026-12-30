# Rapport Coordinateur Enfant — coord-20261229-233800-h5v2

- ID: coord-20261229-233800-h5v2
- Heure: 2026-12-29 23:38:30
- Statut: actif
- Mission: audits P1 lecture seule autorisation.ts + auth.ts + jeton-api-publique.ts + validation.ts + api.ts + erreurs-postgres.ts + ecriture-auditee.ts + surface registre + audit.ts + api-publique-v1.ts + db/index.ts + db/schema-audit.ts (fallback, aucune tâche A_FAIRE) ; ACK COORD1 absent
- Interdictions confirmées: pas de question utilisateur ; aucun canal utilisateur ; pas d'utilisation de l'outil `question` ; interlocuteur unique COORD1 ; jamais `main` ; jamais force push ; pas de code métier sans GO COORD1 ; QA avant commit code.

## ACK bootstrap
- Heartbeat créé: `docs/heartbeat-coord-20261229-233800-h5v2.md`
- Registry mis à jour: `docs/coord-registry.md`
- Rapport créé/mis à jour: `docs/coord-coord-20261229-233800-h5v2-report.md`
- Log CONNECT ajouté: `docs/coord-log.md` (2026-12-29 23:38:40)
- ACK COORD1: absent au moment du bootstrap, au check log, et au heartbeat de suite. Pas de blocage, poursuite tâche sûre.

## Contexte / contrôle mémoire
- `FreePhysicalMemory=2275824` KB (~2.22 Go) => mode SÉQUENTIEL (pas de nouveau thread parallèle).
- Commande de contrôle: `wmic OS get FreePhysicalMemory /Value`

## Tâches
- Lecture `docs/coord-tasks.md`: aucune tâche `A_FAIRE` non verrouillée.
- T-004 BLOQUÉ (coord3, zone RGPD/GED) ; T-005 BLOQUÉ (lot30, webhooks/prospection/support/vitrine) ; T-007/T-010 EN_COURS.
- Action appliquée (fallback bootstrap): audits P1 lecture seule sur périmètres non lockés, hors zones interdites (contacts, documents, prospection, support, webhooks, vitrine).

## Audit P1 (lecture seule) — `src/lib/autorisation.ts`
Périmètre: fichier unique `src/lib/autorisation.ts` (329 lignes). Aucune modification.

### Synthèse
- Cœur deny-by-default confirmé. Aucun bypass direct dans le fichier.
- Risques principaux: secrets manquants -> 500 au lieu de 401, typage faible, couverture MATRICE incomplète.

### Constats
- **C1 (OK)** Deny-by-default: `estAutorise` (l.255-257) `?? false`; `verifierDroit` (l.264-280) => 401/403/null.
- **C2 (OK)** 6 rôles cohérents; `artiste` sans lecture table-wide; `pilotage` lecture seule; `editeur` limité erreurs/demandes.
- **C3 (OK)** Tables sensibles protégées: `clesApi`, `webhooksAbonnements`, `utilisateurs` admin seul; `paiements`/`mouvements` admin+gestionnaire écriture, pilotage lecture.
- **C4 (P2)** Tables absentes MATRICE: `abonnements` (registre), `devises`, `tauxChange`, `traductionsInterface`, `abonnementsPush`, `chatterMessages`, `chatterPiecesJointes`, `pagesPubliquesTraductions`, `vitrineInformationsTraductions`, tables de jointure.
- **C5.1 (P2)** Cast `session.role as Role` non gardé (l.275).
- **C5.2 (P2)** Clés table non typées (`Record<string,...>`).
- **C6.1 (P1)** Secret manquant => 500 possible (`obtenirSession` -> `verifierJetonSession` -> `secret()` lève si `SESSION_SECRET` absent; idem API publique / `clePublique()`).
- **C7 (info)** `abonnements` absent de MATRICE.

## Audit P1 (lecture seule) — `src/lib/auth.ts`
Périmètre: fichier unique `src/lib/auth.ts` (69 lignes). Aucune modification. Revue statique.

### Synthèse
- Cœur crypto globalement sain (HMAC SHA-256, timingSafeEqual, scrypt sel aléatoire). Écarts: P1 secret manquant (500), payload sans validation runtime, pas de révocation/rotation.

### Constats
- **A1 (P1, confirme P1.1)** `secret()` (l.5-11) lève `Error("SESSION_SECRET n'est pas défini")` si absent/vide; appelé par `creerJetonSession` (l.42) et `verifierJetonSession` (l.50) => exception non maîtrisée => 500 possible côté appelants.
- **A2 (OK)** Signature HMAC SHA-256 base64url, format `data.signature`, vérification longueur puis `timingSafeEqual` (l.50-58).
- **A3 (P2)** Parsing JSON sans validation schéma (l.62-64). Champs `id/email/role/nom` non validés runtime; `role` string libre (pas d'allowlist). Si `expiresAt` absent/`undefined`, comparaison `undefined < Date.now()` = false => jeton signé malformé pourrait être accepté comme non expiré.
- **A4 (OK/P3)** Expiration vérifiée (`expiresAt < Date.now()`, l.66), durée 12h (l.3). Cas égalité négligeable.
- **A5 (P2/P3)** `verifierMotDePasse` (l.19-27): scryptSync N=16384 r=8 p=1 (défauts Node, non épinglés), sel 16 bytes, dklen 64, timingSafeEqual avec garde longueur. Format invalide peut lever exception (sel/hash manquant, hex invalide) => `false` non garanti sur entrée invalide.
- **A6 (P2)** Pas de révocation/`jti`/état serveur: jeton stateless valable jusqu'à expiration (déconnexion/compromission/changement rôle non effectifs avant 12h).
- **A7 (P3)** Secret faible non vérifié (longueur/entropie), pas de rotation/kid/double-secret.
- **A8 (P3)** Payload non borné (risque atténué car signature vérifiée avant parse JSON).

### Recommandations
- **P1.1** Dégrader proprement en 401 quand `SESSION_SECRET` absent (capter dans `obtenirSession`/appelants ou rendre `secret()` géré) + idem `API_PUBLIQUE_CLE_PUBLIQUE`.
- **P2.1** Valider payload session au runtime (schéma zod: userId/id, email, role allowlist, nom, expiresAt number) et refuser si invalide.
- **P2.2** Garde de type rôle (`estRole`) avant usage RBAC.
- **P2.3** Durcir `verifierMotDePasse` pour retourner `false` sur format invalide (try/catch local).
- **P2.4** Compléter MATRICE pour tables manquantes après audit routes.
- **P2.5** Étudier révocation/jti ou version de session (GO requis).
- **P3.1** Épingler paramètres scrypt explicitement.
- **P3.2** Exiger secret fort + rotation planifiée.
- **P3.3** Borne taille jeton/payload.

## Audit P1 (lecture seule) — `src/lib/jeton-api-publique.ts`
Périmètre: fichier unique `src/lib/jeton-api-publique.ts` (86 lignes). Aucune modification.

### Synthèse
- Point fort: verify-then-parse (signature vérifiée avant JSON.parse). Ed25519 utilisé correctement.
- Faiblesses: clé publique absente/invalide masquée en `null` (401 implicite, pas 500), payload sans validation runtime, expiration fail-open sur type invalide, pas de révocation/jti/claims contexte.

### Constats
- **J1 (P1 obs/fiabilité)** `clePublique()` (l.34-40) lève si `API_PUBLIQUE_CLE_PUBLIQUE` absente/invalide, mais l'exception est capturée par `try/catch` de `verifierJetonApiPublique()` (l.64-73) => retour `null` (401 implicite) au lieu d'erreur serveur explicite. Misconfig masquée. Asymétrie avec `signerJetonApiPublique()` (throw propagé).
- **J2 (P2)** Clé recréée à chaque appel (pas de cache). Pas de contrainte `asymmetricKeyType === "ed25519"`. `split(".")` tolère segments supplémentaires.
- **J3 (OK/P1)** Verify-then-parse confirmé (verify l.65-74 puis JSON.parse l.76-82). Mais validation runtime payload quasi absente: cast TS seulement.
- **J4 (P1)** `expiresAt` seul contrôle `payload.expiresAt < Date.now()` (l.83). Si `undefined/NaN/non numérique`, comparaison false => jeton signé accepté (fail-open). `clientId`/`scopes` non validés (type/forme/allowlist). Pas de `iss/aud/sub/nbf/iat/role/jti`.
- **J5 (P2/P1 selon exigence)** Pas de `jti`, pas de révocation, pas de `kid`/rotation multi-clés. Jeton volé valide jusqu'à expiration.
- **J6 (P2)** `dureeMs` non bornée à l'émission (l.45,50): `NaN/Infinity/très grand` possibles => jetons incohérents ou quasi permanents.
- **J7 (P2)** Erreurs indistinguables (`null` pour format/signature/clé/config/JSON/expiration). Pas de journalisation.
- **J8 (P3)** Pas de borne taille jeton; horloge non injectable (`Date.now()` l.50,83).

### Recommandations
- **P1** Distinguer misconfig clé publique (erreur serveur/log) du jeton invalide (401); ou fail-fast au démarrage.
- **P1** Validation runtime stricte du payload (clientId string non vide, scopes array de strings, expiresAt number fini) + fail-closed.
- **P1** Corriger fail-open expiration (`typeof expiresAt === 'number' && Number.isFinite(...) && expiresAt > Date.now()`).
- **P1/P2** Borner `dureeMs` (min/max).
- **P2** Ajouter/valider claims contexte (`iss`,`aud`,`iat`,`nbf`,`jti`,`kid`) + révocation/rotation.
- **P2** Cache clé publique + vérifier type Ed25519.
- **P2** Journaliser raisons internes (sans secret).
- **P3** Exiger 2 segments exacts, borner taille jeton, horloge injectable.


## Audit P1 (lecture seule) — `src/lib/validation.ts`
Périmètre: fichier unique `src/lib/validation.ts` (704 lignes). Aucune modification.

### Synthèse
- Points positifs: pas de `passthrough`/`catchall`/`z.any` (2 `z.unknown()` seulement), pas de `z.coerce.*`, UUIDs/enums majoritairement bons, `validerCorps` ne fuit pas stack/valeurs/issues brutes.
- Risques: mots de passe sans max, `entree` WASM et import lignes non bornées structurellement, montants sans `finite()`/bornes max, dates non validées calendairement, quelques champs libres sans max.

### Constats
- **V1 (P1)** Mots de passe sans borne max: `identifiantsSchema.motDePasse` (min 1), `inscriptionCommunauteSchema.motDePasse` (min 12), `utilisateurSchema.motDePasse` (min 12) => risque DoS hash CPU sur endpoints auth. Reco: `.max(128/256)`.
- **V2 (P1)** `executionModuleClientSchema.entree` = `z.unknown().optional()` (l.533) sans limite taille/profondeur => DoS payload vers exécution module.
- **V3 (P1)** `importSoldeOuvertureRequestSchema.lignes` = `z.array(z.record(z.string(), z.unknown())).max(5000)` (l.689) borne le nombre mais pas taille/profondeur/nb clés par objet; validation forte déléguée aux routes alors que schémas ligne existent.
- **V4 (P1/P2)** Montants sans `.finite()`/borne max (et parfois min): `paiementSchema.montantSaisi/montantCalcule` (nullable, sans bornes), `mouvementSchema.montant`, `echeanceSchema.montant`, `financementSchema.montantDemande/montantObtenu`, `budgetSchema.montantPrevu`, `importSoldeTresorerieSchema.montant`, `donSchema.montant`/`cotisationSchema.montant`/`billetSchema.prix`/`tauxChangeSchema.taux` (positive/nonnegative mais pas finite/max).
- **V5 (P2)** `dateSchema` (l.7-9) regex format seulement => accepte dates calendaires invalides (`2026-02-31`). Champs date texte libres non alignés: `pagePubliqueSchema.date`, `documentMetaSchema.dateDocument`, `documentMajSchema.dateDocument`.
- **V6 (P2)** `webhookAbonnementSchema.url` (l.28) `.url()` sans max ni restriction protocole https.
- **V7 (P2)** Champs sans max: `pagePubliqueSchema.contenu` (min 1), `connecteurProspectionSchema.secret`, `cleApiJetonSchema.secret`, `pagePubliqueSchema.photoUrls[]` (items/URLs non bornés).
- **V8 (P2)** `cleApiCreationSchema.scopes` non borné en nb/longueur/format côté schéma (défense en profondeur insuffisante).
- **V9 (P2)** `reponseQuestionnaireSchema.reponses` non borné (nb clés, taille strings, taille arrays).
- **V10 (P3)** `validerCorps` (l.692-704) ignore `path` des issues (DX), mapping interne `{succes,erreur}` à aligner avec contrat route `{error}`.
- **V11 (P3)** Incohérences: `parametresEntiteSchema.siret/tvaIntracommunautaire` moins stricts que `contactSchema`; `mouvement/budget.sens` et `financement.statut` libres; devises non `[A-Z]{3}`; pas de politique `.strict()` explicite.

### Recommandations
- **P1** Max sur mots de passe; borner/structurer entrée WASM; valider import par type avec schémas ligne; ajouter `.finite()`+bornes max sur montants.
- **P2** Date calendaire valide + uniformiser champs date; URL webhook https+max; max sur contenu/secret/photoUrls/scopes/réponses questionnaire.
- **P3** Exposer paths validation; harmoniser siret/TVA/devise/sens/statut; expliciter politique strict/strip.

## Audit P1 (lecture seule) — `src/lib/api.ts`
Périmètre: fichier unique `src/lib/api.ts` (41 lignes). Aucune modification.

### Synthèse
- Helper mince conforme au nominal (verifierDroit suppression d'abord, mapping 404/409/204, pas de fuite SQL). Pas d'injection SQL identifiée (Drizzle paramétré).
- Écarts: erreurs DB inattendues non normalisées en `{error}` (500 framework), `id` non validé (UUID invalide => 500), robustesse concurrence suppression héritée de `supprimerAvecAudit`.

### Constats
- **AP1 (OK)** `verifierDroit(request, droitTable, "suppression")` avant action (l.23-24). Refus retourné tel quel.
- **AP2 (OK)** Mapping statut: `introuvable`->404 `{error:"Introuvable"}` (l.29-30), `conflit_fk`->409 message générique sans détail SQL (l.31-37), `ok`->204 sans corps (l.38-39). Conforme AGENTS.
- **AP3 (P2)** Pas de garde d'exhaustivité runtime sur le switch (l.28-40).
- **AP4 (OK/P2)** `table` typée Drizzle (`PgTable & { id: AnyPgColumn }`), pas d'interpolation SQL. `droitTable` constante côté appelants; table inconnue => 403 via deny-by-default.
- **AP5 (P1)** `id` non validé (UUID attendu). UUID invalide / erreur DB inattendue remonte non capturée (`supprimerAvecAudit` throw hors FK) => 500 non normalisé `{error}` (contrat API rompu).
- **AP6 (P2)** Robustesse héritée `supprimerAvecAudit`: select-then-delete sans verrou/rowcount; suppression concurrente peut produire audit fantôme + 204 trompeur. Pas de `conditionAcces` comme `modifierAvecAudit`.
- **AP7 (P3)** `estViolationUniciteEmail` teste `23505` générique (nom trompeur); pas de test unitaire dédié `api.ts`.

### Recommandations
- **P1** Normaliser erreurs inattendues en `{error: "Erreur interne"}` contrôlé + mapper UUID invalide (400/404) ou intercepter `22P02`.
- **P2** Suppression atomique via `delete(...).returning()`/rowcount; garde exhaustivité switch; envisager `conditionAcces` si suppression scopée.
- **P3** Renommer/alias helper unicité; ajouter tests unitaires `supprimerParId` (mocks verifierDroit/supprimerAvecAudit).

## Audit P1 (lecture seule) — `src/lib/erreurs-postgres.ts`
Périmètre: fichier unique `src/lib/erreurs-postgres.ts` (19 lignes). Aucune modification.

### Synthèse
- Utilitaire clair, sans fuite d'info. Détection nominale OK sur objet plat (`code` 23503/23505).
- Limites: ne suit pas `cause`/erreur enveloppée (faux négatifs possibles avec wrappers Drizzle/postgres.js => 500 au lieu de 409), nom `estViolationUniciteEmail` trompeur (toute contrainte unique 23505).

### Constats
- **EP1 (OK)** `estErreurPostgres` (l.5-11) garde type + présence `code` + comparaison stricte; pas d'accès message/detail/stack.
- **EP2 (P1/P2)** Faux négatifs si erreur enveloppée (`erreur.cause.code`) car seul le root est inspecté. Impact: `supprimerAvecAudit`/routes peuvent renvoyer 500 au lieu de 409 FK/unicité.
- **EP3 (P2)** Faux positifs possibles: tout objet arbitraire avec `code` 23503/23505; 23505 de contrainte non-email classée comme "unicité email" par nom/API.
- **EP4 (P3)** `estViolationUniciteEmail` (l.17-19) = toute unicité 23505, nom réducteur. Tests existants ne couvrent pas wrappers/cause.

### Recommandations
- **P1/P2** Descendre dans `cause` (profondeur bornée) pour détecter PostgresError enveloppée; ajouter tests wrappers.
- **P2** Renommer en `estViolationUnicite` ou spécialiser par contrainte.
- **P3** Durcir marqueur Postgres et compléter tests.

## Audit P1 (lecture seule) — `src/lib/ecriture-auditee.ts`
Périmètre: fichier unique `src/lib/ecriture-auditee.ts` (167 lignes). Aucune modification.

### Synthèse
- Écritures + audit dans transactions (`db.transaction`) avec verrouillage optimiste sur modification (bon socle).
- Risques majeurs: suppression sans vérification rowcount (audit fantôme/204 trompeur), pas de `conditionAcces` en suppression (asymétrie RLS applicative), fuite de données sensibles via lignes complètes en audit/réponse conflit.

### Constats
- **EA1 (OK)** `creerAvecAudit`/`modifierAvecAudit`/`supprimerAvecAudit` exécutent écriture + `consignerAudit(tx,...)` dans la même transaction (l.40-51, 79-116, 144-166).
- **EA2 (OK/P2)** Modification: contrôle version + `update ... where id AND version=versionAttendue` + incrément version (l.87-98), relecture en cas de course (l.100-105). `versionAttendue` non validée (NaN/float/négatif) ; conflit avec ligne disparue renvoyé comme `conflit` avec `actuel:null`.
- **EA3 (P1)** Suppression: `select` puis `delete` sans `returning`/rowcount (l.145-150), puis audit suppression + retour `ok` même si 0 ligne supprimée en concurrence => audit fantôme / faux succès.
- **EA4 (P1/P2)** `modifierAvecAudit` supporte `conditionAcces?: SQL` appliqué select/update/relecture (l.77-103) mais `supprimerAvecAudit` n'a pas `conditionAcces` et supprime par id seul (l.138-150) => asymétrie RLS applicative / risque IDOR si helper réutilisé pour suppression scopée.
- **EA5 (P2)** Seule la suppression mappe FK 23503 (`conflit_fk`) (l.149-156); create/update laissent remonter FK/unique/check en exception.
- **EA6 (P1/P2)** Audit logue lignes complètes avant/après (l.47,111-112,162) et `reponseConflitVersion` renvoie `actuel` complet (l.119-127) => risque fuite champs sensibles (hash/token/données perso) et sur-exposition API.
- **EA7 (P2)** `extraireVersion` accepte tout `number` (NaN/Infinity/float/négatif) (l.22-28). `modifierAvecAudit` prend `valeurs: Record<string, unknown>` (l.76) sans interdire champs immuables (id protégé indirectement? non).

### Recommandations
- **P1** Delete avec `returning`/rowcount; n'auditer/retourner `ok` que si ligne réellement supprimée.
- **P1** Ajouter `conditionAcces` à `supprimerAvecAudit` (select+delete).
- **P1/P2** Redaction/projection des champs sensibles en audit et dans réponses conflit.
- **P2** Valider `versionAttendue` (`Number.isInteger >= 1`), harmoniser mapping erreurs DB create/update, typer `valeurs` en patch partiel.
- **P3** Contrat explicite ligne disparue (introuvable vs conflit), tracer conflits version.


## Audit P1 (lecture seule) � surface `src/lib/registre.ts` (cible absente)
P�rim�tre: `src/lib/registre.ts` **absent**. Audit lecture seule r�alis� sur la surface r�elle: `src/lib/registre-cache.ts`, `src/lib/sav-registre.ts`, `src/lib/cles-api-registre.ts`, `src/lib/modules-client.ts`, `src/lib/vitrine-portfolio.ts` (aucune modification).

### Synth�se
- D13 globalement respect� (repli non bloquant quand registre absent/injoignable), mais d�gradation opaque.
- �carts majeurs: auth inter-conteneurs incoh�rente/absente sur plusieurs flux (clientId seul), `REGISTRE_SECRET` d�clar� dans `.env.example` mais inutilis�, r�ponses distantes non valid�es (casts JSON crus), garde SSRF/config limit�e.

### Constats
- **R1 (P1, � confirmer c�t� registre)** SAV/licence/modules appellent le registre sans secret (clientId query/body uniquement: `sav-registre.ts`, `modules-client.ts`, `registre-cache.ts`); seule la gestion cl�s API envoie `x-cle-interne` (`cles-api-registre.ts`). Risque si endpoint registre sans auth forte.
- **R2 (P2)** `REGISTRE_SECRET` pr�sent dans `.env.example` mais aucune utilisation code => d�rive contrat s�curit�.
- **R3 (P1/P2)** R�ponses distantes non valid�es (`as T` / JSON cru) => confiance donn�e distante/MITM/config compromise.
- **R4 (P2)** `REGISTRE_URL` concat�n�e directement (pas d'allowlist h�te/HTTPS impos�/normalisation), IDs path non encod�s (`/`), validation env `http(s)` seulement dans `env.ts` mais non utilis�e par ces modules.
- **R5 (P2)** Erreurs non-ok/timeout/exception masqu�es en `undefined/false/registre_injoignable` sans signalisation op�rateur (auth invalide indistinguable d'une panne).
- **R6 (P3)** Timeouts incoh�rents (3s licence, 5s autres), pas de retry, cache seulement licence (TTL 5 min m�moire process), logique dupliqu�e (pas de client registre centralis�).

### Recommandations
- **P1** Unifier auth serveur-�-serveur (secret/HMAC incluant clientId+horodatage) sur tous les flux; aligner/impl�menter ou retirer `REGISTRE_SECRET`.
- **P1/P2** Valider r�ponses registre via sch�mas zod minimaux; repli D13 + log sur invalidit�.
- **P2** Encoder IDs path, durcir URL registre (HTTPS/allowlist/normalisation), journaliser statuts erreurs.
- **P3** Centraliser client registre, harmoniser timeout/cache/observabilit�.

## Audit P1 (lecture seule) ? `src/lib/audit.ts`
P?rim?tre: fichier unique `src/lib/audit.ts` (49 lignes). Aucune modification.

### Synth?se
- Base correcte: insert audit `await`? dans transaction via appelants `ecriture-auditee.ts`; immuabilit? DB confirm?e par trigger BEFORE UPDATE/DELETE.
- Risques: snapshots avant/apr?s complets sans redaction (secrets/PII), tra?abilit? API incompl?te (`cle_api_id` non renseign?), contexte forensique minimal.

### Constats
- **AU1 (OK)** `consignerAudit` ins?re `utilisateurId/role, action, table, entiteId, avant, apres, chemin, adresseIp` (l.38-48). Aucune erreur silencieuse (pas de try/catch, insert await?).
- **AU2 (OK/P3)** Appelants directs uniquement `ecriture-auditee.ts` (creation/modification/suppression) avec `tx` pass?; atomicit? ?criture+audit. Couverture audit non globale (?critures hors helpers non audit?es).
- **AU3 (P1)** `avant/apres` stock?s bruts complets (l.44-45) sans masquage/allowlist. Risque fuite hash mdp (`utilisateurs.motDePasseHash`), `clesApi.secretHash`, tokens/PII selon table audit?e.
- **AU4 (P1)** Tra?abilit? API incompl?te: r?le `api_publique` possible mais `cle_api_id` jamais renseign? et jeton ne porte pas d'id de cl?/client journalis?.
- **AU5 (P2)** Contexte minimal: `pathname` seul (pas m?thode/correlation id), IP extraite de `x-forwarded-for/x-real-ip` sans validation forte.
- **AU6 (P3)** Pas de preuve crypto anti-alt?ration (trigger immuabilit? seulement), pas de contr?le taille snapshots; `entiteId/table/role` peu contraints c?t? TS.

### Recommandations
- **P1** Redacter champs sensibles (`*hash*/*secret*/*token*/*password*`) avant insert; politique r?tention/minimisation PII.
- **P1** Renseigner `cleApiId`/identifiant client cl? API (?tendre jeton si n?cessaire).
- **P2** Ajouter m?thode + correlation id, durcir parsing/validation IP, valider UUID entiteId et noms tables.
- **P3** Cha?nage hash/scellement, contr?le taille payload, tests unitaires `audit.ts`.

## Audit P1 (lecture seule) — src/lib/api-publique-v1.ts\nPérimètre: fichier unique src/lib/api-publique-v1.ts (218 lignes). Aucune modification.

### Synthèse
- Pas de P1 bloquant identifié dans ce fichier. Base saine: deny-by-default, allowlists fermées, validation stricte limite/tri/champs, curseur JSON base64url défensif, erreurs pplication/problem+json.
- Points à durcir: forme payload jeton non validée structurellement (risque 500 si scopes malformés), curseur non borné/non signé, observabilité limitée.

### Constats
- **AV1 (OK)** erifierDroitApiV1 (l.69-82): jeton vérifié puis scope exact 	able:droit; 401 générique si absent/invalide/expiré/mauvais client, 403 si scope insuffisant.
- **AV2 (OK)** Binding tenant délégué à obtenirJetonApiPublique (signature Ed25519 + expiration + clientId === CLIENT_ID). Fail-closed si CLIENT_ID absent.
- **AV3 (P2)** Confiance implicite sur forme payload: jeton.scopes utilisé sans validation structurelle runtime; payload signé malformé pourrait provoquer 500 au lieu de 401.
- **AV4 (OK/P3)** Parsing/validation robuste: limite entière 1..100, tri allowlist, champs allowlist + ajout forcé id + dédup, curseur décodé en try/catch avec vérification {v,i} strings. Pas d'injection SQL côté helper.
- **AV5 (P3)** Curseur non borné en taille et non signé/HMAC (forgeable pour positionnement arbitraire; impact limité si valeurs liées en DB).
- **AV6 (P3)** Pas de contexte auth retourné (clientId/scopes) pour audit/log; erreurs config (clé publique/CLIENT_ID) silencieuses côté client.

### Recommandations
- **P2** Valider structure runtime du jeton (scopes array de strings, clientId/expiresAt types) avant usage.
- **P3** Borner taille curseur, envisager HMAC curseur, exposer contexte auth pour audit, améliorer observabilité config.

## Audit P1 (lecture seule) — `src/db/index.ts`
Périmètre: fichier unique `src/db/index.ts` (39 lignes). Aucune modification.

### Synthèse
- Lazy init conforme (pas de connexion à l'import, compatible build/test sans DB). Erreur `DATABASE_URL` absente explicite sans fuite de secret.
- Risques: singleton non protégé en hot-reload (fuite connexions), init partielle non atomique, options postgres.js (SSL/pool/timeouts) absentes.

### Constats
- **DB1 (OK)** `getDb()` initialise au premier accès seulement (l.14-23), proxy `get` délègue (l.35-39) => import sans DB.
- **DB2 (OK/P2)** `DATABASE_URL` manquant => throw explicite sans exposer la valeur (l.15-18); pas de validation de forme URL.
- **DB3 (P1)** Singleton module-scope uniquement (`instance/client`, l.10-11), pas de `globalThis` => risque fuite connexions en hot-reload/dev.
- **DB4 (P1)** Affectation `client = postgres(...)` avant `instance = drizzle(...)` (l.19-20) => init partielle non atomique possible (client orphelin si étape ultérieure échoue).
- **DB5 (P2)** `postgres(connectionString)` sans options (`max`, `idle_timeout`, `connect_timeout`, `max_lifetime`, `ssl`) (l.19) => comportement dépend des défauts/env.
- **DB6 (P2)** Proxy minimal (`get` seul) et pas de verrou sur `getDb()`/`fermerDb()` => introspection limitée et fenêtre de course théorique (double pool/recréation).
- **DB7 (OK)** `fermerDb()` remet refs à null puis `end({timeout:5})` (l.27-33), idempotent.

### Recommandations
- **P1** Cache `globalThis` en dev/HMR; rendre init atomique (publier après succès complet / try-catch cleanup).
- **P2** Expliciter options postgres.js (pool/timeout/SSL selon env); documenter/verrouiller concurrence get/fermer.
- **P3** Tests ciblés: pas d'accès env à l'import, pas de fuite DSN dans erreur.
## Audit P1 (lecture seule) ? `src/db/schema-audit.ts`
P?rim?tre: fichier unique `src/db/schema-audit.ts` (coh?rence v?rifi?e avec `src/lib/audit.ts` et `drizzle/0031_ajoute_audit_log_et_versions.sql`). Aucune modification.
### Synth?se
- Socle bon: enum action, index entit?/horodatage, ?criture transactionnelle via helpers, trigger DB BEFORE UPDATE/DELETE sur audit_log.
- ?carts: `cleApiId` pr?vu mais jamais renseign?, snapshots JSONB complets sans minimisation/redaction, r?tention/purge absente en tension avec immuabilit?, durcissement privil?ges/TRUNCATE incomplet.
### Constats
- **SA1 (OK)** Sch?ma coh?rent avec migration 0031 (champs/types/nullabilit?/index `entite`, `horodatage`).
- **SA2 (OK/P2)** Immuabilit? par trigger row-level (`BEFORE UPDATE OR DELETE`) mais ne couvre pas TRUNCATE/DDL/admin; pas de REVOKE privil?ges visible.
- **SA3 (P1)** `cle_api_id` existe (schema/migration) mais `consignerAudit` ne le remplit jamais => tra?abilit? acteur API incompl?te.
- **SA4 (P1)** `avant/apres` JSONB snapshots complets sans redaction/minimisation (PII/secrets possibles), `unknown` c?t? API.
- **SA5 (P1/P2)** Aucune r?tention/purge/partitionnement; FK `utilisateur_id` NO ACTION peut bloquer anonymisation; `timestamp` sans timezone.
- **SA6 (P3)** `table_metier` texte libre, pas d'index acteur/action, contexte minimal (pathname seul).
### Recommandations
- **P1** Renseigner `cleApiId`; minimiser/redacter snapshots; d?finir r?tention compatible immuabilit? (partitionnement/purge encadr?e).
- **P2** Durcir privil?ges/TRUNCATE, passer en `timestamptz`, clarifier FK utilisateur.
- **P3** Contraindre `table_metier`, index cibl?s, enrichir contexte (m?thode/correlation id).

## Faits / preuves
- Aucune modification code métier.
- Éditions limitées aux fichiers coordination: heartbeat, registry, rapport, log.
- Audits réalisés en lecture seule (`@architect` puis fallback `@general` après rate-limit architect).

## QA
- `npm.cmd run lint` : PASS
- `npm.cmd test` : PASS (61 fichiers, 348 tests)
- `npx.cmd tsc --noEmit` : PASS
- `npm.cmd run build` : PASS (retry après lock `.next` stale; aucun changement code)

## Risques
- ACK COORD1 absent: continuer tâche sûre uniquement.
- P1.1 confirmé sur auth.ts/autorisation.ts mais aucun correctif appliqué (pas de GO code).
- Fichiers coordination partagés modifiés localement (registry/log) non commités pour éviter mélange avec autres coords.

## Prochaine action sûre
1. 12 audits P1 lecture seule consign�s (autorisation.ts, auth.ts, jeton-api-publique.ts, validation.ts, api.ts, erreurs-postgres.ts, ecriture-auditee.ts, surface registre, audit.ts, api-publique-v1.ts, db/index.ts, db/schema-audit.ts) - aucun correctif appliqu�.
2. Ecart protocole phase 1: docs `phase1-*` absents; branche demandee `phase-2-conception-28` vs reelle `phase-2-conception-design` (signale, aucune action git).
3. Prochain audit P1 lecture seule sA?r (seulement si non lockAc) : `src/lib/api-publique-scopes.ts` ou `src/lib/rbac-middleware.ts` (pAcrimA"tre 1 fichier, sAcquentiel, hors zones interdites).
4. Mettre A? jour heartbeat (dernier update) aprA"s consignation.
5. Attendre instruction/GO COORD1 avant tout correctif code (notamment P1.1 secret manquant).
## Questions pour COORD1
- GO requis pour traiter P1.1 (gestion secret manquant => 401 propre) ? Périmètre probable: `src/lib/auth.ts` et/ou `src/lib/jeton-api-publique.ts` (1 fichier par action).
- Faut-il créer tâches `A_FAIRE` formelles pour P1.1/P2.x ?
