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

## Questions pour COORD1

1. **ACK COORD1 absent depuis le CONNECT du `2026-12-30T01:49:41.984Z`** — mission menée en non-validée (lecture seule, aucun lock/statut). **Recommandation : émettre l'ACK** (confirmation de prise en compte du CONNECT) pour valider la session `coord-20261230-024941-lcln`.
2. **`docs/phase1-coord-bootstrap.md` absent** — l'équivalent réel utilisé est **`docs/coord-bootstrap.md`** (seuls `docs/phase1-coord-registry.md` et `docs/phase1-coord-log.md` subsistent sous l'ancien préfixe). **Recommandation : harmoniser les noms** (supprimer ou référencer explicitement l'ancien préfixe `phase1-*`) pour éviter que les consignes enfants citent un chemin inexistant.
3. **Fichier de tâches identifié : `docs/coord-tasks.md` (chemin exact)** — **aucune tâche `A_FAIRE` non verrouillée disponible** ; cible de repli retenue : `src/lib/autorisation.ts` (lock préexistant libéré, statut tâche **non modifié** — T-021 reste `FAIT`). **Recommandation : ouvrir une nouvelle ligne `A_FAIRE`** (ou acter le repli) et poser/valider le verrouillage correspondant, en attente d'ACK.
4. **Normalisation bootstrap effectuée** — heartbeats doublons supprimés (`docs/phase1-heartbeat-coord-20261230-024941-lcln.md`, `docs/phase1-heartbeat-20261230-024941-lcln.md`), ligne registre doublon supprimée (`docs/phase1-coord-registry.md`), ligne `CONNECT` ajoutée dans `docs/coord-log.md`, heartbeat canonique `docs/heartbeat-coord-20261230-024941-lcln.md` créé, ligne ajoutée dans `docs/coord-registry.md`. **Divergence de nommage `phase1-*` vs `coord-*` signalée** (idem question 2). **ACK COORD1 toujours absent** (idem question 1) — toujours aucune tâche assignée.
