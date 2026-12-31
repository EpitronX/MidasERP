# Rapport — coord-20261230-002801-v8pj

## ACK / Enregistrement
- ID : coord-20261230-002801-v8pj
- Heure : 2026-12-30T01:30:57+01:00
- statut : actif
- mission : Enregistrement + prise première tâche A_FAIRE non verrouillée (audit P1 lecture seule)
- Confirmation des interdictions : aucune question à l'utilisateur, aucun canal utilisateur, interlocuteur unique COORD1 ; jamais de `question` ; lecture seule sur audit ; zones interdites (RGPD/GED batch2, Lot30) non touchées ; commits bruits interdits.

## Faits
- Gate RAM : 6 164 928 KB (> 2 500 000) → mode parallèle.
- docs/phase1-coord-bootstrap.md absent → lecture de repli docs/coord-bootstrap.md (41 lignes).
- ID auto-attribué (aucune injection d'ID par COORD1 reçue).

## Questions pour COORD1
1. Contexte : aucune injection d'ID par COORD1 dans le prompt de reprise. Options : (a) valider l'auto-attribution coord-20261230-002801-v8pj, (b) en attribuer un nouveau. Recommandation : valider (a), impact : aucun si validation. En attendant : poursuite sur tâche sûre.
2. Contexte : docs/phase1-coord-tasks.md et docs/phase1-coord-bootstrap.md inexistants (repli docs/coord-tasks.md / docs/coord-bootstrap.md). Recommandation : confirmer les chemins de repli. Impact : faible.
3. Contexte : aucun ACK COORD1 présent dans docs/phase1-coord-log.md au moment de l'enregistrement. Recommandation : poursuivre l'audit lecture seule sans attendre (conforme au protocole). Impact : mission non validée tant que l'ACK n'arrive pas.

## Prochaine action sûre
- Lecture de docs/coord-tasks.md, prise de la première tâche A_FAIRE non verrouillée, audit P1 lecture seule.

## Audit P1 — src/app/api/licence/verifier/route.ts (tâche de repli, lecture seule)

### Périmètre
- Fichier audité (unique, 44 lignes) : `src/app/api/licence/verifier/route.ts` (GET unique).
- Lus en contexte uniquement (aucune autre route lue) : `src/db/schema.ts` (tables `abonnements` L128-145, `optionsAbonnement` L156-169), `src/lib/registre-cache.ts` (appelant), `src/lib/validation.ts` (schéma jumeau L515-534), `src/lib/autorisation.ts` (L255-329), `src/proxy.ts` (middleware Next 16, exemption de session), `src/db/index.ts` (proxy DB paresseux), `drizzle/*.sql` (contraintes), `docs/coord-tasks.md`.
- Interdits respectés : lecture seule, zéro écriture hors ce rapport, aucun commit, aucune commande npm, zones RGPD/GED (T-004) et Lot30 (T-005) non touchées.

### Méthode
- Lecture intégrale du fichier cible, puis traçage des imports et de l'appelant (`creerVerificateurRegistre`) pour évaluer la chaîne d'authentification réelle, la validation d'entrée, les colonnes retournées, le comportement d'erreur et le repli D13.
- Vérification du filet global : `src/proxy.ts` (middleware, `config.matcher` L104-106) et de l'absence de rate limiting (grep `rate.?limit|limiteAppels|throttle` insensible à la casse sur `src/` → **0 correspondance**).
- Recherche d'une contrainte unique sur `abonnements.client_id` (schéma + `drizzle/0000_neat_darkstar.sql`).
- Aucune exécution, aucun test lancé, aucun fichier modifié.

### Constats

**1. P1 — Aucune authentification de l'appelant : IDOR / fuite d'informations d'abonnement.**
- Preuve (route.ts L12) : `const clientId = request.nextUrl.searchParams.get("clientId");` — seule « validation » du fichier (L14-19 ne teste que la présence : `if (!clientId) { ... 400 }`). Aucune clé partagée, signature, jeton Bearer ni contrôle d'IP/origine dans tout le fichier.
- Preuve (proxy.ts L16) : `"/api/licence/verifier",` figure dans `CHEMINS_PUBLICS`, donc `NextResponse.next()` sans session (proxy.ts L73-75) : le middleware saute explicitement le contrôle de session pour ce chemin.
- Preuve du standard attendu : les voisines compensent par une auth *dans la route* — proxy.ts L17-18 `// Appels serveur à serveur, authentifiés par clé partagée plutôt que par` / `// session utilisateur (cf. la route elle-même).` (brevo), L20 `// appelé par Stripe, authentifié par signature`, L55-57 `// client (clientId vérifié dans la route elle-même), même principe que` / `// /api/licence/verifier et /api/brevo/reserver-envoi ci-dessus.` — ce dernier commentaire **prétend** un contrôle « clientId vérifié dans la route » ; or la route ne fait qu'un lookup : la présence du paramètre ≠ preuve que l'appelant est ce client.
- Preuve côté appelant (registre-cache.ts L28-31) : `const reponse = await fetch(\`${urlRegistre}/api/licence/verifier?clientId=${encodeURIComponent(clientId)}\`, { signal: AbortSignal.timeout(3000) });` — **aucun en-tête d'authentification** n'est envoyé : le protocole actuel ne prévoit aucun secret, donc tout correctif devra toucher les deux côtés.
- Impact : depuis n'importe quel hôte atteignant le registre (exposé via Traefik, cf. AGENTS.md), `GET /api/licence/verifier?clientId=<uuid>` renvoie L38-43 `statut`, `palier`, `dateFin`, `options` de n'importe quel client du registre : statut d'abonnement, palier commercial, date de fin et options payantes (carte d'identité commerciale concurrentielle/ciblage). Les UUID ne sont pas devinables, mais tout `clientId` fuité (log, URL de debug, ticket support, conteneur compromis) est directement exploitable, sans quota ni trace.
- Sévérité : **P1**.

**2. P2 — Validation d'entrée absente (pas de zod, pas de contrôle uuid).**
- Preuve (route.ts L12-19) : aucun appel à `validerCorps` ni schéma zod ; seul test : `if (!clientId)` → `{ error: "clientId manquant" }` (400). Le paramètre est utilisé brut dans `eq(abonnements.clientId, clientId)` (route.ts L24).
- Preuve du standard projet (validation.ts L527-531) : `// Appel serveur à serveur depuis le conteneur d'un client (même principe` / `// que /api/licence/verifier, D13) : identifié par son clientId` puis `clientId: z.string().uuid("clientId requis"),` — le schéma « même principe » valide en uuid, la route licence ne le fait pas.
- Impact : un `clientId` non-UUID déclenche une exception Postgres (`invalid input syntax for type uuid`) remontée sans garde → 500 (cf. constat 4), et le 500 se distingue du 404 → oracle supplémentaire. Pas d'injection SQL (drizzle lie les paramètres), d'où P2 et non P1.
- Sévérité : **P2**.

**3. P2 — Aucun rate limiting / contrôle d'abuse sur un endpoint public non authentifié.**
- Preuve : grep insensible à la casse `rate.?limit|limiteAppels|throttle` sur `src/` → **0 correspondance** ; `src/proxy.ts` (middleware global, matcher L104-106) n'applique aucun throttling ; la route n'a aucune logique de quota.
- Preuve de coût : chaque requête déclenche **deux** requêtes SQL (route.ts L21-25 sur `abonnements`, L31-36 sur `optionsAbonnement`) sans authentification préalable → cible gratuite pour énumération, fuzzing de `clientId` ou épuisement DB (DoS léger amplifié côté registre unique hébergeant tous les clients).
- Sévérité : **P2**.

**4. P2 — Gestion d'erreurs : aucun filet serveur (try/catch), 500 sur panne DB.**
- Preuve (route.ts L21-36) : deux `await db.select()` sans `try/catch` ni `NextResponse` de repli. `src/db/index.ts` L16-18 `throw new Error("DATABASE_URL n'est pas défini");` et toute erreur Postgres remontent non interceptées.
- En production, Next.js renvoie un 500 générique (pas de stacktrace/SQL au client) ; en dev/staging exposé, l'overlay affiche message + pile → fuite d'information. Le corps `{ error }` conventionnel n'est jamais produit sur ce chemin.
- D13 côté client : repli propre **confirmé** — registre-cache.ts L32 `if (!reponse.ok) return undefined;`, L35-37 `} catch { return undefined; }`, L30 timeout 3 s, L53 `return dernierResultat ?? process.env[repliEnvVar] === "true";` → 404/500/timeout dégradent silencieusement vers la dernière valeur connue ou la variable locale. Aucune fuite de `REGISTRE_URL` (variable serveur, jamais serialisée dans une réponse).
- Sévérité : **P2** (dev/staging) — comportement prod : **P3**.

**5. P2 — Oracle d'existence : 404 vs 200 cartographie les clients abonnés.**
- Preuve (route.ts L27-29) : `if (!abonnement) { return NextResponse.json({ statut: "introuvable" }, { status: 404 }); }` face au 200 de L38-43. Un appelant non authentifié distingue « client avec abonnement connu » (200) de « UUID sans abonnement » (404) et d'« UUID malformé » (500, cf. constat 2) : carte des clients du registre, y compris l'existence d'une souscription. Couplé au constat 1 (aucune auth).
- Sévérité : **P2** (couplé au P1, standalone : P3 car UUID difficilement énumérable).

**6. P3 — Exposition de données : réponse limitée, mais `select()` complet.**
- Réponse réelle (route.ts L38-43) : `statut`, `palier`, `dateFin`, `options` (noms d'options uniquement). **Non exposés** : `prixMensuel` (schema.ts L164), emails (absents de ces tables), clés API, `plafondTicketsSavNegocie` (schema.ts L144), `id`, `cycleFacturation`, `dateDebut`, `miseAJourAutomatique`.
- Fragilité (route.ts L21-23) : `db.select()` sans liste de colonnes charge **toutes** les colonnes de `abonnements`, dont le montant négocié confidentiel `plafond_tickets_sav_negocie` (schema.ts L141-144 « Forfait SAV négocié individuellement ») — non sérialisé aujourd'hui, mais tout futur `NextResponse.json({ ...abonnement })` exposerait d'un trait les montants. La sensibilité fonctionnelle des 4 champs exposés (statut/palier/dateFin) est couverte par le constat 1.
- Sévérité : **P3** (convention de sélection à expliciter).

**7. P3 — Conformité MATRICE : exemption du proxy non documentée dans la route.**
- La convention AGENTS.md (chaque route commence par `verifierDroit(...)`) est ici inapplicable en l'état : `verifierDroit` (autorisation.ts L264-280) exige une session cookie — `const session = obtenirSession(request);` puis `if (!session) { ... 401 }` — or l'appelant est un serveur sans cookie (registre-cache.ts L28-31). `verifierDroitApiPublique` (L310-329) exigerait un jeton Bearer Ed25519 que l'appelant ne possède pas. L'exemption dans `CHEMINS_PUBLICS` (proxy.ts L16) est donc fonctionnellement inévitable…
- …mais elle n'est **compensée par aucun contrôle dans la route** (contrairement aux commentaires proxy L17-18/L20/L55-57 qui invoquent clé partagée ou signature « cf. la route elle-même »), et aucun commentaire dans `route.ts` (L1-10) ne documente cette exemption. La non-conformité réelle est donc le constat 1 ; ici le défaut est documentaire.
- Sévérité : **P3** (documentation), à clôturer avec le correctif du constat 1.

**8. P3 — Absence de `Cache-Control` et `limit(1)` sans tri sur une table sans unique.**
- Preuve (route.ts L38-43) : aucune en-tête `Cache-Control: no-store` sur une réponse d'état d'abonnement → un cache intermédiaire (CDN, proxy) pourrait figer statut/palier/dateFin.
- Preuve (route.ts L21-25) : `const [abonnement] = await db.select()...limit(1);` sans `orderBy`, alors que `abonnements` n'a **aucune contrainte unique sur `client_id`** (schema.ts L128-145 sans callback d'index ; `drizzle/0000_neat_darkstar.sql` L227 : FK seule) → en cas de doublon, la ligne retournée est indéterminée.
- Sévérité : **P3**.

### Synthèse
- **P1 unique mais déterminant** : l'exemption de session (`proxy.ts` L16) n'est compensée par aucun secret dans la route — n'importe qui peut lire statut, palier, date de fin et options de n'importe quel client du registre (IDOR), alors que les routes sœures invoquent clé/signature.
- **Deux P2 structurels** : aucune validation zod/uuid du `clientId` (500 sur valeur malformée, contre-exemple `validation.ts` L531) et aucun rate limiting (grep 0 correspondance) sur un endpoint public à 2 requêtes SQL par appel — à corriger ensemble avec l'auth (les deux côtés, route + `registre-cache.ts` L28-31, doivent changer).
- **D13 tient côté client** : 404/500/timeout sont avalés par `registre-cache.ts` (L32/L35/L53) avec repli silencieux ; le reste est du P3 (sélection `select()` complète, pas de `no-store`, `limit(1)` sans tri, exemption non documentée). Aucun code modifié : correctif soumis à GO COORD1.

## Questions pour COORD1
4. Contexte : audit P1 identifie un IDOR P1 (route sans auth, `proxy.ts` L16 exemptée, appelant sans en-tête `registre-cache.ts` L28-31). Options : (a) GO correctif P1 — secret partagé serveur→serveur (clé `LICENCE_*` en header, type HMAC sur `clientId` + timestamp) implémenté des deux côtés + zod `uuid` + `Cache-Control: no-store`, (b) reporter le fix. Recommandation : (a), impact : modifie `route.ts` + `registre-cache.ts` (hors périmètre de cette mission, lecture seule). En attente : aucun code touché.
5. Contexte : `docs/coord-tasks.md` ne contient aucune tâche d'audit à fichier cible (T-015→T-018 restent `A_FAIRE` mais sont hors périmètre : migration, tests d'intégration, perf, UAT) → audit de repli sur le fichier unique fourni. Recommandation : valider ce repli et, si souhaité, créer une tâche T-019 dédiée au fix P1 du constat 1. Impact : faible (aucune écriture dans la file faite ici).
6. Contexte : aucun ACK COORD1 en réponse aux questions 1-3 (toujours en attente). Recommandation : traiter d'abord la question 4 (seul point bloquant pour toute évolution). Impact : mission close sur rapport si GO refusé.

## État
- **0 tâche A_FAIRE** au sens audit/périmètre fichier dans `docs/coord-tasks.md` (les 4 tâches encore `A_FAIRE` — T-015 migration, T-016 tests d'intégration, T-017 perf, T-018 UAT — sont hors périmètre audit, sans fichier cible) → **audit de repli effectué**.
- **Aucun lock posé** (lecture seule : règle « lock avant EN_COURS » inapplicable, aucun fichier modifié hors ce rapport, aucun commit).
- **Statut mission : en attente ACK COORD1.**
- Fichiers lus (lecture seule) : `src/app/api/licence/verifier/route.ts`, `src/db/schema.ts`, `src/db/index.ts`, `src/lib/registre-cache.ts`, `src/lib/validation.ts`, `src/lib/autorisation.ts`, `src/proxy.ts`, `drizzle/0000_neat_darkstar.sql`, `docs/coord-tasks.md`.

## Audit P1 — src/app/api/stripe/webhook/route.ts (repli session 2, lecture seule)

### Périmètre
- Fichier cible (unique, 231 lignes, 4 types d'événements traités) : `src/app/api/stripe/webhook/route.ts` (POST unique).
- Contexte lu uniquement si besoin, aucun autre fichier de route : `.env.example` L66-78 (`STRIPE_WEBHOOK_SECRET` L75), `src/lib/stripe.ts` (21 l., `obtenirStripe` lazy), `src/db/schema.ts` L420-438 (`revenusAuteursModules`), `src/proxy.ts` L8-21/L73 (extrait `CHEMINS_PUBLICS`), `src/db/schema-metier` non lu (tables référencées via imports de la route).
- Interdits respectés : lecture seule, zéro écriture hors ce rapport, aucun commit, aucune commande npm, aucun lock posé, zones RGPD/GED (T-004) et Lot30 non touchées.

### Méthode
- Lecture intégrale du fichier, puis traçage des trois fonctions de traitement (`demarrerAbonnementsModule` L25-77, `enregistrerRevenuFacture` L82-114, `resilierAbonnementsModule` L118-123) pour évaluer signature, idempotence, transactionnalité et effets monétaires.
- Vérifications ciblées : (a) présence et nature de la vérification de signature (L135-170), (b) repli si `STRIPE_WEBHOOK_SECRET` absent (L135-141 + `.env.example` L74-75 + `stripe.ts` L12-17), (c) contrainte unique éventuelle sur `revenus_auteurs_modules` (schema.ts L426-438 : PK `id` seule, aucun index unique, aucune colonne `stripeInvoiceId`), (d) rate limiting : grep insensible `rate.?limit|limiteAppels|throttle` sur `src/` → 10 correspondances toutes dans `src/scripts/ack-monitor.ts` (script externe, hors runtime des routes) → **0 dans le runtime applicatif**, (e) exposition publique : `proxy.ts` L21 `"/api/stripe/webhook",` dans `CHEMINS_PUBLICS` → L73 `NextResponse.next()` sans session.
- Aucune exécution, aucun test, aucun fichier modifié.

### Constats

**1. P1 — Idempotence absente sur `invoice.paid` : doublons de revenus auteurs (intégrité monétaire).**
- Preuve (route.ts L216-223) : aucun test de `evenement.id` ni de `invoice.id` — la seule branche est `if (evenement.type === "invoice.paid")` puis appel direct à `enregistrerRevenuFacture`.
- Preuve (route.ts L106-112) : `await db.insert(revenusAuteursModules).values({ ... })` sans `onConflictDoNothing`, sans table de déduplication, dans une boucle L100-113 **sans transaction**.
- Preuve schéma (schema.ts L426-438) : `revenus_auteurs_modules` n'a que `id` en PK — **aucune contrainte unique** (`commande_id`, `module_id`) ni colonne d'identifiant de facture Stripe, contrairement à l'intention écrite schema.ts L423-424 : `// Une ligne par facture Stripe encaissée ... pas par abonnement`.
- Mécanisme réaliste : Stripe livre en *at-least-once* ; tout 500 après le constat 4 (échec DB en cours de boucle) fait réinsérer les lignes déjà posées → lignes dupliquées → sur-comptabilité du revenu auteur et risque de double reversement (colonna `verse` L435, défaut `false`).
- Sévérité : **P1** (impact financier direct, aucune détection automatique).

**2. P1 — Démarrage d'abonnement non transactionnel : client payé jamais servi, non réparable par rejeu.**
- Preuve (route.ts L38-47) : transition atomique correcte `set({ statut: "payee", ... }).where(and(eq(id), ne(statut, "payee")))` → `if (!commandePayee) return;` (L48) — bon garde-fou anti double-traitement.
- Preuve (route.ts L50-76) : **ensuite**, hors transaction : `select` des lignes (L50-56) puis boucle d'`insert`/`onConflictDoUpdate` d'`abonnementsModules` (L58-76). Si le processus échoue entre L47 et la fin de la boucle, le rejeu Stripe retombe sur L44 `ne(commandesModules.statut, "payee")` → 0 ligne → L48 `return;` → **les abonnements ne seront jamais créés, aucun rejeu ne répare l'état**.
- Cohérence rompue : la commande reste `"payee"` et `enregistrerRevenuFacture` trouve la commande (L83-88, via `stripeSubscriptionId` écrit par L40) → le revenu auteur est bien constaté **alors que l'accès aux modules n'est jamais activé** → service encaissé non livré, réconciliation manuelle obligatoire.
- Sévérité : **P1** (fenêtre étroite mais irréversible ; plus haut impact du fichier avec le constat 1).

**3. P2 — Repli `STRIPE_WEBHOOK_SECRET` absent : fail-closed correct (pas de contournement), mais 500 et comportement non documenté.**
- Preuve (route.ts L135-141) : tout en tête du handler, avant lecture du corps — `const cleWebhook = process.env.STRIPE_WEBHOOK_SECRET; if (!cleWebhook) { return NextResponse.json({ error: "STRIPE_WEBHOOK_SECRET n'est pas défini" }, { status: 500 }); }`. **Aucune acceptation en clair** : sans secret, `constructEvent` (L154) n'est jamais appelé et toute requête est rejetée → pas de contournement de l'authentification. Pas de levée d'exception : réponse JSON conventionnelle `{ error }`, aucun stacktrace → dégradation « propre » au sens AGENTS.md.
- Nuance (route.ts L143-150) : en-tête `stripe-signature` manquant → 400 ; signature invalide → 400 `StripeSignatureVerificationError` (L160-165) ; toute autre erreur de `constructEvent` → 500 générique `{ error: "Erreur webhook Stripe" }` (L166-169) — y compris le `throw` de `stripe.ts` L16 si `STRIPE_SECRET_KEY` absent (appel L154 dans le `try`) : interception correcte, aucun fuite.
- Lacune documentaire : `.env.example` L74-75 (`# Uniquement sur le registre/conteneur recevant les webhooks Stripe.`) ne décrit **pas** le repli 500, et aucun commentaire dans la route (L130-133) ne l'explicit non plus. Conséquence opérationnelle : un 500 permanent fait réessayer Stripe avec backoff puis **désactiver l'endpoint** (~3 jours d'échecs) — le secret devra être posé *et* l'endpoint réactivé côté Stripe ; c'est le prix du fail-closed et il doit être documenté.
- Sévérité : **P2** (sécurité correcte ; documentation/comportement Stripe à expliciter).

**4. P2 — Aucun try/catch sur le traitement post-vérification : 500 « nu » + amplification des rejeux (et donc des constats 1-2).**
- Preuve (route.ts L172-228) : les trois blocs de traitement (`db.update` L177-180, L191-199 ; `demarrerAbonnementsModule` L208 ; `enregistrerRevenuFacture` L221 ; `resilierAbonnementsModule` L227) sont **sans filet** : toute erreur DB remonte au runtime Next.
- En production : 500 générique (pas de stacktrace/SQL côté client, pas de corps `{ error }` conventionnel) ; en dev/staging exposé : overlay avec message + pile → fuite d'information. Aucun `catch` ne consigne l'erreur (ni ici ni dans le `catch` L159-169, qui renvoie le message sans `console.error`) → zéro télémétrie sur un échec de paiement.
- Effet domino : 500 → Stripe rejeue l'événement → rejoue `invoice.paid` déjà partiellement inscrit (constat 1) ou frappe le `return` de L48 (constat 2) : la mauvaise gestion d'erreur **active** les deux écarts monétaires.
- Sévérité : **P2**.

**5. P2 — Aucun contrôle `payment_status` ni gestion des événements de refus/remboursement.**
- Preuve (route.ts L172-210) : `checkout.session.completed` est traité sans tester `session.payment_status === "paid"` — avec les méthodes de paiement asynchrones (virement/SEPA/boletto), la session est « complétée » avant encaissement : cotisation marquée payée (L191-199) et page publique prolongée (L177-180) à tort si le paiement échoue ensuite.
- Preuve (fichier entier) : seuls `checkout.session.completed` (L172), `invoice.paid` (L216) et `customer.subscription.deleted` (L225) sont traités. **Absent** : `checkout.session.async_payment_failed`, `invoice.payment_failed`, `charge.refunded`, `charge.disputed` → après remboursement ou chargeback, les lignes de revenu (L106-112) et les abonnements actifs (L67-75) restent en place → écart comptable, reversements d'auteur sur encaissements annulés.
- Point positif associé : la cotisation est protégée contre les rejeux par `isNull(cotisations.datePaiement)` (L197) — le pattern d'idempotence existe dans le fichier, il est simplement incomplet.
- Sévérité : **P2**.

**6. P2 — Aucun rate limiting ni limite de taille de corps avant vérification de signature.**
- Preuve : grep `rate.?limit|limiteAppels|throttle` sur `src/` → 0 correspondance dans le runtime (10 hits, tous `src/scripts/ack-monitor.ts`, script de monitoring externe) ; `proxy.ts` L21 expose le chemin publiquement (L73, sans session) sans throttling.
- Preuve (route.ts L143-144) : `const corps = await request.text();` lit le corps **entier avant** la vérification de signature (L154), sans taille maximale imposée par la route → un POST anonyme peut forcer lecture + allocation mémoire d'un corps illimité (DoS léger) ; le coût HMAC ensuite est négligeable. Un allowlist IP n'est pas praticable (Stripe sans IP fixe — conforme à la mission), d'où la piste taille max + quota global.
- Sévérité : **P2** (DoS léger sur endpoint public) — la signature reste, elle, un authentificateur solide.

**7. P3 — Rejeu de `checkout.session.completed` prolonge indûment la page publique.**
- Preuve (route.ts L176-181) : `update(pagesPubliques).set({ expireLe: calculerExpiration(joursValiditePages()) })` sans condition ni dédup (`event.id`) → chaque rejeu Stripe recalcule l'expiration **à partir de maintenant** → prolongation supplémentaire non voulue (bornée au nombre de rejeux). Comparaison interne : la cotisation utilise le garde `isNull` (L197), la commande le garde `ne(statut)` (L44) — seul ce chemin est sans garde.
- Sévérité : **P3**.

**8. P3 — Zéro journalisation : pas de fuite, mais aucun audit trail de paiement.**
- Preuve : aucun `console.*`, aucun logger dans les 231 lignes → **pas de fuite de données sensibles** (emails, montants, clés : rien n'est loggé — mission point 6 : conforme), mais aussi aucune trace des événements reçus/traités/rejetés, et le `catch` L159-169 avale l'erreur sans la consigner. Sur un webhook monétaire, l'absence totale de trace empêche tout diagnostic d'écart (couplé aux constats 1-2-4).
- Sévérité : **P3** (observabilité) — à corriger avec un log structuré sans PII ni secret (type d'événement, `event.id`, statut).

**9. P3 — Payload non validé par zod, casts `as`, env non validée — mais montants jamais lus du payload.**
- Preuve (route.ts L173, L217, L226) : `as Stripe.Checkout.Session` / `as Stripe.Invoice` / `as Stripe.Subscription` sans schéma ; convention `validerCorps` (validation.ts) littéralement inapplicable — le corps est **signé** par Stripe (L154), pas édité par un client : acceptable, mais tout écart de schéma Stripe déclencherait le 500 du constat 4.
- Point fort : **aucun montant ni devise n'est lu du payload** — les calculs proviennent des lignes de commande en DB (L53, L91-105 : `montantAuteur = prixUnitaireCentimes × 70 %`) → falsification impossible via le corps de l'événement.
- Preuve (route.ts L125-128) : `joursValiditePages()` fait `Number(valeur)` sans validation de `PAGES_PUBLIQUES_EXPIRATION_JOURS` → `NaN` possible si l'env est corrompu, propagé à `expireLe`.
- Sévérité : **P3**.

### Synthèse
- **Authentification : solide, fail-closed** — signature Stripe vérifiée via `constructEvent` (L154, comparaison à temps constant côté librairie), 400 si en-tête absent/invalide, et surtout **rejet total si `STRIPE_WEBHOOK_SECRET` est absent** (L135-141, avant toute lecture de corps) : aucun contournement possible, aucun throw, corps `{ error }` propre ; reste à documenter le 500 + désactivation d'endpoint côté Stripe (P2 documentaire).
- **Le risque réel est monétaire, pas d'authentification** : idempotence incomplète sur `invoice.paid` (aucune dédup, table `revenus_auteurs_modules` sans unique, constat 1) et transition `payee` non transactionnelle non réparable par rejeu (constat 2) → sur-comptabilité/reversement double d'un côté, abonnements payés jamais activés de l'autre — les deux amplifiés par l'absence de try/catch (constat 4).
- **Manques structurels** : aucun gestion des refus/remboursements/paiements asynchrones (constat 5), aucun rate limit ni limite de corps avant vérification (constat 6), zéro log (constat 8) ; quelques bonnes pratiques déjà en place (garde `ne(statut)` L44, garde `isNull` L197, montants issus de la DB). **0 fichier modifié** : correctifs soumis à GO COORD1.

## Questions pour COORD1
9. Contexte : 0 tâche `A_FAIRE` au moment de cette reprise (T-017/T-018 clôturées entre les lectures, T-016 passée `EN_COURS` par 0zyw) → audit de repli effectué sur `src/app/api/stripe/webhook/route.ts` (lecture seule, 2 constats P1 d'idempotence monétaire). Recommandation : **insérer une tâche `A_FAIRE` de fix** pour les constats 1-2 (+4 en synergie) si GO. Impact : **aucun code avant GO**. Anomalie de lock en parallèle : **T-004 `BLOQUE` sans fichier lock**, alors que **T-018 `FAIT` conserve un lock encore actif** (`lock-t018-uat.md`) — règle « aucun lock actif sur une tâche terminée » violée → recommandation : **libération du lock T-018 par COORD1** et création/regroupement des locks manquants.

## État session 2
- Reprise session 2 (session 1 close sur rapport) : nouveau cycle de lecture → écriture sur le même rapport.
- Gate RAM : **6 554 824 KB** (> 2 500 000) → mode parallèle maintenu.
- ACK COORD1 : **toujours absent — 0 ligne ACK** dans le rapport (questions 1-3, 4-6 et 9 toujours en attente).
- File de tâches : **0 tâche `A_FAIRE`** au moment de la reprise (T-017/T-018 clôturées entre lectures, T-016 `EN_COURS` par 0zyw) → **ce repli** = audit P1 lecture seule de `src/app/api/stripe/webhook/route.ts`.
- Aucun lock posé (lecture seule), aucun fichier modifié hors ce rapport, **aucun commit**, aucune commande npm.
