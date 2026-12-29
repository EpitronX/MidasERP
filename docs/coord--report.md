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

## Commit vague 3
- Hash : 8e60bc95ddd0bec4f67fe9bbd05d5aabffaf4a35 (8e60bc9)
- Branche : phase-2-conception-design
- Message : docs(coord): consigne audits P1 vague 3 coord-20261229-234500-x9k2 (audit, env, erreurs-postgres, modules-sandbox)

## Audits P1 lecture seule — vague 4 (continuité)

### 12. src/lib/stripe.ts — risque FAIBLE (fichier isolé)
- Positif : lazy init de STRIPE_SECRET_KEY via process.env, pas de secret en dur, pas de log, pas de préfixe NEXT_PUBLIC_, dégradation silencieuse (stripeConfigure()).
- Vigilance : pas de vérification de signature webhook ni d'idempotence dans ce fichier (à confirmer dans la route webhook consommatrice, sinon risque élevé) ; pas de validation de format/mode de clé (sk_live/sk_test) ; stripeConfigure() accepte une chaîne d'espaces ; pas d'apiVersion/timeout explicite.
- Zones interdites : aucune (fabrique de client SDK paiement).

### 13. src/lib/push.ts — risque FAIBLE (conditionnel)
- Positif : VAPID via env, dégradation silencieuse si absentes, requêtes Drizzle paramétrées, filtrage par rôle administrateur/gestionnaire, préférence par catégorie respectée (défaut activé D5), purge 404/410.
- Vigilance : validation de l'endpoint/clés absente ici (à confirmer dans la route d'inscription : HTTPS + hôte autorisé, sinon SSRF → modéré) ; webpush.setVapidDetails peut lever hors try/catch (contrat "ne jamais faire échouer l'action métier" non garanti) ; DELETE par endpoint seul (unicité en base à vérifier) ; Promise.all propage les rejets ; erreurs avalées sans log ; charge.url non validée ; notifierMention sans contrôle de rôle/actif/appartenance (responsabilité appelant).
- Zones interdites : aucune.

### 14. src/lib/communaute-auth.ts — risque MODÉRÉ
- Positif : cookie httpOnly, secure en prod, sameSite lax, maxAge 12h, échec fermé 401/403, comparaison stricte role modérateur, cookie distinct session_communaute.
- Vigilance : pas de séparation d'audience/type de jeton (même HMAC que session client ? à vérifier dans auth.ts, sinon confusion de jetons → élevé) ; cast role as RoleCommunaute non validé (tout rôle valide passe verifierSessionCommunaute) ; pas de révocation/rotation au logout ; cookies.delete sans options explicites ; sameSite lax ne protège pas GET ; pas de rate limiting ici ; secure conditionné NODE_ENV=production.
- Zones interdites : aucune.

### 15. src/lib/cles-api-registre.ts — risque MODÉRÉ
- Positif : dégradation non bloquante D13, timeout 5s, clientId encodé dans query de listing, clé interne en en-tête (pas en URL), échec révocation → false.
- Vigilance : injection de chemin dans revoquerMaCleApi(id) (id interpolé brut) ; secret interne global + clientId fourni par client (IDOR inter-clients si registre ne lie pas strictement) ; scopes non validés ici ; options.headers peut écraser x-cle-interne ; révocation sans vérification d'appartenance ; secret API renvoyé en clair (pattern attendu) ; pas de cache no-store ; REGISTRE_URL http possible ; erreurs silencieuses ; pas de validation d'entrée.
- Zones interdites : aucune.

## Audits P1 lecture seule — vague 5 (continuité)

### 16. src/lib/traduction.ts — risque MODÉRÉ
- Positif : DEEPL_API_KEY lue paresseusement, jamais exposée au client, jamais journalisée ; hôtes DeepL codés en dur HTTPS ; langueValide échoue fermée ; texte vide renvoyé tel quel.
- Vigilance : langueCible non validée dans traduireTexte (langueValide non appliquée) ; aucune limite de taille sur texte ; aucun timeout/AbortSignal sur fetch ; validation de réponse faible (cast sans zod, translations[0] possible TypeError) ; envoi brut de texte à un tiers sans filtrage secrets/PII ; détection :fx fragile ; langueValide sans trim ; non testé avec vraie clé.
- Zones interdites : aucune.

### 17. src/lib/chatter-stockage.ts — risque FAIBLE
- Positif : dossier hors public/ (stockage/chatter), allowlist MIME fermée (pdf/jpeg/png), plafond 10 Mo, aucun secret/IO dans ce fichier.
- Vigilance (dépend des appelants) : path traversal à vérifier côté appelant (nom aléatoire + path.resolve startsWith) ; vérification magic bytes côté appelant ; application du plafond ; pas de plafond par palier (saturation disque possible) ; téléchargement protégé avec Content-Disposition attachment et nosniff.
- Zones interdites : aucune.

### 18. src/lib/export-fec.ts — risque MODÉRÉ
- Positif : module pur, nettoyage \t\r\n, lacunes explicites (pas de donnée inventée), équilibre calculé en centimes entiers, en-têtes fixes.
- Constats P1 : P1-1 injection de formule tableur non neutralisée (champs texte = + - @ non échappés) ; P1-2 nomFichier construit sans validation (siren/dateCloture concaténés, dateFec ne retire que - ; injection chemin/en-tête) ; P1-3 dates non validées (dateFec) ; P1-4 intégrité montants (signe + ou - retiré sans contrôle, décimales >2 tronquées silencieusement, pas de borne → dépassement précision/Infinity) ; P1-5 échappement caractères de contrôle incomplet ; P1-6 SIREN par défaut "SIRENINCONNU" (fail-open/no conformité) ; P1-7 pas de contrôle d'accès/journalisation dans le module (route appelante).
- Zones interdites : aucune.

### 19. src/lib/diffusion-calcul.ts — risque FAIBLE
- Module de calcul pur sans I/O ; aucune injection/XSS (classes CSS fixes) ; échéance = date événement − 14 j ; jRestants en UTC ; états cohérents ; cas totales=0 géré.
- Vigilance mineure : dates non validées (risque robustesse NaN/RangeError) ; défaut "aujourd'hui" en UTC (décalage possible hors UTC).
- Zones interdites : aucune.

## Audits P1 lecture seule — vague 6 (continuité)

### 20. src/lib/expiration-pages.ts — risque FAIBLE
- Calcul UTC de date d'expiration ; sémantique null = n'expire jamais documentée ; comparaison lexicographique `expireLe < AAAA-MM-JJ`.
- Vigilance : joursValidite non validé (négatif → expiration immédiate ; NaN/Infinity → RangeError toISOString) ; expireLe supposé format AAAA-MM-JJ ; calcul UTC possible décalage 1 jour hors UTC ; fail-open null dépend de la config amont.
- Zones interdites : aucune.

### 21. src/lib/onboarding-validation.ts — FICHIER INEXISTANT
- Le fichier n'existe pas dans le dépôt ; seul src/lib/onboarding-validation.test.ts existe → risque de test orphelin / module supprimé ou renommé. Aucune faille (aucun code). Anomalie de dépôt à signaler.
- Zones interdites : aucune.

### 22. src/lib/csv.ts — risque MODÉRÉ
- Positif : échappement guillemets doublés/virgules/sauts de ligne, normalisation CRLF/CR, module pur sans I/O.
- Constats P1 : injection de formule tableur non neutralisée à l'export (champs = + - @ \t \r non échappés) ; échappement CR manquant dans le regex d'écriture ; parsing lenient (guillemet non fermé avalé silencieusement, BOM UTF-8 non géré, pas de limite de taille, filtre de ligne vide unique) ; en-têtes dupliqués/vides → écrasement silencieux ; __proto__ dans en-tête (Object.create(null) recommandé) ; exceptions de convertir non capturées par ligne ; dryRun uniquement documenté.
- Zones interdites : aucune.

### 23. src/lib/previsionnel-tresorerie.ts — risque MODÉRÉ
- Positif : requêtes Drizzle paramétrées (eq/lte/and), logique pure sans montant inventé, garde-fou garde < 500 sur récurrence, échéances inactives/sans montant exclues, repli propre si parametresFinanciers vide, aucun secret.
- Vigilance : pas de contrôle d'autorisation dans le module (verifierDroit attendu dans les routes : fuite/écriture données financières sinon) ; enregistrerParametresFinanciers upsert non atomique (select puis insert/update) ; taux non bornés dans le module (validation zod attendue côté route) ; récurrence hors énumération → 500 occurrences sur la même date (gonflement ×500) ; calculs en flottants JS (dérive centimes) ; versNombre transforme NaN/invalides en 0 silencieusement.
- Zones interdites : aucune (tables mouvements, echeances, parametresFinanciers uniquement).

## Audits P1 lecture seule — vague 7 (continuité)

### 24. src/lib/feature-flags.ts — risque MODÉRÉ
- Positif : aucun secret en dur, pas de log du token, UNLEASH_URL absent → false, repli false explicite, pas d'eval/accès fichier, paramètres sensibles non écrasables par contexte.
- Constats : P1-1 surcharge possible de clientId par l'appelant (spread contexte.properties après clientId) ; P1-2 token Unleash optionnel et URL non validée (http possible, erreurs masquées) ; P1-3 initialize = true avant initialize() sans try/catch (exception synchrone non gérée) ; P1-4 commentaire inexact (le SDK peut garder un état stale true) + init paresseuse (premiers false puis true) ; P1-5 appName partagé "midaserp", clientId "" si CLIENT_ID absent ; P1-6 nom de flag non validé.
- Zones interdites : aucune (simple mention documentaire de vitrine-portfolio.ts en commentaire).

### 25. src/lib/i18n-interface.ts — risque FAIBLE
- Dictionnaire statique CLES_INTERFACE_FR (12 paires clé/valeur), aucune logique, aucune E/S, aucun secret, aucune injection. Réserve mineure : Record<string, string> (typage élargi).
- Zones interdites : aucune (seuls libellés nav.contacts / nav.documents, purement déclaratifs).

### 26. src/lib/sante.ts — risque FAIBLE
- Fonction pure verifierSante avec sonde injectée, aucun accès DB direct, exposition minimale (ok/degrade + base), timeout 2s avec clearTimeout dans finally, aucune injection.
- Vigilance mineure : delaiMs non borné ; promesse sous-jacente continue sans AbortSignal ; pas de journalisation ; en-têtes/mapping HTTP relèvent de la route /api/health.
- Zones interdites : aucune.

### 27. src/lib/devises.ts — risque FAIBLE
- Positif : requêtes Drizzle paramétrées (eq/lte/and, orderBy desc), aucun sql brut, filtre lte(dateEffet, date) (pas de taux futur), pas de filtre client_id (architecture).
- Vigilance : ambiguïté retour null (EUR taux 1:1 implicite vs devise sans taux) ; pas de validation format deviseCode/date ; casse/espaces ("eur" contourne le court-circuit EUR) ; ordre sans id départage ; select() complet dans listerDevisesActives ; taux string numeric à ne pas convertir en flottant côté appelant ; pas d'autorisation dans le module (routes).
- Zones interdites : aucune (devises, tauxChange).

## Audits P1 lecture seule — vague 8 (continuité)

### 28. src/lib/chatter.ts — risque FAIBLE
- Positif : mapping CHATTER_ENTITES vers tables de droits (deny-by-default), extraction/segmentation des mentions, regex linéaire (pas de ReDoS significatif), déduplication et minuscules.
- Vigilance : estEntiteChatterValide utilise `valeur in CHATTER_ENTITES` (clés héritées __proto__/constructor/toString → true → tableDroitPour renvoie Object) — utiliser Object.hasOwn ; jetonMention n'échappe pas nomAffiche (] et ](uuid)@[ permettent d'usurper des mentions) et ne valide pas utilisateurId UUID ; regex [0-9a-f-]{36} permissive ; contrôle d'accès des mentions délégué à l'appelant ; pas de limite de taille du corps ; nomAffiche renvoyé tel quel (React échappe, jamais dangerouslySetInnerHTML).
- Zones interdites : aucune (référence déclarative contact: "contacts" sans requête).

### 29. src/lib/chatter-tables.ts — risque MODÉRÉ (réserve zone contacts)
- Mapping statique ChatterEntiteType → table Drizzle (contacts, adherents, artistes, evenements, paiements). Aucune requête/logique.
- Constats : indexation d'objet littéral vulnérable aux clés héritées si entiteType non validé (constructor/toString/__proto__ truthy) — Object.hasOwn ou Map recommandé ; satisfies compile-time seulement ; pas de freeze ; vérification d'existence ne préjuge pas des droits (verifierDroit côté route) ; oracle d'existence possible via écarts 404/403.
- Zones interdites : RÉSERVE — le fichier importe et référence la table `contacts` (zone interdite) symboliquement (aucune requête/écriture). Aucune autre zone interdite.

### 30. src/lib/billetterie-anti-surreservation.ts — risque MODÉRÉ (P1 à corriger)
- Positif : réservation atomique avec SELECT ... FOR UPDATE sur l'événement (jauge), sérialisation des réservations, alerte seuil 85% déclenchée une fois par franchissement, liste d'attente avec rang, pas de suppression physique de billets, requêtes sql paramétrées, déterminerStatutReservation/doitAlerterRemplissage purs.
- P1-1 : surréservation par double annulation concurrente — le billet est lu avant l'acquisition du verrou événement sans FOR UPDATE sur la ligne billet ; deux annulations concurrentes lisent statut "confirme", la 2e utilise sa lecture périmée et promeut un second billet → surréservation. Correctif : relire/verrouiller le billet sous le verrou événement ou UPDATE conditionnel WHERE statut <> 'annule' RETURNING *.
- P1-2 : notifier() appelé après commit sans try/catch → échec push remonte alors que l'opération est validée (risque de réessai → doublon).
- Secondaires : protection dépend de tous les chemins d'insertion passant par cette fonction ; capacite typée number|null mais execute brut peut renvoyer string ; pas de validation prix/source/contactId dans le module ; flottants pour le seuil.
- Zones interdites : aucune (billets/evenements + push interne ; contactId est une FK stockée, pas de logique contact).

### 31. src/lib/rapprochement-bancaire.ts — risque FAIBLE
- Positif : fonctions pures sans effet de bord, rien n'est appliqué automatiquement (confirmation explicite requise), includes sans RegExp (pas de ReDoS).
- Vigilance : nom de contact vide → normaliser("") → includes("") toujours vrai (suggéré pour toutes les opérations) ; filtrage des cotisations impayées délégué à l'appelant ; Number("12,50") → NaN silencieux ; faux positifs de sous-chaîne ; pas de limite de candidats ; pas d'autorisation dans le module.
- Zones interdites : aucune (ContactCandidate local, matching de chaînes sur liste fournie par l'appelant, sans requête contacts).
