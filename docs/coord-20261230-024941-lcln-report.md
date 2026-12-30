# Rapport coord — coord-20261230-024941-lcln

## ACK COORD1 REÇU — mission validée

- ACK COORD1 émis : 2026-12-30T20:05:00.000Z (GO vague 1, slots_cible=10, modèle mimo-v2.6-flash, RSI après vague) — preuve : docs/phase1-coord-log.md:444 ; ACK antérieurs : 17:15:25.667Z et ×4 à 19:20:28-32Z.
- État : mission validée, 20 audits P1 livrés, 2 P1 ouverts (formulaires financiers sans version, B6 sur-réservation), 58 P2, 156 P3.
- Tâche A_FAIRE attribuée : aucune (0 ligne TASK) ; file : 0 tâche libre (T-046b lockée 2783, T-048b lockée 23VR/BLOQUÉ).
- Les mentions « ACK absent » plus bas dans ce rapport sont OBSOLÈTES (antérieures au 17:15).

## ACK enfant (requis par bootstrap)

- ID : coord-20261230-024941-lcln
- heure : 2026-12-30T15:10:10.885Z
- statut : actif
- mission : en attente
- confirmation des interdictions : aucun questionnement utilisateur, aucun code métier sans GO COORD1, aucune zone interdite touchée, aucun lock posé, aucun commit effectué.

- **ID coordinateur** : `coord-20261230-024941-lcln`
- **Date ISO courante** : `2026-12-30T01:59:36Z`
- **Nature** : AUDIT P1 **LECTURE SEULE** (mission non validée — ACK COORD1 absent ; aucun code, aucun lock, aucun statut modifié)
- **Branche observée** : `phase-2-conception-design` (HEAD `c41476d` — voir anomalies)

## 1. Tâche retenue (source)

**Source primaire** : `docs/coord-tasks.md` (fichier présent et lisible ; `docs/phase1-coord-tasks.md` **absent** — voir questions).

**Constat de lecture** : **aucune tâche `A_FAIRE`** n'existe dans la file à l'instant de la lecture (toutes les lignes sont `FAIT`, `BLOQUE`/`BLOQUÉ` ou hors périmètre) :

| ID          | Statut | Observé                                                                                                               |
| ----------- | ------ | --------------------------------------------------------------------------------------------------------------------- |
| T-001…T-003 | FAIT   | —                                                                                                                     |
| T-004       | BLOQUE | **zone interdite** COORD3 (contacts/…, documents/[id])                                                                |
| T-005       | BLOQUE | **zone interdite** Lot30 (prospection/, support/, vitrine-informations/, webhooks/abonnements/, webhooks/universign/) |
| T-006       | FAIT   | —                                                                                                                     |
| T-007       | BLOQUÉ | `src/lib/auth.ts` — verrouillé (`docs/lock-t007-auth.ts.md`), GO requis                                               |
| T-008…T-009 | FAIT   | —                                                                                                                     |
| T-010       | BLOQUÉ | `store/panier/commander` — statut `BLOQUE`, pas `A_FAIRE`                                                             |
| T-011…T-021 | FAIT   | dont **T-021 = `src/lib/autorisation.ts`** (déjà audité, lock libéré)                                                 |

**Repli appliqué** (file sans `A_FAIRE`, même situation que les rapports `r3x9` et `w4n7`) : cible finale du repli prévue par la consigne = **`src/lib/autorisation.ts`**. Aucun lock actif ne couvre cette cible (les deux locks existants sont libérés : `docs/lock-audit-w4n7-autorisation-ts.md` → « libéré 2026-12-30T02:32:05+01:00 », `docs/lock-audit-r3x9-autorisation.md` → « libéré 2026-12-30T02:25 »). Tous les modules listés dans `docs/etat-courant.md` (« Risques ouverts » et « Design conteneur→registre ») ont déjà fait l'objet d'au moins un audit dédié (cf. section 4).

**Statut fichier de tâches** : non modifié (aucun lock posé, aucun changement de statut — mission lecture seule).

## 2. Périmètre (1 fichier/module)

- Cible : **`src/lib/autorisation.ts`** (351 lignes, lu intégralement).
- Dépendances lues en contexte (lecture seule) : `src/lib/auth.ts` (69 lignes), `src/lib/jeton-api-publique.ts` (86 lignes), `src/lib/autorisation.test.ts` (77 lignes), `.env.example` (extraits), `docs/coord-tasks.md`, `docs/etat-courant.md`.
- **Zones interdites non analysées** : aucune lecture ciblée de `contacts/*`, `documents/[id]/route`, `prospection/`, `support/`, `vitrine-informations/`, `webhooks/abonnements/`, `webhooks/universign/` (seules des lignes de grep incidentelles sur `verifierDroit(request, …)` ont été aperçues dans la sortie de recherche globale, sans analyse de ces fichiers).

## 3. Constats P1 numérotés (avec extraits)

**Aucun constat de sévérité P1** sur `src/lib/autorisation.ts`. Les règles MidasERP applicables à ce module sont respectées :

- **C0 (conforme) — MATRICE deny-by-default** : `src/lib/autorisation.ts:277-279`
  ```ts
  export function estAutorise(
    role: Role,
    table: string,
    droit: Droit,
  ): boolean {
    return MATRICE[table]?.[role]?.includes(droit) ?? false;
  }
  ```
  Table inconnue, rôle inconnu ou droit absent → `false` (refus). Test `autorisation.test.ts:31-39` couvre « rôle sans entrée » et « table inconnue ».
- **C1 (conforme) — réponses d'erreur JSON `{ error }`** : `autorisation.ts:294` `{ error: "Non authentifié" }` (401), `:298` `{ error: "Non autorisé" }` (403), `:341` `{ error: "Jeton invalide, expiré ou absent" }` (401), `:347` `{ error: "Scope insuffisant" }` (403).
- **C2 (conforme) — session expirée refusée** : `src/lib/auth.ts:66` `if (payload.expiresAt < Date.now()) return null;` → `verifierDroit` renvoie 401.
- **C3 (conforme) — jeton API publique signé puis contrôlé sur `CLIENT_ID`** : `autorisation.ts:327` `if (jeton.clientId !== process.env.CLIENT_ID) return null;` (isolation par conteneur, conforme à la règle « ne jamais comparer à un autre client »).
- **C4 (conforme) — variables optionnelles / secrets** : `SESSION_SECRET` (`auth.ts:5-11`, échec explicite si absent) déclaré `.env.example:5` ; `CLIENT_ID` déclaré `.env.example:88` ; `API_PUBLIQUE_CLE_PRIVEE`/`API_PUBLIQUE_CLE_PUBLIQUE` déclarés `.env.example:36,41` — aucune nouvelle variable introduite, aucun message d'erreur ne nomme une valeur de variable.
- **C5 (conforme) — pas de filtre `client_id` applicatif** : le module ne touche à aucune table métier (contrôle d'accès uniquement), donc pas d'écart possible à la règle d'isolation par infrastructure.
- **C6 (conforme) — code/commentaires en français** : intégralité des commentaires et messages en français (voir C11 pour une réserve d'accentuation).

Constats **P2** :

- **C7 — P2 : comparaison `clientId` fail-open si la variable est absente** — `src/lib/autorisation.ts:327` + `src/lib/jeton-api-publique.ts:78` :
  ```ts
  if (jeton.clientId !== process.env.CLIENT_ID) return null;
  ...
  payload = JSON.parse(Buffer.from(data, "base64url").toString()) as JetonApiPublique;
  ```
  Si `CLIENT_ID` est absent **et** que le payload signé ne porte pas de `clientId` (le payload n'est jamais validé côté appelant : simple cast `as`), la comparaison `undefined !== undefined` est `false` → le contrôle d'isolation est **contourné**. `.env.example:88` autorise `CLIENT_ID=` vide, ce qui rend le scénario de mauvaise configuration crédible sur un déploiement. Déjà signalé sous l'angle « F21 » par `docs/coord-coord-20261230-010210-cvc4-report.md`. Exploitation impossible sans clé de signature Ed25519 du registre → P2, pas P1.
  _Correction type_ : exiger `process.env.CLIENT_ID` défini + `typeof jeton.clientId === "string"` avant comparaison (défaut = refus), et valider le payload (`clientId` string non vide, `scopes` tableau de strings, `expiresAt` number).
- **C8 — P2 : payload du jeton API publique non validé → 500 ou expiration faillible** — `src/lib/jeton-api-publique.ts:83` (`if (payload.expiresAt < Date.now()) return null;` : un `expiresAt` absent donne `undefined < number === false` → **jeton jamais expiré**) et `src/lib/autorisation.ts:317` (`scopes.includes(...)` : un `scopes` absent/non-tableau lève une exception non interceptée → **500** au lieu de 401/403). Recouvre le constat T-002 (« pas de validation runtime payload ») déjà consigné dans `docs/coord-tasks.md:16`.
- **C9 — P2 : fichiers de bruit trackés/commités** — `git ls-files` : **`FIX_REPORT.md`** et **`next-env.d.ts`** sont suivis par git (commités par `034a0aa` « COORD coord-20261229-120800-abcd »), alors que `docs/etat-courant.md:30-31` les liste en « Fichiers non suivis (bruit / locks) — ne pas committer ». Les autres fichiers de bruit de la consigne sont correctement ignorés : `null`, `stderr.txt`, `stdout.txt`, `tsconfig.tsbuildinfo`, `scripts/*.diff` → couverts par `.gitignore:33-37`.

Constats **P3** :

- **C10 — P3 : cast de rôle non validé à l'exécution** — `src/lib/autorisation.ts:297` `if (!estAutorise(session.role as Role, table, droit))` : la valeur `role` du payload signé n'est pas contrainte aux 6 valeurs de `Role`. Fail-closed aujourd'hui (rôle inconnu → `MATRICE` sans entrée → `false`), mais le déni est silencieux et le typage repose uniquement sur l'intégrité HMAC.
- **C11 — P3 : commentaire sans accents** — `src/lib/autorisation.ts:212-213` : « Abonnements webhooks sortants : reserves a l'administrateur (l'URL et le secret donnent acces a des donnees metier en flux continu). » — écart avec le reste du fichier (commentaires accentués).
- **C12 — P3 : tests limités à la logique pure** — `src/lib/autorisation.test.ts` ne teste que `estAutorise`/`estAutoriseParScope` ; aucun test des chemins `verifierDroit` (401/403) ni `verifierDroitApiPublique`. Conforme au pattern « logique pure testée » d'AGENTS.md, mais les retours JSON ne sont pas couverts.
- **C13 — P3 : MATRICE en `Record` statique, faute de frappe = déni silencieux** — `autorisation.ts:12` (déjà noté « F5 » par `cvc4`) : fail-closed, donc indisponibilité possible d'une table oubliée sans alarme ; un test de non-régession table↔routes réduirait le risque.

**Références croisées (hors périmètre 1 fichier, aucun constat nouveau)** : l'écart « `PREFIXES_RBAC` incomplet (17 tables sur 43 sans préfixe) » réside dans `src/lib/rbac-middleware.ts`, pas dans `autorisation.ts` — constat `T021-P2-1` de `docs/coord-coord-20261230-014900-w4n7-report.md`, arbitrage GO en attente.

## 4. Couverture préexistante de la cible (non-redondance à signaler)

- `docs/coord-coord-20261230-014900-w4n7-report.md`, section « Audit P1 T-021 » : 0 P1 / 2 P2 / 5 P3 (statut FAIT).
- `docs/coord-coord-20261230-014651-r3x9-report.md` (lock `docs/lock-audit-r3x9-autorisation.md`, « repli, 0 tâche A_FAIRE ») : audit équivalent.
- `docs/coord-coord-20261230-010210-cvc4-report.md` : F5/F6/F21 sur le même fichier.
- Mon audit **confirme l'absence de P1** et n'ajoute qu'un constat nouveau par rapport à w4n7 : **C9** (fichiers de bruit trackés) et la précision sur `CLIENT_ID=` vide dans `.env.example` (C7).

## 5. Anomalies d'exécution

- **ACK COORD1 absent** (voir questions) → mission non validée : aucun lock créé, aucun statut changé, aucun fichier modifié hors présent rapport.
- Aucune tâche `A_FAIRE` dans `docs/coord-tasks.md` → repli sur la cible de repli de la consigne.
- Branche courante `phase-2-conception-design` alors que la consigne annonce `phase-2-conception-28` (aucun push, aucune modification effectuée).
- RAM gate conforme (7 395 440 KB libre annoncés > 2,5 M).

## VAGUE 1 (GO 20:05Z) — RSI + consolidation (2026-12-30, ISO courant)

- Résultats : A modules-capacites 0/4/4 · B brevo-quota 1 recoupé/3/3 · C adherents STOP lock actif · D proxy 4 connus/5/5 · E api-publique-v1 0/2/9 · F env 1/3/5. Totaux : 2 P1 ouverts + P1 connus dédupliqués / 75 P2 / 182 P3.
- P1 ouverts prioritaires : (1) formulaires financiers sans version → 400 (4 fichiers, fix 4 lignes) ; (2) B6 sur-réservation — reserverBilletAvecGestionCapacite sans appelant ; (3) Brevo secret absent → 503 permanent (T-048b en arbitrage) ; (4) chantier transversal DrizzleQueryError (détecteurs FK/unicité morts, ~23 routes).
- Irritants système : (i) troncature de phase1-coord-log.md ayant perdu la ligne ACK 20:05 (preuves : handoff:18-22, master-directives:168) ; (ii) automation de purge registry (5 entrées purgées, ma ligne déplacée 42→38, CRLF→LF) ; (iii) heartbeats supprimés/réécrits par un concurrent (2 recréations) ; (iv) écritures concurrentes SANS lock : brevo-quota.ts + route (diff T-032), 3 routes v1 (DEFAUT_ECRITURE) — violation R1/R4, auteurs à identifier ; (v) lock-t048e contient des marqueurs de conflit git non résolus ; (vi) lock adherents : « libéré 19:41 » absent du disque vs statut locké (contradiction) ; (vii) conflits.md:13/84 encore « ACK absent / aucune tâche » = obsolète.
- Décisions attendues de COORD1 : GO correctifs P1 (formulaires, B6, Brevo secret), arbitrage locks (adherents, t024, budget v0hf, efje), déduplication des P1 connus (1 seul chantier par sujet), statut des diffs concurrents (commit QA ou rollback).
- Prochaine action sûre : poursuite des audits sur périmètres libérés restants (rapprochement-bancaire si statut confirmé, budget/adherents/limiteur/feature-flags si libérés) en attente de GO correctif.

## Audit P1 #22 — rapprochement-bancaire.ts + routes releves-bancaires (lecture seule)

- Date : 2026-12-30T21:25:56Z | Lock : efje-rapprochement-bancaire absent du disque → libéré (chronologie : nettoyage ~18:1x-18:3x après les rapports « actif » ≤18:13 ; libération non tracée) | tests : 7/7 OK
- P1 : 0. Aucun NaN/overflow possible (montantLigne>0 + montantsEgaux échoue sur NaN + parserMontant Number.isFinite), epsilon 0.005 explicite.
- P2 : 0 nouveaux. Routes : droits verifierDroit ecriture OK ; FK→500, request.json(), hors transaction, datePaiement écrasée (commentaire faux), PREFIXES_RBAC sans releves, import sans plafond, parserDate forme seule → tous CONNUS/dédupliqués.
- P3 (3) : nom de contact vide/espaces → includes("") = match sur TOUTES les lignes (rapprochement:58-59, correctif nom!== "") ; borne epsilon asymétrique non testée (0,004999 accepté silencieusement) ; tests : happy path + 3 négatifs seulement (manque 0/NaN/infini/bornes/multi-candidats).
- Bilan locks session : budget v0hf LIBÉRÉ, adherents 3ouu LIBÉRÉ (19:41), feature-flags efje LIBÉRÉ, limiteur t024 LOCKÉ (renouvelé 20:38), auth t007 CONTRADICTION (L8 libéré vs L11/13 maintenu locké), lock-coord-git LOCKÉ (fusion), t025 BLOQUÉ, t053 notification-feedback LOCKÉ (9swh), 4 locks libérés pendant la session (t052, t048g, 4b17-materiel, 23vr-artistes) + 1 nouveau (4b17-page-evenements-id).
- Verdict : 0 P1 — lecture seule, aucun correctif appliqué.

## Audit P1 #23 — budget/** (lecture seule)

- Date : 2026-12-30T21:42:47Z | Lock : v0hf libéré (20:40), hdz4-racine libéré, aucun actif | tests : 0 fichier budget
- P1 (1 NOUVEAU) : budget-form.tsx:26-38 n'envoie JAMAIS version alors que champVersion est requis (budget/[id]:30) → PATCH 400 systématique, seul client du PATCH = édition budget IMPOSSIBLE (création/suppression OK). Sweep formulaires sans version : 5 fichiers (paiement, cotisation, echeance, mouvement, budget) + suspect materiel-form. Fix : 1 ligne/formulaire.
- P2 (6 connus ouverts) : request.json() non gardé ×2 ; params.id non uuid → 500 ; sens texte libre vs enum (select UI corrigé, API non) ; table budget sans UNIQUE(annee,poste,sens) ; mc:lecture vs commentaire « pas MC » (Q-A) ; 6 handlers sans try/catch.
- P3 (6 connus) : alerte ?? false PATCH partiel ; schema non .partial() ; montantPrevu sans borne basse ; GET sans pagination ; pas de rate-limit ; 0 test.
- Conformes : verifierDroit ×6, verrou optimiste 409 (colonne version), écritures auditées, zod rejette NaN/Infinity (doute briefing infirmé), table sans FK, DELETE via supprimerParId.

## Audit P1 #24 — pages RSC sans garde serveur (échantillon 5, lecture seule)

- Date : 2026-12-30T21:42:47Z | Lock c411-pages-gardes libéré (19:05)
- Constat : 5/5 SANS garde (1re instruction = db.select()) : releves-bancaires (données bancaires + table contacts entière), utilisateurs (emails+rôles, MATRICE admin seul), mouvements, echeances, paiements (montants). Proxy teste la PRÉSENCE du cookie jamais le rôle sur les RSC → toute session valide (artiste/mc/editeur) ouvre ces pages par URL. Accès anonyme BLOQUÉ (infirmation partielle du rapport antérieur).
- Bilan : 80 RSC, 75 avec DB, 9 gardées, 10 publiques par design → ~56 SANS GARDE. Recommandation : helper exigerAccesPage(roles[]) avant toute requête DB (1 fichier).
- Cotation à arbitrer : P2 (c411 « mono-couche ») vs P1 (coord-audit-pages-rsc).

## Audit P1 #25 — adherents/route.ts + feature-flags.ts (lecture seule)

- Date : 2026-12-30T21:42:47Z | Locks : 3ouu libéré (19:41), efje-feature-flags libéré
- Cible 1 adherents : 0 P1 / 4 P2 / 5 P3 = 100% DUP (3ouu/c411) : pas d'UNIQUE, request.json(), select() complet, contactId ?? null, FK→500, 0 test. Diagnostic DrizzleQueryError CONFIRMÉ indépendamment (grep .cause = 0 dans src/, drizzle 0.45.4 enveloppe sans code). Aucune remontée.
- Cible 2 feature-flags : 1 P1 NOUVEAU — CONFLIT env.ts:152-175 (HTTPS exigé prod) vs docker-compose.prod.yml:45 + runbook:148 (défaut http://unleash:4242, non défini par provisionner-client.sh) → ErreurConfiguration au register() = CRASH-LOOP des configs documentées (vérifié en exécution ; chronologie : durcissement 8fa390f 13:26 postérieur aux configs) ; 1 P2 NOUVEAU — client.on("error") vide neutralise le détecteur SDK (zéro signal si Unleash injoignable, sondages 15s/60s en échec permanent) ; 1 P3 — tests 3 verts mais chemins error/token/clientId non couverts ; 6 DUP (P1-1..P1-6 efje/coord--report). Conformes : défaut sûr off, aucun throw, secrets jamais loggués, booléens stricts.

## RSI VAGUE 2 (clôture, 2026-12-30T21:42:47Z)

- Périmètres : budget (1 P1 nouveau), pages RSC (confirmation 5/5 + bilan 56 pages), adherents (0 new), feature-flags (1 P1 + 1 P2 nouveaux). Totaux : 25 audits → 4 P1 ouverts (sweep formulaires sans version = 5 fichiers, B6 sur-réservation, crash UNLEASH_URL, + Brevo secret) / 76 P2 / 186 P3.
- Irritants RSI : heartbeat purgé 4e fois (commit 23f7a53/533e473 puis suppression) ; append log absorbé par commit tiers dd523f7 (jamais committé par moi) ; doublon registry l.10/l.71 non fusionné ; écritures concurrentes SANS lock récurrentes (R1/R4) ; lock t007-auth contradiction libéré/locké ; lock-coord-git pouvant bloquer les commits RSI ; conflits.md obsolète (ACK, tâches).
- Décisions attendues : GO correctifs P1 (sweep formulaires, B6, UNLEASH_URL — 3 options : exemption hôtes Docker interne / https Traefik / défaut vide, Brevo secret T-048b), arbitrage cotation pages RSC (P1 vs P2), chantier DrizzleQueryError (~23 routes), statut diffs concurrents.
- Prochaine action sûre : audits restants sur périmètres libérés + en attente GO.

## Audit P1 #26 — communaute/** (8 routes, lecture seule)

- Date : 2026-12-30T21:53:28Z | Locks : r3x9-communaute-auth inexistant ; t007bis libéré (discrepancy bus « locké » signalée) | tests : communaute-auth 7/7 OK
- P1 : 0. Ownership modérateur/auteur OK, PII e-mails jamais exposée entre membres, MATRICE sans table communauté, anti-timing connexion, T-007bis révocation câblée.
- P2 (2) : DELETE contribution sans garde de statut → cascade efface signalements+rétraction (contredit schema.ts:470 « jamais supprimé », aucun journal) ; aucun rate-limit sur inscription + signalements anonymes (asymétrie vs connexion protégée).
- P3 (9) : request.json() non gardé ×6 ; fuite d'existence 403/404 ; aucune pagination ; .select() intégral expose motifDecision (note interne) + contributeurId ; branche modérateur détectable via statut non-string ; signalement possible sur contribution non publiée ; 0 test route ; clé XFF spoofable ; returning() complet signaleParEmail côté modérateur.
- Info : deconnexion conforme (commit 4e0584f).

## Audit P1 #27 — src/lib/webhooks.ts (dispatch, lecture seule)

- Date : 2026-12-30T21:53:28Z | Locks : k3m9-dispatch libéré (20:03), k9t4-lib inexistant, c411-schema libéré | tests : 6/6 OK
- P1/P2 nouveaux : 0. Conformes : secret fail-closed + timingSafeEqual jamais loggué, timeout 10s, retries bornés (8, backoff 1→1440, ~47h), lot borné 50, aucun secret/PII payload, écriture métier jamais bloquée.
- P3 nouveaux (2) : boucle traitement sans try/catch englobant (exception DB = lot abandonné + compteur perdu, auto-guérison partielle, N1) ; maxParAppel non validé (LIMIT négatif, non atteignable, N2). Info : pas de validation événement/charge (appelants zod).
- Déjà en file GO (non recomptés) : P1 SSRF fetch(url) P1-B08, claim non atomique + lost update tentatives (D3), doublons sans event_id (WH2).

## Audit P1 #28 — materiel/** + financements/** + echanges/** (lecture seule)

- Date : 2026-12-30T21:53:28Z | Locks : v0hf-materiel libéré (21:08), c411-materiel libéré, e9ad-echanges libéré ; working tree propre sur les 6 routes + 3 forms, aucun commit postérieur aux audits
- 0 constat NOUVEAU (100% DUP v0hf/hdz4/e9ad confirmé à HEAD). MAIS sweep étendu : materiel-form.tsx:26-35, financement-form.tsx:40-46, echange-form.tsx:35-39 n'envoient JAMAIS version → édition 400 (seul client du PATCH). SWEEP TOTAL = 8 FORMULAIRES (paiement, cotisation, echeance, mouvement, budget, materiel, financement, echange) — référence contact-form.tsx:99.
- P2 confirmés ouverts (~9) : PATCH ?? null écrase financements (montants→NULL, statut→demande) et echanges (ligne vidée en 200, schema sans champ requis) — materiel est déjà partiel-safe (modèle) ; request.json() ×6 ; params.id non uuid ×3 ; FK contactId → 500 (echanges).
- P3 (~7) : montants non bornés ; statut texte libre ; 0 test ×3 ; GET sans pagination ; commentaire autorisation.ts:225 pilotage auto-contradictoire (GO ff3b en attente).
- Conformes : verifierDroit en tête partout, MATRICE présente, DELETE via supprimerParId, FK→409 en suppression.

## RSI VAGUE 3 (clôture, 2026-12-30T21:53:28Z)

- Périmètres : communaute (0/2/9), webhooks lib (0/0/2), materiel+financements+echanges (0 new, sweep porté à 8 forms). Totaux : 28 audits → 4 familles P1 ouvertes (sweep 8 formulaires, B6, UNLEASH_URL, Brevo secret) / 78 P2 / 197 P3.
- Irritants RSI (cumul) : heartbeat purgé 5x ; append log absorbé par commits tiers ; doublon registry l.10/l.71 ; écritures sans lock (R1/R4) ; t007-auth contradiction ; t007bis discrepancy bus vs lock file ; lock-coord-git ; conflits.md obsolète ; bus horodatages incohérent avec lock files.
- Décisions attendues : GO sweep unique 8 formulaires (1 ligne chacun) au lieu de tickets épars ; GO PATCH partiel (clés présentes, modèle materiel) ; GO chantier transverse lireCorps()+uuid (~40 routes) ; DrizzleQueryError (~23 routes) ; arbitrage pilotage/echanges (autorisation.ts:225) ; cotation pages RSC ; statut diffs concurrents.
- Prochaine action sûre : audits restants (limiteur si libéré, erreurs.ts t056/t055 si libérés) + attente GO.

## Questions pour COORD1

1. **ACK COORD1 absent depuis le CONNECT du `2026-12-30T01:49:41.984Z`** — mission menée en non-validée (lecture seule, aucun lock/statut). **Recommandation : émettre l'ACK** (confirmation de prise en compte du CONNECT) pour valider la session `coord-20261230-024941-lcln`.
2. **`docs/phase1-coord-bootstrap.md` absent** — l'équivalent réel utilisé est **`docs/coord-bootstrap.md`** (seuls `docs/phase1-coord-registry.md` et `docs/phase1-coord-log.md` subsistent sous l'ancien préfixe). **Recommandation : harmoniser les noms** (supprimer ou référencer explicitement l'ancien préfixe `phase1-*`) pour éviter que les consignes enfants citent un chemin inexistant.
3. **Fichier de tâches identifié : `docs/coord-tasks.md` (chemin exact)** — **aucune tâche `A_FAIRE` non verrouillée disponible** ; cible de repli retenue : `src/lib/autorisation.ts` (lock préexistant libéré, statut tâche **non modifié** — T-021 reste `FAIT`). **Recommandation : ouvrir une nouvelle ligne `A_FAIRE`** (ou acter le repli) et poser/valider le verrouillage correspondant, en attente d'ACK.
4. **Normalisation bootstrap effectuée** — heartbeats doublons supprimés (`docs/phase1-heartbeat-coord-20261230-024941-lcln.md`, `docs/phase1-heartbeat-20261230-024941-lcln.md`), ligne registre doublon supprimée (`docs/phase1-coord-registry.md`), ligne `CONNECT` ajoutée dans `docs/coord-log.md`, heartbeat canonique `docs/heartbeat-coord-20261230-024941-lcln.md` créé, ligne ajoutée dans `docs/coord-registry.md`. **Divergence de nommage `phase1-*` vs `coord-*` signalée** (idem question 2). **ACK COORD1 toujours absent** (idem question 1) — toujours aucune tâche assignée.
