# Rapport Coordinateur Enfant â↔ coord-20261229-233800-h5v2

- ID: coord-20261229-233800-h5v2
- Heure: 2026-12-29 23:38:30
- Statut: actif
- Mission: audits P1 lecture seule autorisation.ts + auth.ts + jeton-api-publique.ts + validation.ts + api.ts + erreurs-postgres.ts + ecriture-auditee.ts + surface registre + audit.ts + api-publique-v1.ts + db/index.ts + db/schema-audit.ts + env.ts (fallback, aucune tâche A_FAIRE) ; ACK COORD1 absent
- Interdictions confirmÃ©es: pas de question utilisateur ; aucun canal utilisateur ; pas d'utilisation de l'outil `question` ; interlocuteur unique COORD1 ; jamais `main` ; jamais force push ; pas de code mÃ©tier sans GO COORD1 ; QA avant commit code.

## ACK bootstrap
- Heartbeat crÃ©Ã©: `docs/heartbeat-coord-20261229-233800-h5v2.md`
- Registry mis Ã  jour: `docs/coord-registry.md`
- Rapport crÃ©Ã©/mis Ã  jour: `docs/coord-coord-20261229-233800-h5v2-report.md`
- Log CONNECT ajoutÃ©: `docs/coord-log.md` (2026-12-29 23:38:40)
- ACK COORD1: absent au moment du bootstrap, au check log, et au heartbeat de suite. Pas de blocage, poursuite tÃ¢che sÃ»re.

## Contexte / contrÃ´le mÃ©moire
- `FreePhysicalMemory=2275824` KB (~2.22 Go) => mode SÃQUENTIEL (pas de nouveau thread parallÃ¨le).
- Commande de contrÃ´le: `wmic OS get FreePhysicalMemory /Value`

## TÃ¢ches
- Lecture `docs/coord-tasks.md`: aucune tÃ¢che `A_FAIRE` non verrouillÃ©e.
- T-004 BLOQUÃ (coord3, zone RGPD/GED) ; T-005 BLOQUÃ (lot30, webhooks/prospection/support/vitrine) ; T-007/T-010 EN_COURS.
- Action appliquÃ©e (fallback bootstrap): audits P1 lecture seule sur pÃ©rimÃ¨tres non lockÃ©s, hors zones interdites (contacts, documents, prospection, support, webhooks, vitrine).

## Audit P1 (lecture seule) â↔ `src/lib/autorisation.ts`
PÃ©rimÃ¨tre: fichier unique `src/lib/autorisation.ts` (329 lignes). Aucune modification.

### SynthÃ¨se
- CÅur deny-by-default confirmÃ©. Aucun bypass direct dans le fichier.
- Risques principaux: secrets manquants -> 500 au lieu de 401, typage faible, couverture MATRICE incomplÃ¨te.

### Constats
- **C1 (OK)** Deny-by-default: `estAutorise` (l.255-257) `?? false`; `verifierDroit` (l.264-280) => 401/403/null.
- **C2 (OK)** 6 rÃ´les cohÃ©rents; `artiste` sans lecture table-wide; `pilotage` lecture seule; `editeur` limitÃ© erreurs/demandes.
- **C3 (OK)** Tables sensibles protÃ©gÃ©es: `clesApi`, `webhooksAbonnements`, `utilisateurs` admin seul; `paiements`/`mouvements` admin+gestionnaire Ã©criture, pilotage lecture.
- **C4 (P2)** Tables absentes MATRICE: `abonnements` (registre), `devises`, `tauxChange`, `traductionsInterface`, `abonnementsPush`, `chatterMessages`, `chatterPiecesJointes`, `pagesPubliquesTraductions`, `vitrineInformationsTraductions`, tables de jointure.
- **C5.1 (P2)** Cast `session.role as Role` non gardÃ© (l.275).
- **C5.2 (P2)** ClÃ©s table non typÃ©es (`Record<string,...>`).
- **C6.1 (P1)** Secret manquant => 500 possible (`obtenirSession` -> `verifierJetonSession` -> `secret()` lÃ¨ve si `SESSION_SECRET` absent; idem API publique / `clePublique()`).
- **C7 (info)** `abonnements` absent de MATRICE.

## Audit P1 (lecture seule) â↔ `src/lib/auth.ts`
PÃ©rimÃ¨tre: fichier unique `src/lib/auth.ts` (69 lignes). Aucune modification. Revue statique.

### SynthÃ¨se
- CÅur crypto globalement sain (HMAC SHA-256, timingSafeEqual, scrypt sel alÃ©atoire). Ãcarts: P1 secret manquant (500), payload sans validation runtime, pas de rÃ©vocation/rotation.

### Constats
- **A1 (P1, confirme P1.1)** `secret()` (l.5-11) lÃ¨ve `Error("SESSION_SECRET n'est pas dÃ©fini")` si absent/vide; appelÃ© par `creerJetonSession` (l.42) et `verifierJetonSession` (l.50) => exception non maÃ®trisÃ©e => 500 possible cÃ´tÃ© appelants.
- **A2 (OK)** Signature HMAC SHA-256 base64url, format `data.signature`, vÃ©rification longueur puis `timingSafeEqual` (l.50-58).
- **A3 (P2)** Parsing JSON sans validation schÃ©ma (l.62-64). Champs `id/email/role/nom` non validÃ©s runtime; `role` string libre (pas d'allowlist). Si `expiresAt` absent/`undefined`, comparaison `undefined < Date.now()` = false => jeton signÃ© malformÃ© pourrait Ãªtre acceptÃ© comme non expirÃ©.
- **A4 (OK/P3)** Expiration vÃ©rifiÃ©e (`expiresAt < Date.now()`, l.66), durÃ©e 12h (l.3). Cas Ã©galitÃ© nÃ©gligeable.
- **A5 (P2/P3)** `verifierMotDePasse` (l.19-27): scryptSync N=16384 r=8 p=1 (dÃ©fauts Node, non Ã©pinglÃ©s), sel 16 bytes, dklen 64, timingSafeEqual avec garde longueur. Format invalide peut lever exception (sel/hash manquant, hex invalide) => `false` non garanti sur entrÃ©e invalide.
- **A6 (P2)** Pas de rÃ©vocation/`jti`/Ã©tat serveur: jeton stateless valable jusqu'Ã  expiration (dÃ©connexion/compromission/changement rÃ´le non effectifs avant 12h).
- **A7 (P3)** Secret faible non vÃ©rifiÃ© (longueur/entropie), pas de rotation/kid/double-secret.
- **A8 (P3)** Payload non bornÃ© (risque attÃ©nuÃ© car signature vÃ©rifiÃ©e avant parse JSON).

### Recommandations
- **P1.1** DÃ©grader proprement en 401 quand `SESSION_SECRET` absent (capter dans `obtenirSession`/appelants ou rendre `secret()` gÃ©rÃ©) + idem `API_PUBLIQUE_CLE_PUBLIQUE`.
- **P2.1** Valider payload session au runtime (schÃ©ma zod: userId/id, email, role allowlist, nom, expiresAt number) et refuser si invalide.
- **P2.2** Garde de type rÃ´le (`estRole`) avant usage RBAC.
- **P2.3** Durcir `verifierMotDePasse` pour retourner `false` sur format invalide (try/catch local).
- **P2.4** ComplÃ©ter MATRICE pour tables manquantes aprÃ¨s audit routes.
- **P2.5** Ãtudier rÃ©vocation/jti ou version de session (GO requis).
- **P3.1** Ãpingler paramÃ¨tres scrypt explicitement.
- **P3.2** Exiger secret fort + rotation planifiÃ©e.
- **P3.3** Borne taille jeton/payload.

## Audit P1 (lecture seule) â↔ `src/lib/jeton-api-publique.ts`
PÃ©rimÃ¨tre: fichier unique `src/lib/jeton-api-publique.ts` (86 lignes). Aucune modification.

### SynthÃ¨se
- Point fort: verify-then-parse (signature vÃ©rifiÃ©e avant JSON.parse). Ed25519 utilisÃ© correctement.
- Faiblesses: clÃ© publique absente/invalide masquÃ©e en `null` (401 implicite, pas 500), payload sans validation runtime, expiration fail-open sur type invalide, pas de rÃ©vocation/jti/claims contexte.

### Constats
- **J1 (P1 obs/fiabilitÃ©)** `clePublique()` (l.34-40) lÃ¨ve si `API_PUBLIQUE_CLE_PUBLIQUE` absente/invalide, mais l'exception est capturÃ©e par `try/catch` de `verifierJetonApiPublique()` (l.64-73) => retour `null` (401 implicite) au lieu d'erreur serveur explicite. Misconfig masquÃ©e. AsymÃ©trie avec `signerJetonApiPublique()` (throw propagÃ©).
- **J2 (P2)** ClÃ© recrÃ©Ã©e Ã  chaque appel (pas de cache). Pas de contrainte `asymmetricKeyType === "ed25519"`. `split(".")` tolÃ¨re segments supplÃ©mentaires.
- **J3 (OK/P1)** Verify-then-parse confirmÃ© (verify l.65-74 puis JSON.parse l.76-82). Mais validation runtime payload quasi absente: cast TS seulement.
- **J4 (P1)** `expiresAt` seul contrÃ´le `payload.expiresAt < Date.now()` (l.83). Si `undefined/NaN/non numÃ©rique`, comparaison false => jeton signÃ© acceptÃ© (fail-open). `clientId`/`scopes` non validÃ©s (type/forme/allowlist). Pas de `iss/aud/sub/nbf/iat/role/jti`.
- **J5 (P2/P1 selon exigence)** Pas de `jti`, pas de rÃ©vocation, pas de `kid`/rotation multi-clÃ©s. Jeton volÃ© valide jusqu'Ã  expiration.
- **J6 (P2)** `dureeMs` non bornÃ©e Ã  l'Ã©mission (l.45,50): `NaN/Infinity/trÃ¨s grand` possibles => jetons incohÃ©rents ou quasi permanents.
- **J7 (P2)** Erreurs indistinguables (`null` pour format/signature/clÃ©/config/JSON/expiration). Pas de journalisation.
- **J8 (P3)** Pas de borne taille jeton; horloge non injectable (`Date.now()` l.50,83).

### Recommandations
- **P1** Distinguer misconfig clÃ© publique (erreur serveur/log) du jeton invalide (401); ou fail-fast au dÃ©marrage.
- **P1** Validation runtime stricte du payload (clientId string non vide, scopes array de strings, expiresAt number fini) + fail-closed.
- **P1** Corriger fail-open expiration (`typeof expiresAt === 'number' && Number.isFinite(...) && expiresAt > Date.now()`).
- **P1/P2** Borner `dureeMs` (min/max).
- **P2** Ajouter/valider claims contexte (`iss`,`aud`,`iat`,`nbf`,`jti`,`kid`) + rÃ©vocation/rotation.
- **P2** Cache clÃ© publique + vÃ©rifier type Ed25519.
- **P2** Journaliser raisons internes (sans secret).
- **P3** Exiger 2 segments exacts, borner taille jeton, horloge injectable.


## Audit P1 (lecture seule) â↔ `src/lib/validation.ts`
PÃ©rimÃ¨tre: fichier unique `src/lib/validation.ts` (704 lignes). Aucune modification.

### SynthÃ¨se
- Points positifs: pas de `passthrough`/`catchall`/`z.any` (2 `z.unknown()` seulement), pas de `z.coerce.*`, UUIDs/enums majoritairement bons, `validerCorps` ne fuit pas stack/valeurs/issues brutes.
- Risques: mots de passe sans max, `entree` WASM et import lignes non bornÃ©es structurellement, montants sans `finite()`/bornes max, dates non validÃ©es calendairement, quelques champs libres sans max.

### Constats
- **V1 (P1)** Mots de passe sans borne max: `identifiantsSchema.motDePasse` (min 1), `inscriptionCommunauteSchema.motDePasse` (min 12), `utilisateurSchema.motDePasse` (min 12) => risque DoS hash CPU sur endpoints auth. Reco: `.max(128/256)`.
- **V2 (P1)** `executionModuleClientSchema.entree` = `z.unknown().optional()` (l.533) sans limite taille/profondeur => DoS payload vers exÃ©cution module.
- **V3 (P1)** `importSoldeOuvertureRequestSchema.lignes` = `z.array(z.record(z.string(), z.unknown())).max(5000)` (l.689) borne le nombre mais pas taille/profondeur/nb clÃ©s par objet; validation forte dÃ©lÃ©guÃ©e aux routes alors que schÃ©mas ligne existent.
- **V4 (P1/P2)** Montants sans `.finite()`/borne max (et parfois min): `paiementSchema.montantSaisi/montantCalcule` (nullable, sans bornes), `mouvementSchema.montant`, `echeanceSchema.montant`, `financementSchema.montantDemande/montantObtenu`, `budgetSchema.montantPrevu`, `importSoldeTresorerieSchema.montant`, `donSchema.montant`/`cotisationSchema.montant`/`billetSchema.prix`/`tauxChangeSchema.taux` (positive/nonnegative mais pas finite/max).
- **V5 (P2)** `dateSchema` (l.7-9) regex format seulement => accepte dates calendaires invalides (`2026-02-31`). Champs date texte libres non alignÃ©s: `pagePubliqueSchema.date`, `documentMetaSchema.dateDocument`, `documentMajSchema.dateDocument`.
- **V6 (P2)** `webhookAbonnementSchema.url` (l.28) `.url()` sans max ni restriction protocole https.
- **V7 (P2)** Champs sans max: `pagePubliqueSchema.contenu` (min 1), `connecteurProspectionSchema.secret`, `cleApiJetonSchema.secret`, `pagePubliqueSchema.photoUrls[]` (items/URLs non bornÃ©s).
- **V8 (P2)** `cleApiCreationSchema.scopes` non bornÃ© en nb/longueur/format cÃ´tÃ© schÃ©ma (dÃ©fense en profondeur insuffisante).
- **V9 (P2)** `reponseQuestionnaireSchema.reponses` non bornÃ© (nb clÃ©s, taille strings, taille arrays).
- **V10 (P3)** `validerCorps` (l.692-704) ignore `path` des issues (DX), mapping interne `{succes,erreur}` Ã  aligner avec contrat route `{error}`.
- **V11 (P3)** IncohÃ©rences: `parametresEntiteSchema.siret/tvaIntracommunautaire` moins stricts que `contactSchema`; `mouvement/budget.sens` et `financement.statut` libres; devises non `[A-Z]{3}`; pas de politique `.strict()` explicite.

### Recommandations
- **P1** Max sur mots de passe; borner/structurer entrÃ©e WASM; valider import par type avec schÃ©mas ligne; ajouter `.finite()`+bornes max sur montants.
- **P2** Date calendaire valide + uniformiser champs date; URL webhook https+max; max sur contenu/secret/photoUrls/scopes/rÃ©ponses questionnaire.
- **P3** Exposer paths validation; harmoniser siret/TVA/devise/sens/statut; expliciter politique strict/strip.

## Audit P1 (lecture seule) â↔ `src/lib/api.ts`
PÃ©rimÃ¨tre: fichier unique `src/lib/api.ts` (41 lignes). Aucune modification.

### SynthÃ¨se
- Helper mince conforme au nominal (verifierDroit suppression d'abord, mapping 404/409/204, pas de fuite SQL). Pas d'injection SQL identifiÃ©e (Drizzle paramÃ©trÃ©).
- Ãcarts: erreurs DB inattendues non normalisÃ©es en `{error}` (500 framework), `id` non validÃ© (UUID invalide => 500), robustesse concurrence suppression hÃ©ritÃ©e de `supprimerAvecAudit`.

### Constats
- **AP1 (OK)** `verifierDroit(request, droitTable, "suppression")` avant action (l.23-24). Refus retournÃ© tel quel.
- **AP2 (OK)** Mapping statut: `introuvable`->404 `{error:"Introuvable"}` (l.29-30), `conflit_fk`->409 message gÃ©nÃ©rique sans dÃ©tail SQL (l.31-37), `ok`->204 sans corps (l.38-39). Conforme AGENTS.
- **AP3 (P2)** Pas de garde d'exhaustivitÃ© runtime sur le switch (l.28-40).
- **AP4 (OK/P2)** `table` typÃ©e Drizzle (`PgTable & { id: AnyPgColumn }`), pas d'interpolation SQL. `droitTable` constante cÃ´tÃ© appelants; table inconnue => 403 via deny-by-default.
- **AP5 (P1)** `id` non validÃ© (UUID attendu). UUID invalide / erreur DB inattendue remonte non capturÃ©e (`supprimerAvecAudit` throw hors FK) => 500 non normalisÃ© `{error}` (contrat API rompu).
- **AP6 (P2)** Robustesse hÃ©ritÃ©e `supprimerAvecAudit`: select-then-delete sans verrou/rowcount; suppression concurrente peut produire audit fantÃ´me + 204 trompeur. Pas de `conditionAcces` comme `modifierAvecAudit`.
- **AP7 (P3)** `estViolationUniciteEmail` teste `23505` gÃ©nÃ©rique (nom trompeur); pas de test unitaire dÃ©diÃ© `api.ts`.

### Recommandations
- **P1** Normaliser erreurs inattendues en `{error: "Erreur interne"}` contrÃ´lÃ© + mapper UUID invalide (400/404) ou intercepter `22P02`.
- **P2** Suppression atomique via `delete(...).returning()`/rowcount; garde exhaustivitÃ© switch; envisager `conditionAcces` si suppression scopÃ©e.
- **P3** Renommer/alias helper unicitÃ©; ajouter tests unitaires `supprimerParId` (mocks verifierDroit/supprimerAvecAudit).

## Audit P1 (lecture seule) â↔ `src/lib/erreurs-postgres.ts`
PÃ©rimÃ¨tre: fichier unique `src/lib/erreurs-postgres.ts` (19 lignes). Aucune modification.

### SynthÃ¨se
- Utilitaire clair, sans fuite d'info. DÃ©tection nominale OK sur objet plat (`code` 23503/23505).
- Limites: ne suit pas `cause`/erreur enveloppÃ©e (faux nÃ©gatifs possibles avec wrappers Drizzle/postgres.js => 500 au lieu de 409), nom `estViolationUniciteEmail` trompeur (toute contrainte unique 23505).

### Constats
- **EP1 (OK)** `estErreurPostgres` (l.5-11) garde type + prÃ©sence `code` + comparaison stricte; pas d'accÃ¨s message/detail/stack.
- **EP2 (P1/P2)** Faux nÃ©gatifs si erreur enveloppÃ©e (`erreur.cause.code`) car seul le root est inspectÃ©. Impact: `supprimerAvecAudit`/routes peuvent renvoyer 500 au lieu de 409 FK/unicitÃ©.
- **EP3 (P2)** Faux positifs possibles: tout objet arbitraire avec `code` 23503/23505; 23505 de contrainte non-email classÃ©e comme "unicitÃ© email" par nom/API.
- **EP4 (P3)** `estViolationUniciteEmail` (l.17-19) = toute unicitÃ© 23505, nom rÃ©ducteur. Tests existants ne couvrent pas wrappers/cause.

### Recommandations
- **P1/P2** Descendre dans `cause` (profondeur bornÃ©e) pour dÃ©tecter PostgresError enveloppÃ©e; ajouter tests wrappers.
- **P2** Renommer en `estViolationUnicite` ou spÃ©cialiser par contrainte.
- **P3** Durcir marqueur Postgres et complÃ©ter tests.

## Audit P1 (lecture seule) â↔ `src/lib/ecriture-auditee.ts`
PÃ©rimÃ¨tre: fichier unique `src/lib/ecriture-auditee.ts` (167 lignes). Aucune modification.

### SynthÃ¨se
- Ãcritures + audit dans transactions (`db.transaction`) avec verrouillage optimiste sur modification (bon socle).
- Risques majeurs: suppression sans vÃ©rification rowcount (audit fantÃ´me/204 trompeur), pas de `conditionAcces` en suppression (asymÃ©trie RLS applicative), fuite de donnÃ©es sensibles via lignes complÃ¨tes en audit/rÃ©ponse conflit.

### Constats
- **EA1 (OK)** `creerAvecAudit`/`modifierAvecAudit`/`supprimerAvecAudit` exÃ©cutent Ã©criture + `consignerAudit(tx,...)` dans la mÃªme transaction (l.40-51, 79-116, 144-166).
- **EA2 (OK/P2)** Modification: contrÃ´le version + `update ... where id AND version=versionAttendue` + incrÃ©ment version (l.87-98), relecture en cas de course (l.100-105). `versionAttendue` non validÃ©e (NaN/float/nÃ©gatif) ; conflit avec ligne disparue renvoyÃ© comme `conflit` avec `actuel:null`.
- **EA3 (P1)** Suppression: `select` puis `delete` sans `returning`/rowcount (l.145-150), puis audit suppression + retour `ok` mÃªme si 0 ligne supprimÃ©e en concurrence => audit fantÃ´me / faux succÃ¨s.
- **EA4 (P1/P2)** `modifierAvecAudit` supporte `conditionAcces?: SQL` appliquÃ© select/update/relecture (l.77-103) mais `supprimerAvecAudit` n'a pas `conditionAcces` et supprime par id seul (l.138-150) => asymÃ©trie RLS applicative / risque IDOR si helper rÃ©utilisÃ© pour suppression scopÃ©e.
- **EA5 (P2)** Seule la suppression mappe FK 23503 (`conflit_fk`) (l.149-156); create/update laissent remonter FK/unique/check en exception.
- **EA6 (P1/P2)** Audit logue lignes complÃ¨tes avant/aprÃ¨s (l.47,111-112,162) et `reponseConflitVersion` renvoie `actuel` complet (l.119-127) => risque fuite champs sensibles (hash/token/donnÃ©es perso) et sur-exposition API.
- **EA7 (P2)** `extraireVersion` accepte tout `number` (NaN/Infinity/float/nÃ©gatif) (l.22-28). `modifierAvecAudit` prend `valeurs: Record<string, unknown>` (l.76) sans interdire champs immuables (id protÃ©gÃ© indirectement? non).

### Recommandations
- **P1** Delete avec `returning`/rowcount; n'auditer/retourner `ok` que si ligne rÃ©ellement supprimÃ©e.
- **P1** Ajouter `conditionAcces` Ã  `supprimerAvecAudit` (select+delete).
- **P1/P2** Redaction/projection des champs sensibles en audit et dans rÃ©ponses conflit.
- **P2** Valider `versionAttendue` (`Number.isInteger >= 1`), harmoniser mapping erreurs DB create/update, typer `valeurs` en patch partiel.
- **P3** Contrat explicite ligne disparue (introuvable vs conflit), tracer conflits version.


## Audit P1 (lecture seule)  surface `src/lib/registre.ts` (cible absente)
Périmètre: `src/lib/registre.ts` **absent**. Audit lecture seule réalisé sur la surface réelle: `src/lib/registre-cache.ts`, `src/lib/sav-registre.ts`, `src/lib/cles-api-registre.ts`, `src/lib/modules-client.ts`, `src/lib/vitrine-portfolio.ts` (aucune modification).

### Synthèse
- D13 globalement respecté (repli non bloquant quand registre absent/injoignable), mais dégradation opaque.
- Écarts majeurs: auth inter-conteneurs incohérente/absente sur plusieurs flux (clientId seul), `REGISTRE_SECRET` déclaré dans `.env.example` mais inutilisé, réponses distantes non validées (casts JSON crus), garde SSRF/config limitée.

### Constats
- **R1 (P1, à confirmer côté registre)** SAV/licence/modules appellent le registre sans secret (clientId query/body uniquement: `sav-registre.ts`, `modules-client.ts`, `registre-cache.ts`); seule la gestion clés API envoie `x-cle-interne` (`cles-api-registre.ts`). Risque si endpoint registre sans auth forte.
- **R2 (P2)** `REGISTRE_SECRET` présent dans `.env.example` mais aucune utilisation code => dérive contrat sécurité.
- **R3 (P1/P2)** Réponses distantes non validées (`as T` / JSON cru) => confiance donnée distante/MITM/config compromise.
- **R4 (P2)** `REGISTRE_URL` concaténée directement (pas d'allowlist hôte/HTTPS imposé/normalisation), IDs path non encodés (`/`), validation env `http(s)` seulement dans `env.ts` mais non utilisée par ces modules.
- **R5 (P2)** Erreurs non-ok/timeout/exception masquées en `undefined/false/registre_injoignable` sans signalisation opérateur (auth invalide indistinguable d'une panne).
- **R6 (P3)** Timeouts incohérents (3s licence, 5s autres), pas de retry, cache seulement licence (TTL 5 min mémoire process), logique dupliquée (pas de client registre centralisé).

### Recommandations
- **P1** Unifier auth serveur-à-serveur (secret/HMAC incluant clientId+horodatage) sur tous les flux; aligner/implémenter ou retirer `REGISTRE_SECRET`.
- **P1/P2** Valider réponses registre via schémas zod minimaux; repli D13 + log sur invalidité.
- **P2** Encoder IDs path, durcir URL registre (HTTPS/allowlist/normalisation), journaliser statuts erreurs.
- **P3** Centraliser client registre, harmoniser timeout/cache/observabilité.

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

## Audit P1 (lecture seule) â↔ src/lib/api-publique-v1.ts\nPÃ©rimÃ¨tre: fichier unique src/lib/api-publique-v1.ts (218 lignes). Aucune modification.

### SynthÃ¨se
- Pas de P1 bloquant identifiÃ© dans ce fichier. Base saine: deny-by-default, allowlists fermÃ©es, validation stricte limite/tri/champs, curseur JSON base64url dÃ©fensif, erreurs pplication/problem+json.
- Points Ã  durcir: forme payload jeton non validÃ©e structurellement (risque 500 si scopes malformÃ©s), curseur non bornÃ©/non signÃ©, observabilitÃ© limitÃ©e.

### Constats
- **AV1 (OK)** erifierDroitApiV1 (l.69-82): jeton vÃ©rifiÃ© puis scope exact 	able:droit; 401 gÃ©nÃ©rique si absent/invalide/expirÃ©/mauvais client, 403 si scope insuffisant.
- **AV2 (OK)** Binding tenant dÃ©lÃ©guÃ© Ã  obtenirJetonApiPublique (signature Ed25519 + expiration + clientId === CLIENT_ID). Fail-closed si CLIENT_ID absent.
- **AV3 (P2)** Confiance implicite sur forme payload: jeton.scopes utilisÃ© sans validation structurelle runtime; payload signÃ© malformÃ© pourrait provoquer 500 au lieu de 401.
- **AV4 (OK/P3)** Parsing/validation robuste: limite entiÃ¨re 1..100, tri allowlist, champs allowlist + ajout forcÃ© id + dÃ©dup, curseur dÃ©codÃ© en try/catch avec vÃ©rification {v,i} strings. Pas d'injection SQL cÃ´tÃ© helper.
- **AV5 (P3)** Curseur non bornÃ© en taille et non signÃ©/HMAC (forgeable pour positionnement arbitraire; impact limitÃ© si valeurs liÃ©es en DB).
- **AV6 (P3)** Pas de contexte auth retournÃ© (clientId/scopes) pour audit/log; erreurs config (clÃ© publique/CLIENT_ID) silencieuses cÃ´tÃ© client.

### Recommandations
- **P2** Valider structure runtime du jeton (scopes array de strings, clientId/expiresAt types) avant usage.
- **P3** Borner taille curseur, envisager HMAC curseur, exposer contexte auth pour audit, amÃ©liorer observabilitÃ© config.

## Audit P1 (lecture seule) â↔ `src/db/index.ts`
PÃ©rimÃ¨tre: fichier unique `src/db/index.ts` (39 lignes). Aucune modification.

### SynthÃ¨se
- Lazy init conforme (pas de connexion Ã  l'import, compatible build/test sans DB). Erreur `DATABASE_URL` absente explicite sans fuite de secret.
- Risques: singleton non protÃ©gÃ© en hot-reload (fuite connexions), init partielle non atomique, options postgres.js (SSL/pool/timeouts) absentes.

### Constats
- **DB1 (OK)** `getDb()` initialise au premier accÃ¨s seulement (l.14-23), proxy `get` dÃ©lÃ¨gue (l.35-39) => import sans DB.
- **DB2 (OK/P2)** `DATABASE_URL` manquant => throw explicite sans exposer la valeur (l.15-18); pas de validation de forme URL.
- **DB3 (P1)** Singleton module-scope uniquement (`instance/client`, l.10-11), pas de `globalThis` => risque fuite connexions en hot-reload/dev.
- **DB4 (P1)** Affectation `client = postgres(...)` avant `instance = drizzle(...)` (l.19-20) => init partielle non atomique possible (client orphelin si Ã©tape ultÃ©rieure Ã©choue).
- **DB5 (P2)** `postgres(connectionString)` sans options (`max`, `idle_timeout`, `connect_timeout`, `max_lifetime`, `ssl`) (l.19) => comportement dÃ©pend des dÃ©fauts/env.
- **DB6 (P2)** Proxy minimal (`get` seul) et pas de verrou sur `getDb()`/`fermerDb()` => introspection limitÃ©e et fenÃªtre de course thÃ©orique (double pool/recrÃ©ation).
- **DB7 (OK)** `fermerDb()` remet refs Ã  null puis `end({timeout:5})` (l.27-33), idempotent.

### Recommandations
- **P1** Cache `globalThis` en dev/HMR; rendre init atomique (publier aprÃ¨s succÃ¨s complet / try-catch cleanup).
- **P2** Expliciter options postgres.js (pool/timeout/SSL selon env); documenter/verrouiller concurrence get/fermer.
- **P3** Tests ciblÃ©s: pas d'accÃ¨s env Ã  l'import, pas de fuite DSN dans erreur.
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
## Audit P1 (lecture seule) — `src/lib/env.ts`
Périmètre: fichier unique `src/lib/env.ts` (158 lignes). Aucune modification.

### Synthèse
- Base saine: validation zod paresseuse, pas de log de valeurs secrètes, fail-fast sur valeur mal formée (quand `lireEnv()` appelé). 
- Écarts: boot non bloquant si `DATABASE_URL`/`SESSION_SECRET` absents (warning seulement), validations de forme permissives, dérive schéma vs `.env.example`/usages `process.env` directs.

### Constats
- **EN1 (P1)** `verifierEnvAuDemarrage()` (l.143-158) skip en test, sinon avertit seulement si `DATABASE_URL`/`SESSION_SECRET` manquants (pas de throw) => process peut démarrer non fonctionnel.
- **EN2 (P1)** `SESSION_SECRET` validé comme texte quelconque (pas de min longueur/entropie) alors qu'utilisé comme clé HMAC.
- **EN3 (P2)** Variables `.env.example` absentes du schéma (`REGISTRE_SECRET`, `MINIO_ROOT_USER/PASSWORD`, variables légales/SIREN/EDITEUR/HEBERGEUR) => non validées.
- **EN4 (P2)** Validations permissives: URLs par préfixe regex, ports/entiers `^\d+# Rapport Coordinateur Enfant â↔ coord-20261229-233800-h5v2

- ID: coord-20261229-233800-h5v2
- Heure: 2026-12-29 23:38:30
- Statut: actif
- Mission: audits P1 lecture seule autorisation.ts + auth.ts + jeton-api-publique.ts + validation.ts + api.ts + erreurs-postgres.ts + ecriture-auditee.ts + surface registre + audit.ts + api-publique-v1.ts + db/index.ts + db/schema-audit.ts + env.ts (fallback, aucune tâche A_FAIRE) ; ACK COORD1 absent
- Interdictions confirmÃ©es: pas de question utilisateur ; aucun canal utilisateur ; pas d'utilisation de l'outil `question` ; interlocuteur unique COORD1 ; jamais `main` ; jamais force push ; pas de code mÃ©tier sans GO COORD1 ; QA avant commit code.

## ACK bootstrap
- Heartbeat crÃ©Ã©: `docs/heartbeat-coord-20261229-233800-h5v2.md`
- Registry mis Ã  jour: `docs/coord-registry.md`
- Rapport crÃ©Ã©/mis Ã  jour: `docs/coord-coord-20261229-233800-h5v2-report.md`
- Log CONNECT ajoutÃ©: `docs/coord-log.md` (2026-12-29 23:38:40)
- ACK COORD1: absent au moment du bootstrap, au check log, et au heartbeat de suite. Pas de blocage, poursuite tÃ¢che sÃ»re.

## Contexte / contrÃ´le mÃ©moire
- `FreePhysicalMemory=2275824` KB (~2.22 Go) => mode SÃQUENTIEL (pas de nouveau thread parallÃ¨le).
- Commande de contrÃ´le: `wmic OS get FreePhysicalMemory /Value`

## TÃ¢ches
- Lecture `docs/coord-tasks.md`: aucune tÃ¢che `A_FAIRE` non verrouillÃ©e.
- T-004 BLOQUÃ (coord3, zone RGPD/GED) ; T-005 BLOQUÃ (lot30, webhooks/prospection/support/vitrine) ; T-007/T-010 EN_COURS.
- Action appliquÃ©e (fallback bootstrap): audits P1 lecture seule sur pÃ©rimÃ¨tres non lockÃ©s, hors zones interdites (contacts, documents, prospection, support, webhooks, vitrine).

## Audit P1 (lecture seule) â↔ `src/lib/autorisation.ts`
PÃ©rimÃ¨tre: fichier unique `src/lib/autorisation.ts` (329 lignes). Aucune modification.

### SynthÃ¨se
- CÅur deny-by-default confirmÃ©. Aucun bypass direct dans le fichier.
- Risques principaux: secrets manquants -> 500 au lieu de 401, typage faible, couverture MATRICE incomplÃ¨te.

### Constats
- **C1 (OK)** Deny-by-default: `estAutorise` (l.255-257) `?? false`; `verifierDroit` (l.264-280) => 401/403/null.
- **C2 (OK)** 6 rÃ´les cohÃ©rents; `artiste` sans lecture table-wide; `pilotage` lecture seule; `editeur` limitÃ© erreurs/demandes.
- **C3 (OK)** Tables sensibles protÃ©gÃ©es: `clesApi`, `webhooksAbonnements`, `utilisateurs` admin seul; `paiements`/`mouvements` admin+gestionnaire Ã©criture, pilotage lecture.
- **C4 (P2)** Tables absentes MATRICE: `abonnements` (registre), `devises`, `tauxChange`, `traductionsInterface`, `abonnementsPush`, `chatterMessages`, `chatterPiecesJointes`, `pagesPubliquesTraductions`, `vitrineInformationsTraductions`, tables de jointure.
- **C5.1 (P2)** Cast `session.role as Role` non gardÃ© (l.275).
- **C5.2 (P2)** ClÃ©s table non typÃ©es (`Record<string,...>`).
- **C6.1 (P1)** Secret manquant => 500 possible (`obtenirSession` -> `verifierJetonSession` -> `secret()` lÃ¨ve si `SESSION_SECRET` absent; idem API publique / `clePublique()`).
- **C7 (info)** `abonnements` absent de MATRICE.

## Audit P1 (lecture seule) â↔ `src/lib/auth.ts`
PÃ©rimÃ¨tre: fichier unique `src/lib/auth.ts` (69 lignes). Aucune modification. Revue statique.

### SynthÃ¨se
- CÅur crypto globalement sain (HMAC SHA-256, timingSafeEqual, scrypt sel alÃ©atoire). Ãcarts: P1 secret manquant (500), payload sans validation runtime, pas de rÃ©vocation/rotation.

### Constats
- **A1 (P1, confirme P1.1)** `secret()` (l.5-11) lÃ¨ve `Error("SESSION_SECRET n'est pas dÃ©fini")` si absent/vide; appelÃ© par `creerJetonSession` (l.42) et `verifierJetonSession` (l.50) => exception non maÃ®trisÃ©e => 500 possible cÃ´tÃ© appelants.
- **A2 (OK)** Signature HMAC SHA-256 base64url, format `data.signature`, vÃ©rification longueur puis `timingSafeEqual` (l.50-58).
- **A3 (P2)** Parsing JSON sans validation schÃ©ma (l.62-64). Champs `id/email/role/nom` non validÃ©s runtime; `role` string libre (pas d'allowlist). Si `expiresAt` absent/`undefined`, comparaison `undefined < Date.now()` = false => jeton signÃ© malformÃ© pourrait Ãªtre acceptÃ© comme non expirÃ©.
- **A4 (OK/P3)** Expiration vÃ©rifiÃ©e (`expiresAt < Date.now()`, l.66), durÃ©e 12h (l.3). Cas Ã©galitÃ© nÃ©gligeable.
- **A5 (P2/P3)** `verifierMotDePasse` (l.19-27): scryptSync N=16384 r=8 p=1 (dÃ©fauts Node, non Ã©pinglÃ©s), sel 16 bytes, dklen 64, timingSafeEqual avec garde longueur. Format invalide peut lever exception (sel/hash manquant, hex invalide) => `false` non garanti sur entrÃ©e invalide.
- **A6 (P2)** Pas de rÃ©vocation/`jti`/Ã©tat serveur: jeton stateless valable jusqu'Ã  expiration (dÃ©connexion/compromission/changement rÃ´le non effectifs avant 12h).
- **A7 (P3)** Secret faible non vÃ©rifiÃ© (longueur/entropie), pas de rotation/kid/double-secret.
- **A8 (P3)** Payload non bornÃ© (risque attÃ©nuÃ© car signature vÃ©rifiÃ©e avant parse JSON).

### Recommandations
- **P1.1** DÃ©grader proprement en 401 quand `SESSION_SECRET` absent (capter dans `obtenirSession`/appelants ou rendre `secret()` gÃ©rÃ©) + idem `API_PUBLIQUE_CLE_PUBLIQUE`.
- **P2.1** Valider payload session au runtime (schÃ©ma zod: userId/id, email, role allowlist, nom, expiresAt number) et refuser si invalide.
- **P2.2** Garde de type rÃ´le (`estRole`) avant usage RBAC.
- **P2.3** Durcir `verifierMotDePasse` pour retourner `false` sur format invalide (try/catch local).
- **P2.4** ComplÃ©ter MATRICE pour tables manquantes aprÃ¨s audit routes.
- **P2.5** Ãtudier rÃ©vocation/jti ou version de session (GO requis).
- **P3.1** Ãpingler paramÃ¨tres scrypt explicitement.
- **P3.2** Exiger secret fort + rotation planifiÃ©e.
- **P3.3** Borne taille jeton/payload.

## Audit P1 (lecture seule) â↔ `src/lib/jeton-api-publique.ts`
PÃ©rimÃ¨tre: fichier unique `src/lib/jeton-api-publique.ts` (86 lignes). Aucune modification.

### SynthÃ¨se
- Point fort: verify-then-parse (signature vÃ©rifiÃ©e avant JSON.parse). Ed25519 utilisÃ© correctement.
- Faiblesses: clÃ© publique absente/invalide masquÃ©e en `null` (401 implicite, pas 500), payload sans validation runtime, expiration fail-open sur type invalide, pas de rÃ©vocation/jti/claims contexte.

### Constats
- **J1 (P1 obs/fiabilitÃ©)** `clePublique()` (l.34-40) lÃ¨ve si `API_PUBLIQUE_CLE_PUBLIQUE` absente/invalide, mais l'exception est capturÃ©e par `try/catch` de `verifierJetonApiPublique()` (l.64-73) => retour `null` (401 implicite) au lieu d'erreur serveur explicite. Misconfig masquÃ©e. AsymÃ©trie avec `signerJetonApiPublique()` (throw propagÃ©).
- **J2 (P2)** ClÃ© recrÃ©Ã©e Ã  chaque appel (pas de cache). Pas de contrainte `asymmetricKeyType === "ed25519"`. `split(".")` tolÃ¨re segments supplÃ©mentaires.
- **J3 (OK/P1)** Verify-then-parse confirmÃ© (verify l.65-74 puis JSON.parse l.76-82). Mais validation runtime payload quasi absente: cast TS seulement.
- **J4 (P1)** `expiresAt` seul contrÃ´le `payload.expiresAt < Date.now()` (l.83). Si `undefined/NaN/non numÃ©rique`, comparaison false => jeton signÃ© acceptÃ© (fail-open). `clientId`/`scopes` non validÃ©s (type/forme/allowlist). Pas de `iss/aud/sub/nbf/iat/role/jti`.
- **J5 (P2/P1 selon exigence)** Pas de `jti`, pas de rÃ©vocation, pas de `kid`/rotation multi-clÃ©s. Jeton volÃ© valide jusqu'Ã  expiration.
- **J6 (P2)** `dureeMs` non bornÃ©e Ã  l'Ã©mission (l.45,50): `NaN/Infinity/trÃ¨s grand` possibles => jetons incohÃ©rents ou quasi permanents.
- **J7 (P2)** Erreurs indistinguables (`null` pour format/signature/clÃ©/config/JSON/expiration). Pas de journalisation.
- **J8 (P3)** Pas de borne taille jeton; horloge non injectable (`Date.now()` l.50,83).

### Recommandations
- **P1** Distinguer misconfig clÃ© publique (erreur serveur/log) du jeton invalide (401); ou fail-fast au dÃ©marrage.
- **P1** Validation runtime stricte du payload (clientId string non vide, scopes array de strings, expiresAt number fini) + fail-closed.
- **P1** Corriger fail-open expiration (`typeof expiresAt === 'number' && Number.isFinite(...) && expiresAt > Date.now()`).
- **P1/P2** Borner `dureeMs` (min/max).
- **P2** Ajouter/valider claims contexte (`iss`,`aud`,`iat`,`nbf`,`jti`,`kid`) + rÃ©vocation/rotation.
- **P2** Cache clÃ© publique + vÃ©rifier type Ed25519.
- **P2** Journaliser raisons internes (sans secret).
- **P3** Exiger 2 segments exacts, borner taille jeton, horloge injectable.


## Audit P1 (lecture seule) â↔ `src/lib/validation.ts`
PÃ©rimÃ¨tre: fichier unique `src/lib/validation.ts` (704 lignes). Aucune modification.

### SynthÃ¨se
- Points positifs: pas de `passthrough`/`catchall`/`z.any` (2 `z.unknown()` seulement), pas de `z.coerce.*`, UUIDs/enums majoritairement bons, `validerCorps` ne fuit pas stack/valeurs/issues brutes.
- Risques: mots de passe sans max, `entree` WASM et import lignes non bornÃ©es structurellement, montants sans `finite()`/bornes max, dates non validÃ©es calendairement, quelques champs libres sans max.

### Constats
- **V1 (P1)** Mots de passe sans borne max: `identifiantsSchema.motDePasse` (min 1), `inscriptionCommunauteSchema.motDePasse` (min 12), `utilisateurSchema.motDePasse` (min 12) => risque DoS hash CPU sur endpoints auth. Reco: `.max(128/256)`.
- **V2 (P1)** `executionModuleClientSchema.entree` = `z.unknown().optional()` (l.533) sans limite taille/profondeur => DoS payload vers exÃ©cution module.
- **V3 (P1)** `importSoldeOuvertureRequestSchema.lignes` = `z.array(z.record(z.string(), z.unknown())).max(5000)` (l.689) borne le nombre mais pas taille/profondeur/nb clÃ©s par objet; validation forte dÃ©lÃ©guÃ©e aux routes alors que schÃ©mas ligne existent.
- **V4 (P1/P2)** Montants sans `.finite()`/borne max (et parfois min): `paiementSchema.montantSaisi/montantCalcule` (nullable, sans bornes), `mouvementSchema.montant`, `echeanceSchema.montant`, `financementSchema.montantDemande/montantObtenu`, `budgetSchema.montantPrevu`, `importSoldeTresorerieSchema.montant`, `donSchema.montant`/`cotisationSchema.montant`/`billetSchema.prix`/`tauxChangeSchema.taux` (positive/nonnegative mais pas finite/max).
- **V5 (P2)** `dateSchema` (l.7-9) regex format seulement => accepte dates calendaires invalides (`2026-02-31`). Champs date texte libres non alignÃ©s: `pagePubliqueSchema.date`, `documentMetaSchema.dateDocument`, `documentMajSchema.dateDocument`.
- **V6 (P2)** `webhookAbonnementSchema.url` (l.28) `.url()` sans max ni restriction protocole https.
- **V7 (P2)** Champs sans max: `pagePubliqueSchema.contenu` (min 1), `connecteurProspectionSchema.secret`, `cleApiJetonSchema.secret`, `pagePubliqueSchema.photoUrls[]` (items/URLs non bornÃ©s).
- **V8 (P2)** `cleApiCreationSchema.scopes` non bornÃ© en nb/longueur/format cÃ´tÃ© schÃ©ma (dÃ©fense en profondeur insuffisante).
- **V9 (P2)** `reponseQuestionnaireSchema.reponses` non bornÃ© (nb clÃ©s, taille strings, taille arrays).
- **V10 (P3)** `validerCorps` (l.692-704) ignore `path` des issues (DX), mapping interne `{succes,erreur}` Ã  aligner avec contrat route `{error}`.
- **V11 (P3)** IncohÃ©rences: `parametresEntiteSchema.siret/tvaIntracommunautaire` moins stricts que `contactSchema`; `mouvement/budget.sens` et `financement.statut` libres; devises non `[A-Z]{3}`; pas de politique `.strict()` explicite.

### Recommandations
- **P1** Max sur mots de passe; borner/structurer entrÃ©e WASM; valider import par type avec schÃ©mas ligne; ajouter `.finite()`+bornes max sur montants.
- **P2** Date calendaire valide + uniformiser champs date; URL webhook https+max; max sur contenu/secret/photoUrls/scopes/rÃ©ponses questionnaire.
- **P3** Exposer paths validation; harmoniser siret/TVA/devise/sens/statut; expliciter politique strict/strip.

## Audit P1 (lecture seule) â↔ `src/lib/api.ts`
PÃ©rimÃ¨tre: fichier unique `src/lib/api.ts` (41 lignes). Aucune modification.

### SynthÃ¨se
- Helper mince conforme au nominal (verifierDroit suppression d'abord, mapping 404/409/204, pas de fuite SQL). Pas d'injection SQL identifiÃ©e (Drizzle paramÃ©trÃ©).
- Ãcarts: erreurs DB inattendues non normalisÃ©es en `{error}` (500 framework), `id` non validÃ© (UUID invalide => 500), robustesse concurrence suppression hÃ©ritÃ©e de `supprimerAvecAudit`.

### Constats
- **AP1 (OK)** `verifierDroit(request, droitTable, "suppression")` avant action (l.23-24). Refus retournÃ© tel quel.
- **AP2 (OK)** Mapping statut: `introuvable`->404 `{error:"Introuvable"}` (l.29-30), `conflit_fk`->409 message gÃ©nÃ©rique sans dÃ©tail SQL (l.31-37), `ok`->204 sans corps (l.38-39). Conforme AGENTS.
- **AP3 (P2)** Pas de garde d'exhaustivitÃ© runtime sur le switch (l.28-40).
- **AP4 (OK/P2)** `table` typÃ©e Drizzle (`PgTable & { id: AnyPgColumn }`), pas d'interpolation SQL. `droitTable` constante cÃ´tÃ© appelants; table inconnue => 403 via deny-by-default.
- **AP5 (P1)** `id` non validÃ© (UUID attendu). UUID invalide / erreur DB inattendue remonte non capturÃ©e (`supprimerAvecAudit` throw hors FK) => 500 non normalisÃ© `{error}` (contrat API rompu).
- **AP6 (P2)** Robustesse hÃ©ritÃ©e `supprimerAvecAudit`: select-then-delete sans verrou/rowcount; suppression concurrente peut produire audit fantÃ´me + 204 trompeur. Pas de `conditionAcces` comme `modifierAvecAudit`.
- **AP7 (P3)** `estViolationUniciteEmail` teste `23505` gÃ©nÃ©rique (nom trompeur); pas de test unitaire dÃ©diÃ© `api.ts`.

### Recommandations
- **P1** Normaliser erreurs inattendues en `{error: "Erreur interne"}` contrÃ´lÃ© + mapper UUID invalide (400/404) ou intercepter `22P02`.
- **P2** Suppression atomique via `delete(...).returning()`/rowcount; garde exhaustivitÃ© switch; envisager `conditionAcces` si suppression scopÃ©e.
- **P3** Renommer/alias helper unicitÃ©; ajouter tests unitaires `supprimerParId` (mocks verifierDroit/supprimerAvecAudit).

## Audit P1 (lecture seule) â↔ `src/lib/erreurs-postgres.ts`
PÃ©rimÃ¨tre: fichier unique `src/lib/erreurs-postgres.ts` (19 lignes). Aucune modification.

### SynthÃ¨se
- Utilitaire clair, sans fuite d'info. DÃ©tection nominale OK sur objet plat (`code` 23503/23505).
- Limites: ne suit pas `cause`/erreur enveloppÃ©e (faux nÃ©gatifs possibles avec wrappers Drizzle/postgres.js => 500 au lieu de 409), nom `estViolationUniciteEmail` trompeur (toute contrainte unique 23505).

### Constats
- **EP1 (OK)** `estErreurPostgres` (l.5-11) garde type + prÃ©sence `code` + comparaison stricte; pas d'accÃ¨s message/detail/stack.
- **EP2 (P1/P2)** Faux nÃ©gatifs si erreur enveloppÃ©e (`erreur.cause.code`) car seul le root est inspectÃ©. Impact: `supprimerAvecAudit`/routes peuvent renvoyer 500 au lieu de 409 FK/unicitÃ©.
- **EP3 (P2)** Faux positifs possibles: tout objet arbitraire avec `code` 23503/23505; 23505 de contrainte non-email classÃ©e comme "unicitÃ© email" par nom/API.
- **EP4 (P3)** `estViolationUniciteEmail` (l.17-19) = toute unicitÃ© 23505, nom rÃ©ducteur. Tests existants ne couvrent pas wrappers/cause.

### Recommandations
- **P1/P2** Descendre dans `cause` (profondeur bornÃ©e) pour dÃ©tecter PostgresError enveloppÃ©e; ajouter tests wrappers.
- **P2** Renommer en `estViolationUnicite` ou spÃ©cialiser par contrainte.
- **P3** Durcir marqueur Postgres et complÃ©ter tests.

## Audit P1 (lecture seule) â↔ `src/lib/ecriture-auditee.ts`
PÃ©rimÃ¨tre: fichier unique `src/lib/ecriture-auditee.ts` (167 lignes). Aucune modification.

### SynthÃ¨se
- Ãcritures + audit dans transactions (`db.transaction`) avec verrouillage optimiste sur modification (bon socle).
- Risques majeurs: suppression sans vÃ©rification rowcount (audit fantÃ´me/204 trompeur), pas de `conditionAcces` en suppression (asymÃ©trie RLS applicative), fuite de donnÃ©es sensibles via lignes complÃ¨tes en audit/rÃ©ponse conflit.

### Constats
- **EA1 (OK)** `creerAvecAudit`/`modifierAvecAudit`/`supprimerAvecAudit` exÃ©cutent Ã©criture + `consignerAudit(tx,...)` dans la mÃªme transaction (l.40-51, 79-116, 144-166).
- **EA2 (OK/P2)** Modification: contrÃ´le version + `update ... where id AND version=versionAttendue` + incrÃ©ment version (l.87-98), relecture en cas de course (l.100-105). `versionAttendue` non validÃ©e (NaN/float/nÃ©gatif) ; conflit avec ligne disparue renvoyÃ© comme `conflit` avec `actuel:null`.
- **EA3 (P1)** Suppression: `select` puis `delete` sans `returning`/rowcount (l.145-150), puis audit suppression + retour `ok` mÃªme si 0 ligne supprimÃ©e en concurrence => audit fantÃ´me / faux succÃ¨s.
- **EA4 (P1/P2)** `modifierAvecAudit` supporte `conditionAcces?: SQL` appliquÃ© select/update/relecture (l.77-103) mais `supprimerAvecAudit` n'a pas `conditionAcces` et supprime par id seul (l.138-150) => asymÃ©trie RLS applicative / risque IDOR si helper rÃ©utilisÃ© pour suppression scopÃ©e.
- **EA5 (P2)** Seule la suppression mappe FK 23503 (`conflit_fk`) (l.149-156); create/update laissent remonter FK/unique/check en exception.
- **EA6 (P1/P2)** Audit logue lignes complÃ¨tes avant/aprÃ¨s (l.47,111-112,162) et `reponseConflitVersion` renvoie `actuel` complet (l.119-127) => risque fuite champs sensibles (hash/token/donnÃ©es perso) et sur-exposition API.
- **EA7 (P2)** `extraireVersion` accepte tout `number` (NaN/Infinity/float/nÃ©gatif) (l.22-28). `modifierAvecAudit` prend `valeurs: Record<string, unknown>` (l.76) sans interdire champs immuables (id protÃ©gÃ© indirectement? non).

### Recommandations
- **P1** Delete avec `returning`/rowcount; n'auditer/retourner `ok` que si ligne rÃ©ellement supprimÃ©e.
- **P1** Ajouter `conditionAcces` Ã  `supprimerAvecAudit` (select+delete).
- **P1/P2** Redaction/projection des champs sensibles en audit et dans rÃ©ponses conflit.
- **P2** Valider `versionAttendue` (`Number.isInteger >= 1`), harmoniser mapping erreurs DB create/update, typer `valeurs` en patch partiel.
- **P3** Contrat explicite ligne disparue (introuvable vs conflit), tracer conflits version.


## Audit P1 (lecture seule)  surface `src/lib/registre.ts` (cible absente)
Périmètre: `src/lib/registre.ts` **absent**. Audit lecture seule réalisé sur la surface réelle: `src/lib/registre-cache.ts`, `src/lib/sav-registre.ts`, `src/lib/cles-api-registre.ts`, `src/lib/modules-client.ts`, `src/lib/vitrine-portfolio.ts` (aucune modification).

### Synthèse
- D13 globalement respecté (repli non bloquant quand registre absent/injoignable), mais dégradation opaque.
- Écarts majeurs: auth inter-conteneurs incohérente/absente sur plusieurs flux (clientId seul), `REGISTRE_SECRET` déclaré dans `.env.example` mais inutilisé, réponses distantes non validées (casts JSON crus), garde SSRF/config limitée.

### Constats
- **R1 (P1, à confirmer côté registre)** SAV/licence/modules appellent le registre sans secret (clientId query/body uniquement: `sav-registre.ts`, `modules-client.ts`, `registre-cache.ts`); seule la gestion clés API envoie `x-cle-interne` (`cles-api-registre.ts`). Risque si endpoint registre sans auth forte.
- **R2 (P2)** `REGISTRE_SECRET` présent dans `.env.example` mais aucune utilisation code => dérive contrat sécurité.
- **R3 (P1/P2)** Réponses distantes non validées (`as T` / JSON cru) => confiance donnée distante/MITM/config compromise.
- **R4 (P2)** `REGISTRE_URL` concaténée directement (pas d'allowlist hôte/HTTPS imposé/normalisation), IDs path non encodés (`/`), validation env `http(s)` seulement dans `env.ts` mais non utilisée par ces modules.
- **R5 (P2)** Erreurs non-ok/timeout/exception masquées en `undefined/false/registre_injoignable` sans signalisation opérateur (auth invalide indistinguable d'une panne).
- **R6 (P3)** Timeouts incohérents (3s licence, 5s autres), pas de retry, cache seulement licence (TTL 5 min mémoire process), logique dupliquée (pas de client registre centralisé).

### Recommandations
- **P1** Unifier auth serveur-à-serveur (secret/HMAC incluant clientId+horodatage) sur tous les flux; aligner/implémenter ou retirer `REGISTRE_SECRET`.
- **P1/P2** Valider réponses registre via schémas zod minimaux; repli D13 + log sur invalidité.
- **P2** Encoder IDs path, durcir URL registre (HTTPS/allowlist/normalisation), journaliser statuts erreurs.
- **P3** Centraliser client registre, harmoniser timeout/cache/observabilité.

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

## Audit P1 (lecture seule) â↔ src/lib/api-publique-v1.ts\nPÃ©rimÃ¨tre: fichier unique src/lib/api-publique-v1.ts (218 lignes). Aucune modification.

### SynthÃ¨se
- Pas de P1 bloquant identifiÃ© dans ce fichier. Base saine: deny-by-default, allowlists fermÃ©es, validation stricte limite/tri/champs, curseur JSON base64url dÃ©fensif, erreurs pplication/problem+json.
- Points Ã  durcir: forme payload jeton non validÃ©e structurellement (risque 500 si scopes malformÃ©s), curseur non bornÃ©/non signÃ©, observabilitÃ© limitÃ©e.

### Constats
- **AV1 (OK)** erifierDroitApiV1 (l.69-82): jeton vÃ©rifiÃ© puis scope exact 	able:droit; 401 gÃ©nÃ©rique si absent/invalide/expirÃ©/mauvais client, 403 si scope insuffisant.
- **AV2 (OK)** Binding tenant dÃ©lÃ©guÃ© Ã  obtenirJetonApiPublique (signature Ed25519 + expiration + clientId === CLIENT_ID). Fail-closed si CLIENT_ID absent.
- **AV3 (P2)** Confiance implicite sur forme payload: jeton.scopes utilisÃ© sans validation structurelle runtime; payload signÃ© malformÃ© pourrait provoquer 500 au lieu de 401.
- **AV4 (OK/P3)** Parsing/validation robuste: limite entiÃ¨re 1..100, tri allowlist, champs allowlist + ajout forcÃ© id + dÃ©dup, curseur dÃ©codÃ© en try/catch avec vÃ©rification {v,i} strings. Pas d'injection SQL cÃ´tÃ© helper.
- **AV5 (P3)** Curseur non bornÃ© en taille et non signÃ©/HMAC (forgeable pour positionnement arbitraire; impact limitÃ© si valeurs liÃ©es en DB).
- **AV6 (P3)** Pas de contexte auth retournÃ© (clientId/scopes) pour audit/log; erreurs config (clÃ© publique/CLIENT_ID) silencieuses cÃ´tÃ© client.

### Recommandations
- **P2** Valider structure runtime du jeton (scopes array de strings, clientId/expiresAt types) avant usage.
- **P3** Borner taille curseur, envisager HMAC curseur, exposer contexte auth pour audit, amÃ©liorer observabilitÃ© config.

## Audit P1 (lecture seule) â↔ `src/db/index.ts`
PÃ©rimÃ¨tre: fichier unique `src/db/index.ts` (39 lignes). Aucune modification.

### SynthÃ¨se
- Lazy init conforme (pas de connexion Ã  l'import, compatible build/test sans DB). Erreur `DATABASE_URL` absente explicite sans fuite de secret.
- Risques: singleton non protÃ©gÃ© en hot-reload (fuite connexions), init partielle non atomique, options postgres.js (SSL/pool/timeouts) absentes.

### Constats
- **DB1 (OK)** `getDb()` initialise au premier accÃ¨s seulement (l.14-23), proxy `get` dÃ©lÃ¨gue (l.35-39) => import sans DB.
- **DB2 (OK/P2)** `DATABASE_URL` manquant => throw explicite sans exposer la valeur (l.15-18); pas de validation de forme URL.
- **DB3 (P1)** Singleton module-scope uniquement (`instance/client`, l.10-11), pas de `globalThis` => risque fuite connexions en hot-reload/dev.
- **DB4 (P1)** Affectation `client = postgres(...)` avant `instance = drizzle(...)` (l.19-20) => init partielle non atomique possible (client orphelin si Ã©tape ultÃ©rieure Ã©choue).
- **DB5 (P2)** `postgres(connectionString)` sans options (`max`, `idle_timeout`, `connect_timeout`, `max_lifetime`, `ssl`) (l.19) => comportement dÃ©pend des dÃ©fauts/env.
- **DB6 (P2)** Proxy minimal (`get` seul) et pas de verrou sur `getDb()`/`fermerDb()` => introspection limitÃ©e et fenÃªtre de course thÃ©orique (double pool/recrÃ©ation).
- **DB7 (OK)** `fermerDb()` remet refs Ã  null puis `end({timeout:5})` (l.27-33), idempotent.

### Recommandations
- **P1** Cache `globalThis` en dev/HMR; rendre init atomique (publier aprÃ¨s succÃ¨s complet / try-catch cleanup).
- **P2** Expliciter options postgres.js (pool/timeout/SSL selon env); documenter/verrouiller concurrence get/fermer.
- **P3** Tests ciblÃ©s: pas d'accÃ¨s env Ã  l'import, pas de fuite DSN dans erreur.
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
- **P3** Contraindre `table_metier`, index cibl?s, enrichir contexte (m?thode/correlation id). sans bornes, emails/devises/langues/IDs en texte libre; `SENTRY_DSN` texte.
- **EN5 (P2)** Nombreux modules lisent `process.env` directement (auth/stripe/whatsapp/minio/jeton-api-publique etc.) => contournement du schéma.
- **EN6 (P3)** `z.looseObject` masque typos; pas de test de dérive `.env.example` ↔ `schemaEnv`.

### Recommandations
- **P1** Fail-fast prod pour prérequis critiques; exiger `SESSION_SECRET` robuste (>=32 chars).
- **P2** Aligner schéma avec env/example/usages; durcir URL/ports/bornes/formats; centraliser lecture env.
- **P3** Test de cohérence schéma/example; mode strict CI optionnel.
## Faits / preuves
- Aucune modification code mÃ©tier.
- Ãditions limitÃ©es aux fichiers coordination: heartbeat, registry, rapport, log.
- Audits rÃ©alisÃ©s en lecture seule (`@architect` puis fallback `@general` aprÃ¨s rate-limit architect).

## QA
- `npm.cmd run lint` : PASS
- `npm.cmd test` : PASS (61 fichiers, 348 tests)
- `npx.cmd tsc --noEmit` : PASS
- `npm.cmd run build` : PASS (retry aprÃ¨s lock `.next` stale; aucun changement code)

## Risques
- ACK COORD1 absent: continuer tÃ¢che sÃ»re uniquement.
- P1.1 confirmÃ© sur auth.ts/autorisation.ts mais aucun correctif appliquÃ© (pas de GO code).
- Fichiers coordination partagÃ©s modifiÃ©s localement (registry/log) non commitÃ©s pour Ã©viter mÃ©lange avec autres coords.

## Prochaine action sûre
1. 13 audits P1 lecture seule consignés (autorisation.ts, auth.ts, jeton-api-publique.ts, validation.ts, api.ts, erreurs-postgres.ts, ecriture-auditee.ts, surface registre, audit.ts, api-publique-v1.ts, db/index.ts, schema-audit.ts, env.ts) — aucun correctif appliqué.
2. Ecart protocole phase 1: docs `phase1-*` absents; branche demandee `phase-2-conception-28` vs reelle `phase-2-conception-design` (signale, aucune action git).
3. Prochain audit P1 lecture seule sûr (seulement si non locké) : `src/lib/api-publique-scopes.ts` ou `src/lib/rbac-middleware.ts` (périmètre 1 fichier, séquentiel, hors zones interdites).
4. Mettre à jour heartbeat (dernier update) après consignation.
5. Attendre instruction/GO COORD1 avant tout correctif code (notamment P1.1 secret manquant).

## Questions pour COORD1
- GO requis pour traiter P1.1 (gestion secret manquant => 401 propre) ? PÃ©rimÃ¨tre probable: `src/lib/auth.ts` et/ou `src/lib/jeton-api-publique.ts` (1 fichier par action).
- Faut-il crÃ©er tÃ¢ches `A_FAIRE` formelles pour P1.1/P2.x ?
