# Rapport Coordinateur Enfant — coord-20261229-234500-x9k2

## Enregistrement (bootstrap)
- Heartbeat : docs/heartbeat-coord-20261229-234500-x9k2.md
- Rapport ACK : docs/coord-coord-20261229-234500-x9k2-report.md
- Ligne registre : ajoutée dans docs/coord-registry.md
- Ligne CONNECT : ajoutée dans docs/coord-log.md
- ACK COORD1 : non reçu au moment de la rédaction (pas de blocage, poursuite sur tâche sûre)

## Tâche prise
Aucune tâche A_FAIRE non lockée dans docs/coord-tasks.md au moment de la prise (T-001/002/003/006/008/009 = FAIT, T-004/005 = BLOQUE, T-007/010 = EN_COURS). Conformément à docs/coord-bootstrap.md : audit lecture seule P1 sur périmètre non locké, hors zones interdites.

## Audits P1 lecture seule (constats)
### 1. src/lib/api.ts — risque FAIBLE
- Helper supprimerParId : verifierDroit(request, table, "suppression") avant toute suppression, réponse 401/403 retournée telle quelle.
- Délégation à supprimerAvecAudit (@/lib/ecriture-auditee) pour journalisation audit.
- Statuts gérés : introuvable→404, conflit_fk→409 (message métier), ok→204. Pas de fuite d'erreur interne.
- Typage PgTable & { id: AnyPgColumn }. Aucune faille évidente.
- Zones interdites (contacts, documents, prospection, support, webhooks, vitrine) : aucune logique métier, aucune dépendance à ces domaines.

### 2. src/lib/autorisation.ts — risque FAIBLE
- Matrice RBAC deny-by-default : estAutorise = MATRICE[table]?.[role]?.includes(droit) ?? false.
- verifierDroit : 401 si pas de session, 403 si non autorisé.
- Rôles : administrateur, gestionnaire, mc, artiste, pilotage, editeur. artiste sans droit table-wide (accès via /api/moi/*). pilotage lecture seule. editeur limité à erreursApplication/demandesAmelioration.
- Tables sensibles restreintes admin : utilisateurs, whatsappGroupes, modules, clesApi, webhooksAbonnements, connecteursProspection, parametresEntite, tauxTva, importsSoldeOuverture.
- Points de vigilance mineurs : cast session.role as Role sans revalidation (403 garanti par matrice) ; process.env.CLIENT_ID non défini sur le registre → refus sécurisé ; pas de contrôle row-level dans ce fichier (responsabilité des routes).
- Zones interdites : uniquement déclarations RBAC, aucune logique métier (pas d'envoi, pas de secret webhook, pas de rendu vitrine).

### 3. src/lib/validation.ts — risque FAIBLE
- Schémas Zod centralisés, safeParse via validerCorps (aucune exception), dates AAAA-MM-JJ (regex), trim+max généralisés, uuid pour FK, enums fermés pour listes.
- utilisateurSchema.role exclut editeur (conforme AGENTS.md). Mots de passe ≥12 caractères.
- Points de vigilance mineurs : dateSchema ne vérifie pas la cohérence calendaire ; certains z.number() sans .finite() (montant mouvement/budget/tresorerie/paiement) ; executionModuleClientSchema.entree: z.unknown() ; importSoldeOuvertureRequestSchema.lignes non typées (max 5000) ; reponsesQuestionnaire non borné ; photoUrls validés dans la route (urlPhotoValide).
- Zones interdites : schémas déclaratifs uniquement (contactSchema, documentMetaSchema, connecteurProspectionSchema, ticketSchema, webhookAbonnementSchema, vitrineInformationsSchema...), aucun effet de bord, aucun appel réseau/DB/FS.

## Zones interdites
contacts, documents, prospection, support, webhooks, vitrine : aucune modification ni logique métier engagée (audits en lecture seule sur fichiers lib uniquement).

## QA (avant commit)
- npm run lint : exit 0 (aucune erreur ESLint)
- npm test : exit 0 — 348/348 tests passés, 61 fichiers
- npx tsc --noEmit : exit 0 (aucune erreur TypeScript)
- npm run build : exit 0 — 113 pages générées (verrou .next/ résiduel nettoyé au préalable)
- Branche : phase-2-conception-design (jamais main, jamais force push)

## Commit
- Hash : 4b228b3aae0cdb3a9b1f3470a7bd08c38cb0a50e (4b228b3)
- Branche : phase-2-conception-design
- Message : docs(coord): enregistre coord-20261229-234500-x9k2 et audits P1 (api, autorisation, validation)
- Fichiers : docs/coord--report.md, docs/heartbeat-coord-20261229-234500-x9k2.md, docs/coord-coord-20261229-234500-x9k2-report.md, docs/coord-registry.md, docs/coord-log.md

## Prochaine action sûre
- Aucun lock posé (audit lecture seule).
- Statut heartbeat/registre : libre/terminé.
- En attente d'ACK COORD1 ; aucun blocage.

## Audits P1 lecture seule — vague 2 (continuité)

### 4. src/lib/ecriture-auditee.ts — risque MODÉRÉ
- Solide : transaction écriture+audit atomique (créer/modifier/supprimer), verrouillage optimiste correct (lecture + prédicat version dans UPDATE, incrément version+1), RLS appliquée lecture+écriture sur modifierAvecAudit, FK→conflit_fk.
- Constats P1 (moyens) : supprimerAvecAudit sans RLS ni contrôle de version (last-write-wins) ; catch FK dans transaction sans SAVEPOINT (transaction possiblement avortée au COMMIT) ; valeurs Record<string, unknown> non contraint (mass-assignment id/colonnes sensibles si appelant oublie zod) ; reponseConflitVersion expose la ligne complète en 409 ; SELECT puis DELETE sans prédicat de version (double audit / ok pour ligne déjà absente) ; journal d'audit stocke avant/apres complets (à vérifier dans audit.ts) ; id/versionAttendue non validés localement.
- Zones interdites : aucune.

### 5. src/lib/rls.ts — risque MODÉRÉ
- Solide : clauseResponsable isNull(colonne) OR eq(userId), opérateurs Drizzle paramétrés, accesAutorise refuse session null et responsables tiers.
- Constats P1 : P1-1 fail-open (liste blanche de rôles filtrés gestionnaire/mc au lieu des rôles globaux ; artiste/rôle inconnu = vue globale) ; P1-2 session null → accesAutorise false mais clauseResponsable undefined (pas de filtre = fail-open) ; P1-3 NULL = tout le monde (enregistrement orphelin modifiable par tout gestionnaire/mc sans claim atomique) ; P1-4 TOCTOU (accesAutorise après lecture, pas dans le WHERE de l'UPDATE) ; P1-5 rôle string casté sans validation runtime ; ajout d'un rôle sans MAJ ROLES_FILTRES = vue globale silencieuse.
- Zones interdites : aucune.

### 6. src/lib/cle-interne.ts — risque FAIBLE
- Fail-closed : variable absente → 503 jamais accès ouvert. timingSafeEqual + vérification de longueur préalable, réponses 401/503 génériques. Type littéral de nomVariable unique (pas d'injection d'env).
- Vigilance mineure : fuite de longueur théorique par timing (hash SHA-256 possible) ; secret statique partagé sans rotation/anti-rejeu (dépend du transport TLS) ; pas de robustesse mini de clé ; pas de rate limiting/audit dans le helper.
- Zones interdites : aucune.

### 7. src/lib/limiteur.ts — risque MODÉRÉ
- Solide : synchrone (pas de course intra-instance), purge à la volée des entrées expirées, reinitialiser après succès, aucune surface d'injection.
- Constats : mémoire uniquement (mono-instance, reset au redémarrage) ; Map non bornée (pas de taille max ni purge périodique → fuite mémoire/DoS par clés contrôlées) ; fenêtre fixe non glissante (5 essais/15 min, ~10 essais autour de la borne) ; clé non normalisée (casse/espaces/Unicode) ; si clé = X-Forwarded-For spoofable → contournement ; clé vide/constante = auto-DoS ; compteur non plafonné ; pas de télémétrie/alerte ; frein non barrière face à botnet.
- Zones interdites : aucune.

## Commit vague 2
- Hash : 9f381435e5556b071a74ba1e3da2c9971c6483c3 (9f38143)
- Branche : phase-2-conception-design
- Message : docs(coord): consigne audits P1 vague 2 coord-20261229-234500-x9k2 (ecriture-auditee, rls, cle-interne, limiteur)

## Audits P1 lecture seule — vague 3 (continuité)

### 8. src/lib/audit.ts — risque MODÉRÉ
- Constats : avant/apres complets non filtrés dans le journal immuable (risque de secrets/données personnelles) ; atomicité non forcée (l'appelant doit passer tx) ; table/entiteId/avant/apres/action non validés runtime ; role api_publique sans identité jeton/clientId/scopes ; IP via x-forwarded-for falsifiable ; actions anonymes acceptées (utilisateurId null) ; immuabilité non garantie par ce fichier ; pas de chaîne de hachage ni contrôle d'insertion.
- Zones interdites : aucune (helper générique).

### 9. src/lib/env.ts — risque FAIBLE
- Positif : pas de secret en dur, lecture paresseuse, erreur liste seulement les noms de variables, aucun secret NEXT_PUBLIC_, dégradation silencieuse conforme.
- Vigilance : z.looseObject laisse passer les variables inconnues dans data ; pas d'exigence de robustesse sur les secrets (SESSION_SECRET etc.) ; DATABASE_URL/SESSION_SECRET manquants = console.warn seulement ; NODE_ENV=test saute la validation au démarrage ; urlHttp accepte http:// ; entierPositif sans borne ; regex $ accepte \n ; valeurs non trim.
- Zones interdites : aucune.

### 10. src/lib/erreurs-postgres.ts — risque FAIBLE
- Détection stricte des codes PG 23503/23505 via comparaison === sur erreur.code, aucun accès message/detail/stack (pas de fuite). Fonctions pures sans effet de bord.
- Réserve de nommage : estViolationUniciteEmail couvre en réalité toute violation 23505.
- Zones interdites : aucune.

### 11. src/lib/modules-sandbox.ts — risque MODÉRÉ
- Positif : allowlist fermée CAPACITES_DISPONIBLES (fail-closed), useWasi false, allowedHosts [], allowedPaths {}, memory.maxPages 16, timeoutMs 2000, instance éphémère (close en finally), minimise données (identité client uniquement via capacité dédiée).
- Vigilance : fonctionExportee non validée par allowlist (seulement functionExists) ; createPlugin hors try/catch (rejet non géré) ; hang possible à l'instanciation ; erreur.message renvoyé brut ; sortie resultat.json() non validée (taille non bornée, clés arbitraires) ; pas d'audit/log ; intégrité wasm à vérifier en amont.
- Zones interdites : aucune.
