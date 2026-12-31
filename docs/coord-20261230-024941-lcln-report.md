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

## Audit P1 #29 — limiteur-api-publique.ts + test (lecture seule)

- Date : 2026-12-30T22:17:33Z | Lock : t048e libéré (nettoyage RSI vague 3) ; jumeaux libérés | tests : 23/23 OK
- P1 : 0. Conformes : 429+retry-after, 431 avant consommation, 413 corps borné, conversion RFC 7807 avec retry-after, aucun console._, indépendant de limiteur.ts, 11/11 routes /api/public/_ équipées (POST DEFAUT_ECRITURE partout), bornes nombre mémoire MAX_CLES_DEBIT.
- P2 (1 dup confirmé + 1 nouveau) : A1 clé IP = 1re valeur XFF forgeable (limiteur-api-publique:117-124, aucune normalisation, 6 fichiers avec politiques divergentes : login, audit, brevo, universign, communaute — conflits #158/#178/#190 ouverts, sévérité selon topologie Traefik) ; A2 NOUVEAU : clés IP non bornées en longueur (16 Ko max) → 10000 clés ≈160 Mo + purge O(10000)/insertion en flood + éviction LRU purgeant les clés légitimes (reset de quota silencieux).
- P3 (2) : compteur clientId consommé même quand IP refusée (quota NAT épuisable à distance) ; lireCorpsJson (413/400) sans aucun test unitaire.
- Info : XFF non assaini (pas de src/middleware.ts).

## Audit P1 #30 — previsionnel-tresorerie.ts + test (lecture seule)

- Date : 2026-12-30T22:17:33Z | Lock : t041 libéré (18:07) | tests : 11/11 OK
- P1 : 0. Confirmé corrigé : normaliserSens appliqué projection + solde, sens hors-enum fail-closed, testé (T-041 Bug A clos) ; fenêtres UTC cohérentes, base max(0), taux null → 0.
- P2 (1 NOUVEAU) : B1 garde-fou 500 itérations sans contrôle de progression — (i) recurrence hors-enum EN BASE (colonne echeances.recurrence text SANS CHECK, défense uniquement applicative) = même date poussée ×500 → sorties/soldeProjete majorés silencieusement ; (ii) origine >500 mois (dateSchema sans borne d'année, ex 1980-01-01 mensuelle) = projection JAMAIS faite → solde trop haut.
- P3 (3) : versNombre n'écarte pas Infinity (NaN OK) ; upsert parametres_financiers sans contrainte unicité (2 lignes, limit(1) arbitraire) ; SELECT intégral mouvements sans WHERE/agrégat SQL.
- Info : B1 testable pur non testé.

## RSI VAGUE 4 (clôture, 2026-12-30T22:17:33Z)

- Périmètres : limiteur-api-publique (0/2[1dup]/2), previsionnel-tresorerie (0/1/3). Totaux : 30 audits → 4 familles P1 ouvertes (sweep 8 forms, B6, UNLEASH_URL, Brevo secret) / 80 P2 / 202 P3.
- Locks : encore lockés t024 limiteur, t056/t055 erreurs, t054 clean-locks (variante exemption), t025 migration 0022, lock-coord-git, 4b17-page-billets, hdz4-prospection-lib, hdz4-ecriture-auditee (audit.ts + ecriture-auditee.ts), ff3b-pages-publiques ; libérés t041/t045/t048e/t049/t050/t053/t054-principal.
- Irritants cumulés inchangés (heartbeat purgé 6x, commits tiers, doublon registry, XFF 6 fichiers divergents, conflits.md obsolète, écarts lock t055/t052 citant des locks déjà libérés).
- Décisions attendues (ajouts) : migration CHECK/enum echeances.recurrence ; unicité parametres_financiers ; helper IP unique (6 fichiers) ; tests lireCorpsJson ; arbitrage borne clé limiteur (T-024 locké vs correctif dédié libre).
- Prochaine action sûre : audits suivants (store/commandes t049 libéré, universign.ts t050 libéré HORS routes interdites, rembourser t045, notification-feedback t053) + attente GO.

## Audit P1 #31 — store/commandes/[id] + store/commandes/[id]/rembourser (lecture seule)

- Date : 2026-12-30T22:40:19.915Z | Locks : t049 libéré (faa72db), t045 libéré (0237878) ; nouveaux locks actifs observés : champversion-*, p1b-materiel-form-version (sweep en cours par un autre slot) | tests : 29/29 OK
- Correctifs confirmés committés : T-049 (payee exige stripeSessionId + vérif serveur, fail-closed 409) et T-045 (refund réel + transaction + idempotence) — git diff HEAD vide.
- P2 (1 nouveau + 3 connus) : transitions de statut non filtrées sur PATCH — {"statut":"remboursee"} sans refund Stripe et "payee → en_attente" sans effacement payeeLe, assurés par route.test.ts:312-324 (voulu ou oubli ?) ; request.json() non gardé ; params.id non uuid → 500 (DELETE échappe au 409 : SELECT ecriture-auditee:145 hors try).
- P3 (4) : GET exige clientId en query mais PATCH/DELETE par id seul (dissymétrie, IDOR si comptes par client) ; payeeLe orphelin ; clé idempotence Stripe expirable >24h ; refund limité à la dernière facture + coquille message.
- Validés : anti cross-commande metadata, garde UUID côté remboursement (bon pattern), audit transactionnel, montants 100% serveur, dégradation Stripe cohérente, staff-only documenté.
- Anomalie : chemin T-045 déclaré store/panier/rembourser inexistant (vraie route = store/commandes/[id]/rembourser) — corriger coord-tasks.md.

## Audit P1 #32 — src/lib/universign.ts (lib seule, lecture seule)

- Date : 2026-12-30T22:40:19.915Z | Locks : t050/t051 libérés, t043 absent ; notification-feedback ÉCARTÉ (lock hdz4-brevo actif 23:19, owner vivant) | tests : 29/29 OK
- Confirmé committé : T-050 timeout 10s (unique point d'appel :259) + T-051, git status vide, aucun console.*, erreurs FR URL masquée.
- P1 dups (0 nouveau) : taille de réponse NON bornée (seul timeout livré, borne absente — P1-F03/T-043) ; corps hors try → TimeoutError anglais non normalisé (c411 C-d) ; dédup webhook 24h non câblée (zone Lot30, Q95).
- P2 (1 nouveau + 2 dups) : NOUVEAU reponse.text() d'erreur hors try (:291-293) → TimeoutError brut hors garantie FR ; dup http:// accepté sur UNIVERSIGN_API_URL (r9en P2-3) ; dup Idempotency-Key traçabilité seule (c411 C-b).
- P3 (3) : délai 10s partagé par téléchargements PDF 20Mo ; spread headers avant Authorization (écrasement possible) ; Content-Type JSON forcé sur GET.
- Info : WIP notification-feedback timeout 10s (+9/+57) NON committé (Q93, risque perte).

## RSI VAGUE 5 (clôture, 2026-12-30T22:40:19.915Z)

- Périmètres : store commandes/rembourser (correctifs T-049/T-045 confirmés, 1 P2 nouveau), universign lib (T-050/051 confirmés, 0 P1 nouveau, 1 P2 nouveau), notification-feedback écarté (lock hdz4). Totaux : 32 audits → 4 familles P1 ouvertes (sweep 8 forms, B6, UNLEASH_URL, Brevo secret) / 82 P2 / 209 P3.
- Signalements : sweep formulaires en cours d'implémentation par un autre slot (locks champversion-*, p1b-materiel-form) ; WIP notification-feedback non committé (Q93) ; chemin T-045 faux dans coord-tasks.md ; P1 universign (borne taille, corps hors try) sans tâche ouverte.
- Irritants cumulés inchangés (heartbeat purgé 7x, commits tiers, doublon registry, XFF 6 fichiers, conflits.md obsolète).
- Décisions attendues (ajouts) : transitions statut commandes (voulu ?), P1 universign sans ticket, dedup webhook Lot30 owner, https exigé universign, scope clientId GET/PATCH dissymétrique.
- Prochaine action sûre : attente GO + audits résiduels sûrs (si locks relâchés : erreurs.ts t056, limiteur t024, api/erreurs t055).

## VEILLE LOCKS + BILAN DE COUVERTURE (vague 6 prep, 2026-12-30T22:53:36.253Z)

- ✅ SWEEP FORMULAIRES TERMINÉ & COMMITÉ 9/9 + materiel (vérifié git) : adherent 2f257ee, billet 771ff4d, budget 827be28, cotisation 1a36d27, echange aed3292, echeance cb3c040, mouvement 2baa04c, paiement ee84538, financement f71afd3, materiel 35c5573, RSI 747e440 — working tree forms propre. FAMILLE P1 N°1 CORRIGÉE (QA signalée OK).
- ⚠️ O1 PERTE DE DONNÉES : détails des audits #1-#21 absents de ce rapport (titres seuls dans coord-log.md, citations de lignes incohérentes, stash efje contiendrait #17-#20). Périmères ambigus à RE-AUDITER : cles-api routes, sav routes, chatter-stockage/tables, diffusion-calcul, pages-publiques-quota, questionnaire-stats/modeles, releve-bancaire-import, export-fec, routes questionnaires non [id].
- Locks : t056 erreurs.ts LOCKÉ (9swh), t055 api/erreurs LOCKÉ (c411, patch prêt Q84/Q85), t024 limiteur LOCKÉ (k3m9, GO attente), t025 drizzle 0022 LOCKÉ (GO migration 0032), lock-coord-git LIBÉRÉ (22:39), t007 contradiction persistante (libéré vs locké, correctif 3314ef0), 3 locks champversion+p1b encore rédigés « locké » alors que livrés.
- Couverture : ~45/69 libs, ~90/158 routes auditées ; 18 routes zones interdites hors périmètre.
- Résiduels libres (liste ordonnée vague 6+) : audit.ts, auth/login+logout+deconnexion.ts, dons, push/_, sav/_ (4), consentements/*+consentement-email, famille store/modules (~10), whatsapp+whatsapp-groupes, export-fec+route, sante+rls, puis annuaire-quota/anonymisation-contact/devises/donnees-demo/erreurs-postgres/expiration-pages/ged-activation/i18n-interface/page-docs-api/modules-sandbox/notification-feedback (re-scan hdz4-brevo).
- Zones grises à arbitrer : documents-stockage.ts (lib), universign-webhook.ts (lib).

## Audit P1 #33 — api/dons + api/push/** (lecture seule)

- Date : 2026-12-30T23:03:35.707Z | Locks : hdz4-dons libéré (19:03), hdz4-push libéré (21:53) | 0 fichier modifié
- P1 : 0. dons : verifierDroit en tête + montant positive conformes ; push : ownership 403 cross-user + 401 en place, IDOR DELETE corrigé (613f02f), clé publique seule confirmée.
- P2 (4, tous DUP confirmés ouverts) : dons insert toujours sans creerAvecAudit (audit #17 non corrigé, 1 seul commit 6f2bc7d) ; /api/dons absent de PREFIXES_RBAC (remonté ×4) ; dons POST non idempotent sans UNIQUE ; push endpoint SSRF (url http/RFC1918 acceptées, 3 audits divergents P1/P2).
- P3 (~17 dups) : request.json() ×4, FK donateurId→500, GET non bornés, montant sans max, MATRICE dons.suppression sans route DELETE (confirmé), push : p256dh sans regex, TOCTOU select→insert, 0 plafond abonnements, 0 test route, commentaire cle-publique faux, preferences : exception self-service hors MATRICE non consignée (Q132-135).
- Note : MATRICE suppression sans route DELETE = confirmé non corrigé.

## Audit P1 #34 — src/lib/audit.ts + auth/login + auth/logout + deconnexion.ts (lecture seule)

- Date : 2026-12-30T23:03:35.707Z | Locks : hdz4-ecriture-auditee libéré (22:10), t007bis libéré (correctif 4e0584f présent), t007 contradiction persistante (correctif 3314ef0) | tests : 27/27 OK (auth 22/22 dont révocation T-007bis, limiteur 4/4, ecriture-auditee 1/1)
- audit.ts : 0 P1 nouveau — 3 dups re-confirmés (snapshots avant/apres non masqués = PII en clair append-only conflits #196/#247 ; cle_api_id jamais remplie ; XFF 1re valeur) + 2 P3 NOUVEAUX (snapshots non bornés en taille → insert peut échouer et faire échouer l'écriture métier ; SESSION_SECRET absent + cookie présent → exception dans l'analyseur d'acteur = rollback). Transactionnel CONFORME (4 appels sous tx, 1 seul insert).
- auth routes : F1 (P1) passe à ✅ CORRIGÉ — T-007bis revoquerSession avant vidage cookie, fail-soft ; 2 P3 NOUVEAUX (429 login sans Retry-After vs convention ; logout non journalisé) ; 9 F* re-confirmés dont F5/F6 sous lock T-024.
- Réserve : révocation mémoire volatile par process (multi-instance), F7 (rôle/actif 12h) toujours ouvert dans auth.ts.

## RSI VAGUE 6 (clôture, 2026-12-30T23:03:35.707Z)

- Périmètres : veille (sweep forms confirmé commité 9/9+materiel = P1 n°1 corrigé), dons+push (0/4 dup/17 dup), audit.ts+auth (0 nouveau, F1 corrigé, 2+2 P3 nouveaux). Totaux : 34 audits → 3 familles P1 restantes (B6, UNLEASH_URL, Brevo secret) / 82 P2 / 213 P3.
- O1 : détails #1-#21 perdus — 9 périmètres à re-auditer (liste en section veille).
- Irritants cumulés : heartbeat purgé 8x, commits tiers, doublon registry l.10/l.71, XFF 6+1 fichiers, conflits.md obsolète, locks t007/champversion/p1b rédigés « locké » à tort.
- Décisions attendues (ajouts) : un seul chantier P1 audit.ts (masquage + cleApiId, #196/#247), helper IP unique (TRUST_PROXY), 429 Retry-After login (route ou T-024), rétention archivage audit_log, statut t007 (débloque F7), Q-DONS-1/2/3, Q-PUSH-1/2/3.
- Prochaine action sûre : vague 7 sur la liste ordonnée (sav/_4, consentements/_, famille store/modules ~10, whatsapp, export-fec, sante+rls, résiduels) + re-audit des 9 périmètres O1.

## Audit P1 #35 — api/sav/** (4 routes, lecture seule)

- Date : 2026-12-30T23:17:01.610Z | Lock : hdz4-sav-quota libéré (19:03) ; 0 correctif depuis be3dc55 (26/12)
- P1 : 0 nouveau — racine T1 confirmée : AUCUN des 6 handlers n'a d'authentification d'appelant (vs x-cle-interne/x-registre-secret/HMAC ailleurs) ; 4 P1 LATENTS (GET liste trans-locataire, POST ticket pour tout locataire, GET ticket+messages PII, POST message+bypass verifierDroit) 100% dups (audit-sav A1/A2/B1/C1, r3x9, cvc4, synthese P1-A04, conflits #255/#340/#454) — fail-closed par 401 proxy + RBAC /api/sav/tickets.
- CRITIQUE : réparation naïve D13 (whitelist /api/sav SANS auth S2S) = 4 P1 réels → ordre imposé (a) auth S2S 6 handlers (b) exemption proxy (c) commentaires faux.
- P2 (4 dups confirmés) : racine double verrou ; quota IDOR sans RBAC (donnée commerciale plafond+horsForfait) ; commentaires faux + panne D13 silencieuse 0 log ; id non uuid → 500.
- P3 (7, 2 possiblement nouveaux) : uuid quota, pagination ×2, json nu ×3, PATCH [id] SANS journal d'audit (possiblement nouveau), auteurNom libre usurpation d'affichage (possiblement nouveau).
- Comptage : fusion avec coord-audit-sav-20261230, 0 addition (injonction 7k2m:125).

## Audit P1 #36 — api/consentements/* + consentement-email.ts (lecture seule)

- Date : 2026-12-30T23:17:01.610Z | Locks : t046b libérés/annulés, aucun actif | tests : consentement-email 3/3 OK
- P1 : 0. Conformes : MATRICE admin/gestionnaire, verifierDroit+supprimerParId, retraits journalisés (supprimerAvecAudit), horodatage serveur (pas de date client), PATCH gardé try/catch, révocation tracée à l'anonymisation, lib append-only.
- P2 (3 dups confirmés + 3 NOUVEAUX) : request.json() POST non gardé (asymétrie vs PATCH) ; params.id non uuid → 500 (3 routes) ; FK contactId → 500 (PRÉCISION : creerAvecAudit = SEUL helper d'écriture sans garde FK) ; NOUVEAU PATCH réécrit l'historique de consentement (accorde/contactId/date modifiables, contredit invariant append-only consentement-email:18-21, atténuant journal avant/après) ; NOUVEAU enregistrerConsentementEmail insert HORS creerAvecAudit (pas d'IP/acteur pour preuve RGPD) ; NOUVEAU aucune fonction d'éligibilité opt-in exportée (dernierConsentementEmail absent, aucun appelant, « envoi sans consentement » non garanti côté code audité).
- P3 (5 nouveaux) : GET sans pagination ; colonnes ip/source absentes du registre ; 0 test de route ; course select→insert non transactionnée ; champ type libre sans enum.

## RSI VAGUE 7 (clôture, 2026-12-30T23:17:01.610Z)

- Périmètres : sav (0 nouveau, 4 P2 dups, 2 P3 possiblement nouveaux), consentements (0 P1, 3+3 P2, 5 P3). Totaux : 36 audits → 3 familles P1 restantes (B6, UNLEASH_URL, Brevo secret) / 85 P2 / 220 P3.
- Nouveaux à arbitrer : consentements P2-4/5/6, sav PATCH non audité + auteurNom.
- Irritants cumulés inchangés (heartbeat purgé 8+ fois, commits tiers, doublon registry, XFF 7 fichiers, conflits.md obsolète).
- Décisions attendues (ajouts) : GO ordonné SAV T1 (a→b→c), PATCH consentements restreint ?, éligibilité opt-in qui l'appelle ?, creerAvecAudit pour consentement-email ?, vague dédiée transverse (lireCorps + uuid + FK) plutôt que fixes locaux.
- Prochaine action sûre : vague 8 (famille store/modules ~10, whatsapp, export-fec, sante+rls) + re-audit O1.

## Audit P1 #37 — store résiduel (8 routes, lecture seule)

- Date : 2026-12-30T23:41:33.140Z | Locks : v0hf-store, store-modules, activer-executer, t045, t049, t048d, hdz4-signalements, hdz4-revue tous libérés | tests : 25/25 OK | WT = HEAD
- P1 : 0 nouveau. P1-D01 CONFIRMÉ OUVERT : commandes/[id]/paiement:62-64 bascule payee SANS preuve Stripe (T-048d BLOQUE, lock orphelin).
- P2 NOUVEAU (process) : commit 0d56f98 (22:50) a RÉÉCRIT la suite de non-régression pour figer le comportement non corrigé (test attend 200 sans stripeSessionId vs spécification « à ne pas réécrire » du lock) → CI verte sur P1 ouvert, filet de détection absent.
- P2 dups : contradiction proxy↔route store/route (catalogue public vs MATRICE admin) ; ownership clients.id vs utilisateurs.id (lignes = route morte 404, paiement = 403 systématique).
- P3 nouveaux (2) : rattachement auteur par e-mail non prouvé (modules POST :59-69, paternité/reversement falsifiables) ; params.id non uuid sur lignes (famille connue, jamais relevée ici).
- 0 console/secret sur les 8 cibles ; GET catalogue approuvé+projection 6 champs, soumission statut imposé, signalements admin enum fermé conformes.

## Audit P1 #38 — whatsapp + export-fec + sante + rls (lecture seule)

- Date : 2026-12-30T23:41:33.140Z | Locks : whatsapp aucun, export-fec e9ad purgé, sante c411 libéré, rls libérés ; WT = HEAD 5c006de | tests : 27/27 OK (whatsapp 4, export-fec 14, sante 3, rls 6)
- P1/P2 nouveaux : 0. P3 nouveau (1) : WHATSAPP_PHONE_NUMBER_ID non validée (regex ^\d+$ recommandée) interpolée dans l'URL Meta.
- Confirmations whatsapp : token jamais logué, dégradation silencieuse conforme, MATRICE admin + rbac filet, zod+partial PATCH ; dups : fetch sans timeout (coord-audit-whatsapp P2-2), WHATSAPP absent de compose/provisionner (mort en Docker), schema sans notifieRelanceProspectionBloquee.
- Confirmations export-fec : anti-formule partiel (EcritureLib/PieceRef/CompteLib acceptent =+-@), période non bornée + pas debut<=fin (1 seul commit 6888ad6), equilibre toujours true par construction, 0 console, montants centimes entiers ; dups e9ad/coord-audit-export-fec intégraux.
- Confirmations sante : Promise.race sans AbortSignal, catch vide, 0 rate-limit (dups c411/7k2m) ; rls : asymétrie session nulle (clauseResponsable fail-open vs accesAutorise fail-closed — neutralisé, 7 appelants derrière verifierDroit), couverture rôles filtrés COHÉRENTE table par table (mc+gestionnaire filtrés, admin/pilotage globaux intentionnels), GET evenements/[id]/diffusion SANS accesAutorise TOUJOURS OUVERT (fix a989eb4 = PATCH seul), DELETE sans conditionAcces latent (exploitabilité nulle, suppression=admin seul), rls.test sans clauseResponsable.
- Maturité : ~100% couvert par 4 rapports antérieurs, 0 correctif appliqué depuis.

## RSI VAGUE 8 (clôture, 2026-12-30T23:41:33.140Z)

- Périmètres : store résiduel (0 P1 nouveau, P1-D01 confirmé, 1 P2 process, 2 P3), whatsapp/export-fec/sante/rls (0 nouveau sauf 1 P3). Totaux : 38 audits → 3 familles P1 restantes (B6, UNLEASH_URL, Brevo) / 86 P2 / 223 P3.
- Nouveaux à arbitrer : P2 process 0d56f98 (spec figée), rattachement auteur, URL phone-id, P1-D01/T-048d.
- Irritants cumulés inchangés (heartbeat purgé 9+ fois, commits tiers, doublon registry, XFF 7 fichiers, conflits.md obsolète, locks t063/lirecorps nouveau).
- Décisions attendues (ajouts) : T-048d (rétablir spec test vs acter), GET diffusion evenements (rouvrir fix), DELETE conditionAcces (latent vs R1), P3 export-fec anti-formule (T-075).
- Périmètres lcln restants : re-audits O1 (9), zones verrouillées (t024, t055, t056, t025, t063), zones interdites (18 routes), résiduels libs (annuaire-quota, anonymisation-contact, devises, donnees-demo, erreurs-postgres, expiration-pages, ged-activation, i18n-interface, page-docs-api, modules-sandbox, notification-feedback re-scan, stores modules admin revue/suspendre/wasm, diffusion-plateformes, docs/route).
- Prochaine action sûre : vague 9 sur les résiduels libs + admin modules restants.

## Audit P1 #39 — libs résiduelles lot 1 (6 libs, lecture seule)

- Date : 2026-12-30T23:54:04.195Z | Locks : expiration/annuaire/donnees-demo libérés, anonymisation/erreurs-postgres/devises sans lock | tests : 24/24 OK, WT=HEAD
- P1 nouveaux : 0. FIX VALIDÉ : annuaire-quota T-034 corrigé (cf7f511, Number.isFinite/isInteger fail-closed, 8/8 tests NaN/±Infinity).
- Confirmation matérielle A-2 : erreurs-postgres teste ("code" in erreur) au 1er niveau vs DrizzleQueryError drizzle 0.45.4 (grep .cause=0 dans src/) → détecteurs TOUJOURS false, 409 FK/unicité structurellement injoignables + tests faux verts (littéraux {code}).
- Dups confirmés HEAD : donnees-demo P1 SD1 (mdp démo public + loggé seed-demo:230) ; expiration-pages 2 P1 fail-open (arbitrage 4b17 vs c411 non tranché) ; anonymisation-contact 2 P2 (PII dénormalisée hors purge, route zone interdite réservée) ; devises code mort (0 appelant, 0 test).
- P3 nouveau (1) : devises.ts propage taux numeric pouvant être 'NaN' sans contrôle de finitude.

## Audit P1 #40 — modules-sandbox + routes admin modules + diffusion-plateformes (lecture seule)

- Date : 2026-12-30T23:54:04.195Z | Locks : c411-sandbox libéré, t042 libéré, hdz4-diffusion libéré, p11 libéré | tests sandbox 3/3 OK | 0 constat nouveau pur (tout dup)
- Dé-facturations à HEAD confirmées : revue = 3e chemin complet (version statut+capacites+revuPar, valideLe, garde jamais-plus-que-demandé), idSchema+lireCorps sur revue/signalements-[id]/diffusion-plateformes PATCH/DELETE, wasm chemin randomUUID+magic bytes+10Mo, droits admin+rbac double filet.
- Dups ouverts confirmés : SB1 timeoutMs sans runInWorker (500 + borne temps inexistante, extism rc non épinglé) ; SB2 maxPages borne allocation hôte seulement ; SB5 entree JSON.stringify non borné ; M16 suspendre bascule sans machine à états (2 POST → approuve sans revue) ; M17 lost update suspendre ; M5/T1 : 9 écritures statut sans audit (5 modules+2 diffusion+2 charte) ; M23-25 wasm orphelins+hache jamais relue ; M30 executer hors try ; M36 guideline écrasement ; M42 signalements jugés sur table modules vs modulesSignalements ; diffusion-plateformes : PATCH {} → drizzle No values to set → 500, POST json non gardé, 23505 nom unique → 500, absent PREFIXES_RBAC (signalé 4x), GET non borné.
- Écarts de grade ouverts à trancher (3) : entree P2 vs P3, wasm formData/uuid P2 vs P3, suspendre-sans-audit P1 vs P2.

## RSI VAGUE 9 (clôture, 2026-12-30T23:54:04.195Z)

- Périmètres : libs lot 1 (0 P1 nouveau, fix T-034 validé, A-2 confirmé matériellement, 1 P3), sandbox+admin modules+diffusion-plateformes (0 nouveau, dé-facturations confirmées). Totaux : 40 audits → 3 familles P1 + P1-D01 confirmé / 86 P2 / 224 P3.
- Décisions attendues (ajouts) : GO .cause erreurs-postgres (409 structurellement morts), SB1 runInWorker+extism épinglé, M16 machine à états, GO audit 9 écritures, RBAC diffusion-plateformes + M42 (1 agent rbac-middleware), arbitrage 3 grades, expiration-pages P1-A, SD1-SD4, devises câblage/suppression.
- Irritants cumulés inchangés (heartbeat purgé 10+ fois, commits tiers, doublon registry, conflits.md obsolète).
- Périmètres lcln restants : re-audits O1 (9), résiduels restants (ged-activation, i18n-interface, page-docs-api, notification-feedback re-scan), docs/route, puis zones verrouillées (t024/t055/t056/t025/t063) et 18 routes zones interdites.
- Prochaine action sûre : vague 10 sur les derniers résiduels + re-audits O1 prioritaires.

## Audit P1 #41 — résiduels (ged-activation, i18n-interface, page-docs-api, notification-feedback, docs/route) (lecture seule)

- Date : 2026-12-31T00:17:05Z | Locks : t053/t053b/hdz4-brevo libérés, c411-api-docs libéré | tests : 27/27 OK | HEAD 0b1a807
- P1 (1, PROCESS réouvert) : fix timeout 10s T-053b de notification-feedback TOUJOURS NON COMMITTÉ (worktree ≠ HEAD, seul commit d3aef8c sans timeout) alors que coord-tasks:155 dit FAIT et locks « libérés finalisés » → risque git clean + CI jamais vue (recoupé coord-mapping-wip-src : « T-053 FAIT à tort »).
- P2 (1 dup) : réponses Brevo non-OK ignorées (clé expirée = notification muette à vie).
- P3 : 2 nouveaux mineurs (await notifier… avant le 201 public = jusqu'à 10s ; test ne fige pas 10_000ms) + 4 dups (PII nom+e-mail corps, sauts de ligne titre, pas d'idempotence, MODULE_GED_ACTIF non déclarée conflits:363, cron traduire-interface TR5 conflits:34, CSP/SRI DO1/DO2).
- Conformes : clé Brevo jamais loguée, dégradation D13 complète, docs/route sans fuite env, XSS page-docs-api échappé (test injection OK), i18n 100% littéral.

## Audit P1 #42 — re-audit O1 : cles-api/** + questionnaires (hors [id]/reponses) (lecture seule)

- Date : 2026-12-31T00:17:48Z | Locks : 0 actif sur cibles ; RÉSERVE t063-lirecorps-id EN_COURS (c411) couvre la racine questionnaires (Q113) — tout correctif racine → T-063 | 0 modification
- cles-api : 23/23 constats d'audit dédié CONFIRMÉS inchangés, 0 nouveau. P1 T1 double garde S2S/session inopérant (fail-closed, conflits #202/#302) + P2 T2 rate-limit jeton absent (scryptSync synchrone = DoS event-loop, #160) toujours ouverts. Solides : timing-safe, secret 256 bits (répond #161), scopeValide création, jamais logué, MATRICE admin.
- questionnaires : 1 P2 NOUVELLE ATTRIBUTION — DELETE question cascade détruit reponses_valeurs (204 systématique, 409 FK structurellement mort, aucune trace audit — extension #143 au niveau question, détails T-039 perdus) ; 1 P3 NOUVEAU — aucune machine à états statut (création directe publie) ; 2 P2 connus racine (json non gardé dans périmètre T-063, insert sans creerAvecAudit) ; P2 FK questions→500 connu.
- Corrigés depuis audits (T-063) : lireCorps+idSchema sur questions/** et [qid], contrôle qid↔id.
- T-039 perdu : section absente du rapport hdz4 (perte analogue O1) — valider mon re-audit comme couverture.

## RSI VAGUE 10 (clôture, 2026-12-31T00:18:30Z)

- Périmètres : résiduels (1 P1 process notification-feedback, 2 P3 nouveaux), O1 cles-api+questionnaires (0 P1 nouveau, 1 P2 attribution, 1 P3). Totaux : 42 audits → 3 familles P1 + P1-D01 + P1 process T-053 / 87 P2 / 227 P3.
- Décisions attendues (ajouts) : commit du WIP notification-feedback (2 fichiers) vs rouvrir T-053 ; T-063 inclut-il la racine questionnaires (Q113) ; cascade DELETE [qid] (voulue vs garde, #143) ; machine à états statut (#142-144) ; T-039 perdu refaire ou valider ; sévérité T1 cles-api.
- Irritants cumulés : heartbeat purgé 10+ fois, rapport lcln vagues 3-9 non commitées (~140 lignes en WT), doublon registry, conflits.md obsolète.
- Périmètres restants : re-audits O1 lot 2 (chatter-stockage/tables, diffusion-calcul, pages-publiques-quota, questionnaire-stats/modeles, releve-bancaire-import), zones verrouillées (t024/t055/t056/t025/t063), 18 routes zones interdites.
- Prochaine action sûre : vague 11 = O1 lot 2 (dernier lot d'audit lcln).

## Audit P1 #43 — re-audit O1 final : chatter-stockage/tables + diffusion-calcul + pages-publiques-quota + questionnaire-stats/modeles + releve-bancaire-import (lecture seule)

- Date : 2026-12-31T00:34:25Z | Locks : 0 actif sur les 6 cibles (chatter/diffusion/stats/releve tous revérifiés libérés, e3-releve libéré 00:51) | tests : 37/7 verts
- P1 : 0. Corrections confirmées à HEAD (dédup) : parserDate calendaire E4, CSV RFC4180 guillemets E5, parserMontant fini partiel (1e300 reste accepté).
- P2 nouveaux (3) : stockage/ NON ignoré par git (.gitignore sans règle, check-ignore code 1) → PJ chatter PII risque git add -A ; id non uuid → 500 sur questionnaires/[id]/statistiques (la route sœur reponses a le fix idSchema) ; PII stats — questionnaire-stats.ts:37 inclut email dans TYPES_TEXTE → réponses texte/e-mail en clair à mc/pilotage alors que statistiques/route.ts:12-14 promet « jamais les coordonnées ».
- P3 (~16) : chatter : pas de resolve().startsWith sur lecture BD, writeFile avant insert (orphelin), taille après parsing, MIME client sans magic bytes ; diffusion-calcul : ajouterJours sans garde Invalid Date (protégé par BD) ; quota pages : env Number() sans validation (NaN = fail-open quota / fail-closed photos), TOCTOU count+insert, helper dupliqué, tests sans cas NaN/négatif, upload nombre non borné ; stats : split \n sur tous les types (fausse décompte), échelle non bornée + Number("")=0, modeles 0 test, expansion nouveau/page.tsx sans reponse.ok (questionnaire partiel silencieux) ; releve : RFC4180 saut de ligne dans champ, milliers européens rejetés (1re virgule), précision flottante sans quantization.
- Confirmés : quotas 409 (#19), chemin chatter UUID (#15), div par zéro couverte, modeles confiance serveur correcte, plafond 50000 lignes E3, rapport rejets C4.

## RSI VAGUE 11 + BILAN DE SESSION (clôture, 2026-12-31T00:34:25Z)

- Périmètre : dernier lot O1 (0 P1, 3 P2, ~16 P3). TOTAUX FINAUX : 43 audits → 3 familles P1 ouvertes (B6 sur-réservation, UNLEASH_URL crash, Brevo secret) + P1-D01 (paiement Stripe) + P1 process T-053 (WIP non committé) + latents confirmés (SAV ×4, SB1 sandbox, M16 suspendre, A-2 structurel 409 morts, pages RSC ~56) / 90 P2 / 243 P3.
- COUVERTURE lcln : ~60/69 libs + ~150/158 routes hors zones interdites (18 routes) et zones verrouillées (t024 limiteur, t055/t056 erreurs, t025 migration 0022, t063 lireCorps, t049/t048f/champversion/p1b — ces derniers = correctifs en cours d'autres slots).
- FIXS validés pendant la session : sweep formulaires 9+1 (P1 n°1), F1 auth T-007bis, T-034 annuaire-quota, T-049/T-045/T-050/T-051 store+universign, E4/E5 releve, idSchema+lireCorps T-063 (questions/**).
- TOP DÉCISIONS EN ATTENTE DE COORD1 (consolidées) : (1) GO correctifs P1 : B6 reserverBilletAvecGestionCapacite, UNLEASH_URL (3 options), Brevo secret T-048b ; (2) P1-D01 + spec test 0d56f98 (T-048d) ; (3) commit WIP notification-feedback (T-053 « FAIT à tort ») ; (4) chantiers transverses : .cause DrizzleQueryError (~23 routes), lireCorps+uuid (T-063 liste A), RLS/audit 9 écritures, helper IP XFF (7 fichiers) ; (5) SAV T1 ordre a→b→c ; (6) PII : masquage stats questionnaires + anonymisation dénormalisée + audit_log rétention ; (7) arbitres : cotation pages RSC, grades divergents ×3, machine états statut (questionnaires/suspendre), cascade DELETE #143, gitignore stockage/.
- IRRITANTS SYSTÈME (cumulés) : heartbeat purgé 12+ fois ; rapport lcln vagues 3-11 non commitées (~200 lignes WT) ; détails audits #1-#21 perdus (O1) ; doublon registry l.10/l.71 ; commits tiers absorbant mes appends ; écritures concurrentes sans lock (R1/R4) ; conflits.md/coord-tasks obsolètes ; locks rédigés « locké » à tort ; encodages mixtes logs.
- ÉTAT FINAL : actif, ACK 20:05Z, mission validée, 0 lock posé, 0 commit émis, 0 question posée à l'utilisateur.

## Synthèse bilan session (chiffres clés)

- 43 audits P1 livrés en lecture seule : **5 familles P1** (B6, UNLEASH_URL, Brevo secret, P1-D01 Stripe, process T-053) + latents confirmés ; **90 P2** ; **243 P3**.
- Couverture : ~60/69 libs + ~150/158 routes (hors 18 routes zones interdites + zones verrouillées).
- État : **actif — en attente GO COORD1**, 0 lock posé, 0 commit émis.

## Questions pour COORD1

1. **ACK COORD1 absent depuis le CONNECT du `2026-12-30T01:49:41.984Z`** — mission menée en non-validée (lecture seule, aucun lock/statut). **Recommandation : émettre l'ACK** (confirmation de prise en compte du CONNECT) pour valider la session `coord-20261230-024941-lcln`.
2. **`docs/phase1-coord-bootstrap.md` absent** — l'équivalent réel utilisé est **`docs/coord-bootstrap.md`** (seuls `docs/phase1-coord-registry.md` et `docs/phase1-coord-log.md` subsistent sous l'ancien préfixe). **Recommandation : harmoniser les noms** (supprimer ou référencer explicitement l'ancien préfixe `phase1-*`) pour éviter que les consignes enfants citent un chemin inexistant.
3. **Fichier de tâches identifié : `docs/coord-tasks.md` (chemin exact)** — **aucune tâche `A_FAIRE` non verrouillée disponible** ; cible de repli retenue : `src/lib/autorisation.ts` (lock préexistant libéré, statut tâche **non modifié** — T-021 reste `FAIT`). **Recommandation : ouvrir une nouvelle ligne `A_FAIRE`** (ou acter le repli) et poser/valider le verrouillage correspondant, en attente d'ACK.
4. **Normalisation bootstrap effectuée** — heartbeats doublons supprimés (`docs/phase1-heartbeat-coord-20261230-024941-lcln.md`, `docs/phase1-heartbeat-20261230-024941-lcln.md`), ligne registre doublon supprimée (`docs/phase1-coord-registry.md`), ligne `CONNECT` ajoutée dans `docs/coord-log.md`, heartbeat canonique `docs/heartbeat-coord-20261230-024941-lcln.md` créé, ligne ajoutée dans `docs/coord-registry.md`. **Divergence de nommage `phase1-*` vs `coord-*` signalée** (idem question 2). **ACK COORD1 toujours absent** (idem question 1) — toujours aucune tâche assignée.
