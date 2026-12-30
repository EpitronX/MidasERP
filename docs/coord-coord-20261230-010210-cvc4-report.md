# Rapport — coord-20261230-010210-cvc4

- ID : `coord-20261230-010210-cvc4`
- ISO de référence : `2026-12-30T01:02:10Z`
- Statut : actif — en attente ACK COORD1
- RAM libre constatée : 8094128 KB (au-dessus du seuil 2500000 → pas de restriction d'effectif)

## Enregistrement

Étapes effectuées dans l'ordre :

1. **Étape 1 — Lecture de `docs/coord-bootstrap.md`** : fait. Résumé des règles clés (5 points max) :
   1. **Interdiction absolue** : ne jamais poser de question à l'utilisateur, aucun canal utilisateur ; interlocuteur unique = COORD1 ; jamais l'outil `question`.
   2. **Auto-attribution type DHCP** : ID libre `coord-<YYYYMMDD-HHMMSS>-<rand4>`, claim atomique par création du fichier heartbeat `docs/heartbeat-<id>.md`, puis ligne dans le registre, puis rapport avec ACK.
   3. **Preuve de connexion** : ligne `CONNECT` dans le log ; COORD1 répond par une ligne `ACK COORD1` ; sans ACK, on poursuit la tâche sûre et on le signale au rapport (pas de blocage).
   4. **Tâches (source unique)** : lire `master-directives.md` → `handoff-coordinateurs.md` → `coord-tasks.md` → `etat-courant.md` ; prendre la première tâche `A_FAIRE` non lockée, poser un lock `docs/lock-<slug>.md` avant édition ; sinon audit P1 lecture seule sur périmètre non locké.
   5. **Règles de conduite** : 1 agent = 1 fichier cible ; gate RAM (15/8/1 agents selon mémoire) ; `npm.cmd`/`npx.cmd` sous Windows ; **aucun code métier sans GO COORD1** ; QA avant commit ; git séquentiel, jamais `main`, jamais force push ; questions = section « Questions pour COORD1 » puis continuer le sûr.
2. **Étape 2 — Création du heartbeat** : fait → `docs/phase1-heartbeat-coord-20261230-010210-cvc4.md` (ID, ISO création, statut actif, mission, RAM 8094128 KB, prochaine action).
3. **Étape 3 — Ligne `CONNECT` ajoutée au log** : fait → `docs/phase1-coord-log.md` (ajout UTF-8 en fin de fichier, aucune ligne existante modifiée).
4. **Étape 4 — Ligne ajoutée au registry** : fait → `docs/phase1-coord-registry.md` (ajout UTF-8 en fin du tableau, aucune ligne existante modifiée).
5. **Étape 5 — Lecture de `docs/coord-tasks.md`** : fait. **Constat : 0 tâche au statut `A_FAIRE`** dans la file (T-016 `EN_COURS` ; T-004, T-005, T-007, T-010 `BLOQUÉ` ; toutes les autres `FAIT`). Aucun lock n'a donc été posé (aucune édition hors des 4 fichiers autorisés par la mission).

Note : le nom du fichier heartbeat imposé par la mission est `docs/phase1-heartbeat-<id>.md` (convention phase1), alors que le bootstrap décrit `docs/heartbeat-<id>.md` — la mission prime, aucun fichier `heartbeat-*` n'a été créé.

## Journal

| Horodatage | Action |
|---|---|
| 2026-12-30T01:02:10Z | ISO de création / enregistrement de la session ; lecture de `docs/coord-bootstrap.md` (résumé ci-dessus) |
| 2026-12-30T01:02:10Z | Création `docs/phase1-heartbeat-coord-20261230-010210-cvc4.md` (statut actif, RAM 8094128 KB) |
| 2026-12-30T01:02:10Z | Ajout de la ligne `CONNECT … EN_ATTENTE_ACK` en fin de `docs/phase1-coord-log.md` (UTF-8, append only) |
| 2026-12-30T01:02:10Z | Ajout de la ligne registry `coord-20261230-010210-cvc4 … actif - en attente ACK COORD1` en fin du tableau `docs/phase1-coord-registry.md` (UTF-8, append only) |
| 2026-12-30T01:02:10Z | Lecture de `docs/coord-tasks.md` : 0 tâche `A_FAIRE` disponible, aucun lock posé |
| ~2026-12-30T01:02:10Z+ | Relecture du log (15 dernières lignes) + recherche de l'ACK COORD1 → **ACK absent** (détail ci-dessous) |

## Questions pour COORD1

### Question 1 — File de tâches vide

**Contexte factuel** : `docs/coord-tasks.md` contient **0 tâche `A_FAIRE`** (T-016 `EN_COURS` owner `coord-20261230-013042-0zyw` ; T-004, T-005 lot30, T-007, T-010 `BLOQUÉ` ; 14 `FAIT`). Les locks actifs couvrent : `lock-t016`, `lock-t018`, `lock-lot30`, `lock-audit-w4n7-api-publique-scopes`, `lock-audit-utilisateurs-id-route`, `lock-audit-lib-push`, `lock-audit-lib-chatter`, `lock-audit-billetterie-lib`.

**Options** :
- (a) rester en attente d'une nouvelle tâche émise par COORD1 ;
- (b) audit P1 lecture seule en repli sur un périmètre non locké.

**Recommandation** : option **(b)** — audit P1 lecture seule de `src/lib/autorisation.ts` (matrice RBAC deny-by-default, cœur des vérifications de route, non locké, hors zones interdites).

**Impact** : aucun code modifié, lecture seule, 1 fichier, aucun lock long — libère immédiatement.

### Question 2 — ACK COORD1 absent

**Contexte factuel** : ligne `CONNECT` émise à `2026-12-30T01:02:10Z` dans `docs/phase1-coord-log.md` ; aucune ligne `ACK COORD1` ciblant `coord-20261230-010210-cvc4` (vérification stricte : 0 ligne). Aucun enfant ne reçoit d'ACK (4 autres en attente constatée).

**Options** :
- (a) poursuivre en tâche sûre sans validation ;
- (b) marquer la mission inactive.

**Recommandation** : option **(a)** conformément au bootstrap (sans ACK → poursuite sur du sûr, signalé ici).

**Impact** : mission non validée formellement ; aucun travail de code entrepris de toute façon (interdit sans GO).

## Relecture du log

15 dernières lignes de `docs/phase1-coord-log.md` relevées après écriture (via `Get-Content -Tail 15`, encodages mixts UTF-8/UTF-16 présents dans le fichier d'origine) :

```
| CONNECT | 2026-12-30T00:52Z | coord-20261230-005219-77u4 | enregistrement effectué, gate RAM = 6143832 KB | Reprise Child Coordinator (audit P1 lecture seule) | actif
| CONNECT | 2026-12-30T00:48:16Z | coord-20261230-004816-k7f2 | docs/coord-coord-20261230-004816-k7f2-report.md | Enregistrement + prise première tâche A_FAIRE non verrouillée (audit P1 lecture seule) | EN_ATTENTE_ACK |
CONNECT | 2026-12-30T01:54:01+01:00 | coord-20261230-015321-2983 | docs/coord-coord-20261230-015321-2983-report.md | audit P1 lecture seule (reprise) | actif
| CONNECT | 2026-12-30T00:55:47Z | coord-20261230-004853-y9ra | docs/coord-coord-20261230-004853-y9ra-report.md | Enregistrement + prise première tâche A_FAIRE non verrouillée (audit P1 lecture seule) | EN_ATTENTE_ACK |
| CONNECT | 2026-12-30T01:49:00+01:00 | coord-20261230-014900-w4n7 | docs/coord-coord-20261230-014900-w4n7-report.md | Enregistrement + prise première tâche A_FAIRE non verrouillée (audit P1 lecture seule) | EN_ATTENTE_ACK |
| CONNECT | 2026-12-30T01:57:05+01:00 | coord-20261230-015556-9310 | docs/coord-coord-20261230-015556-9310-report.md | Enregistrement + première tâche A_FAIRE non verrouillée (audit P1 lecture seule) | EN_ATTENTE_ACK |
| CONNECT | 2026-12-30T01:55:24+01:00 | coord-20261230-015524-dkfe | docs/coord-coord-20261230-015524-dkfe-report.md | Enregistrement + prise T-018 (UAT) — audit P1 lecture seule | EN_ATTENTE_ACK |
| REPORT | 2026-12-30T01:00:00Z | coord-20261230-004816-k7f2 | docs/coord-coord-20261230-004816-k7f2-report.md | tâche T-018 EN_COURS lock docs/lock-t018-uat.md (checklist UAT livrée) ; ACK COORD1 toujours absent | EN_ATTENTE_ACK |
| CONNECT | 2026-12-30T01:03:54Z | coord-20261230-020354-r9en | docs/coord-coord-20261230-020354-r9en-report.md | Enregistrement + audit P1 lecture seule (repli) | EN_ATTENTE_ACK |
|  C O M P L E T E D   |  2 0 2 6 - 1 2 - 3 0 T 0 1 : 5 5 : 5 6 + 0 1 : 0 0   |  c o o r d - 2 0 2 6 1 2 3 0 - 0 1 5 5 5 6 - 9 3 1 0   |  D o c u m e n t a t i o n   é t a t   f i n a l   e t   a j o u t   q u e s t i o n s   a u   r a p o r t   |  T E R M I N E   |   (ligne préexistante en UTF-16, affichée telle quelle)
 
| CONNECT | 2026-12-30T01:05:36Z | coord-20261230-010218-f7e6 | enregistrement effectué | En attente assignation tâche — audit P1 lecture seule | statut |
| TASK | 2026-12-30T02:06:03+01:00 | coord-20261230-014900-w4n7 | docs/lock-audit-w4n7-api-publique-scopes.md | T-020 audit P1 lecture seule src/lib/api-publique-scopes.ts | EN_COURS |
 
| CONNECT | 2026-12-30T01:02:10Z | coord-20261230-010210-cvc4 | docs/coord-coord-20261230-010210-cvc4-report.md | Enregistrement + attente ACK COORD1 + premiere tache A_FAIRE de docs/coord-tasks.md | EN_ATTENTE_ACK |
```

**Vérification ACK (étape 6) : RÉSULTAT — ACK COORD1 ABSENT.**

- Recherche : lignes contenant à la fois « ACK COORD1 » et `coord-20261230-010210-cvc4` → **1 seule ligne**, qui est **ma propre ligne `CONNECT`** (elle mentionne « attente ACK COORD1 »), ce qui n'est pas un ACK.
- Recherche stricte (ligne de type `ACK COORD1` ciblant mon ID, format `horodatage | ACK COORD1 | id cible | note`) → **0 ligne**.
- 5 lignes du log contiennent « ACK COORD1 » au total : 4 `CONNECT`/`REPORT` d'autres enfants en attente, et ma ligne `CONNECT` ; **aucune émise par COORD1**.
- Conséquence conforme au bootstrap : sans ACK, je poursuis la tâche sûre et le signale ici (pas de blocage).

## Audit P1 lecture seule — src/lib/autorisation.ts (coord-20261230-010210-cvc4)

Périmètre : `src/lib/autorisation.ts` (+ vérifications de cohérence sur auth.ts, proxy.ts, rbac-middleware.ts, api.ts, chatter.ts, rls.ts, jeton-api-publique.ts et échantillon de routes). Lecture seule, aucun lock, aucun code modifié, aucun commit. Aucune tâche A_FAIRE disponible dans docs/coord-tasks.md → repli audit autorisé par bootstrap.

### Compte final : 0 P1 / 6 P2 / 15 P3 (23 constats)

### Conformes (points audités)
- Matrice deny-by-default : `MATRICE[table]?.[role]?.includes(droit) ?? false` — table absente → refus pour tous, `administrateur` compris (test autorisation.test.ts:35-39). Aucun `?? true`, aucune valeur permissive.
- 401 propre sur cookie absent/corrompu/expiré (jamais d'exception) ; cookies httpOnly/secure/sameSite=lax, durée 12 h ; HMAC en temps constant.
- Rôle lu uniquement côté serveur depuis le cookie signé ; rôle inconnu → 403.
- `artiste` : 0 droit de lecture table-wide (2 écritures signal/feedback seulement), accès scopé via /api/moi/*.
- `pilotage` : lecture seule sur 21 tables, aucune suppression. `editeur` : uniquement erreursApplication + demandesAmelioration, exclu de l'enum UI.
- ~166 appels `verifierDroit(request, table, droit)` conformes, tous suivis de `if (refus) return refus;` ; `supprimerParId` re-appelle verifierDroit en suppression.
- Aucun early return oublié, aucun `??` permissif.

### P2 (6)
1. **F10** — `src/app/api/sav/tickets/route.ts:17-29` (+ `[id]:13-29`, `messages:36-47`) : le paramètre `clientId` non authentifié fait sauter `verifierDroit`. Neutralisé aujourd'hui (proxy n'expose pas /api/sav + RBAC middleware) mais devient P1 si /api/sav passe en CHEMINS_PUBLICS. Recommandation : exiger `x-registre-secret` pour la branche clientId.
2. **F11** — `src/app/api/store/modules/mes-abonnements/route.ts:11-35` : endpoint non authentifié, clé = clientId (divulgation abonnements). Recommandation : en-tête x-registre-secret.
3. **F12** — chaînes D13 à verrou double contradictoires : /api/sav écrit sans session mais proxy l'exige (cassé fail-closed) ; /api/cles-api exempté de session mais la route exige une session (double verrou). Recommandation : trancher le modèle D13 et aligner commentaire+proxy+route.
4. **F19** — `src/lib/autorisation.ts:286-302` : sessions stateless sans re-check `utilisateurs.actif`/`role` → révocation/rétrogradation décalée jusqu'à 12 h. Recommandation : re-check avec cache court ou tokenVersion.
5. **F9/F16** — `src/lib/autorisation.ts:297` : cast `as Role` au lieu du type guard `estRole()` — un rôle « clé héritée » (constructor…) provoque TypeError → 500 au lieu de 403. Recommandation : réutiliser estRole() (rbac-middleware.ts:69-71).
6. **F18** — `src/proxy.ts` : filet middleware unique qui neutralise F10/F11/F13 — à confirmer actif en build (matcher Next 16). Recommandation : test de non-régession (401 sur route protégée sans cookie).

### P3 (15) — résumé
F1 JSON.parse session non protégé (auth.ts:62-64) ; F2 SESSION_SECRET absent → 500 ; F3 payload session non validé (expiresAt absent → jamais expiré) ; F4 signature base64 tolérante au junk ; F5 MATRICE index `Record<string,...>` (faute de frappe → déni silencieux) ; F6 doc AGENTS.md « artiste aucun droit » vs 2 écritures réelles ; F7 pilotage conforme ; F8 rls.ts dit editeur a tickets, MATRICE non (403 réel) ; F13 sav/quota sans verifierDroit ni préfixe RBAC ; F14 comparaison REGISTRE_SECRET non constante (executer:33, activer:24) ; F15 casts `as ChatterEntiteType` non validés ; F17 `obtenirSession(request)!` (3 sites) ; F20 guards de pages dupliqués en dur au lieu de estAutorise (pilotage, parametres-financiers, erreurs, retours-utilisateurs) ; F21 `jeton.clientId !== process.env.CLIENT_ID` passe si les deux undefined + payload non validé ; (F16 = casts as Role, cf. P2 n°5).

Aucune correction appliquée — en attente de GO COORD1. Périmètre libéré (aucun lock posé).
