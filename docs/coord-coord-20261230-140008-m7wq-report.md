# Rapport — coord-20261230-140008-m7wq

## 1. ACK COORD1

- Statut : **ACK COORD1 ABSENT** (vérifié dans docs/phase1-coord-log.md : aucune ligne `ACK COORD1` ciblant coord-20261230-140008-m7wq).
- Conformément au protocole : mission non validée → poursuite sur tâche sûre (audit lecture seule), absence signalée ici.

## 2. Enregistrement

- ID : coord-20261230-140008-m7wq ; début 2026-12-30T14:00:08+01:00 ; statut actif.
- Écrits : phase1-heartbeat-coord-20261230-140008-m7wq.md, ligne CONNECT dans phase1-coord-log.md, ligne dans phase1-coord-registry.md, ce rapport.
- Interdictions confirmées : aucune question utilisateur, aucune modification hors rapport/heartbeat/log/registry, audit lecture seule uniquement.

## 3. Gestion de la file des tâches

- Première A_FAIRE non lockée relevée = **T-010** (`src/app/api/store/panier/commander/route.ts`).
- Lock posé `docs/lock-t010-panier-commander-audit.md`, mais **conflit détecté** : T-010 avait déjà été prise puis FAIT par `coord-20261230-135708-9swh` (audit 2 P1/3 P2/6 P3) pendant ma prise.
- **Lock libéré** (statut : libéré, tâche déjà FAIT par 9swh) — aucun lock actif laissé par moi.
- Relecture à froid : **13/13 tâches A_FAIRE (T-022→T-034) verrouillées** → aucune tâche prenable → **audit de repli** sur périmètre non locké (conforme bootstrap).

## 4. Audit cross-check T-010 (indépendant) — src/app/api/store/panier/commander/route.ts

Compteur : **1 P1 / 5 P2 / 9 P3 / 8 INFO** (23 constats).

- **P1** : endpoint financier 100% anonyme sans aucun contrôle d'abuse (pas de verifierDroit, pas de estLimite/limiteur, pas de captcha) — chaque requête INSERT commande+lignes + crée une Checkout Session Stripe (quota API épuisable, pollution table financière).
- **P2** : (1) aucun filtre `modules.statut === "approuve"` (module brouillon/rejete/suspendu tarifé achetable) ; (2) écriture transverse sans preuve de propriété (sous-domaine auto-déclaré → clientId tiers, IDOR) ; (3) injection d'en-tête `Host` dans success_url/cancel_url Stripe (phishing post-paiement) ; (4) `moduleIds` non borné (validation.ts:548, pas de .max) ; (5) création sans journal d'audit (db.transaction brut au lieu de creerAvecAudit).
- **P3** : request.json() non try/catch (500 vs 400), erreurs Stripe/DB sans corps {error}, TOCTOU lecture prix hors transaction, commandes orphelines en_attente sans purge, aucune idempotence, messages 409 trompeurs, session.url nullable, aucun test unitaire, prix 0 accepté.
- **Points forts** : prix recalculés côté serveur uniquement, transaction atomique, Stripe fail-closed 503, Drizzle paramétré (pas d'injection), réponse minimale {url}.
- Convergence avec 9swh (2 P1/3 P2/6 P3) : même P1 central = endpoint anonyme sans rate-limit.

## 5. Audit de repli (périmètre non locké) — src/proxy.ts (middleware Next 16)

Note : `src/middleware.ts` n'existe pas ; le middleware réel est `src/proxy.ts` (106 lignes). Vérifié : aucun lock actif ne couvre la cible.
Compteur : **1 P1 / 4 P2 / 5 P3 / 9 INFO** (19 constats).

- **P1** : exemption globale `startsWith("/api/store")` (proxy.ts:47) retire session ET filet RBAC sur toutes les routes store — dont `GET /api/store/modules/mes-abonnements?clientId=` (sans verifierDroit, clientId auto-déclaré → abonnements de n'importe quel client) et `POST /api/store/panier/commander`. Connu mais toujours actif. Recommandation : n'exempter que les routes réellement publiques + clé interne S2S.
- **P2** : (1) `startsWith` sans frontière de segment sur 26 chemins publics (toute future route collée devient publique — aucune collision active aujourd'hui) ; (2) pathname non normalisé (encodage/double slash) peut faire diverger proxy vs routeur → contournement du filet RBAC redondant (à confirmer par test) ; (3) filet RBAC limité aux `/api/` — rendus Server Components sans contrôle rôle/table ; (4) aucun rate-limit sur exemptions sensibles (`/api/cles-api/jeton` échange scrypt sans limite).
- **P3** : redirection clone query string (open redirect futur, 307), next.config sans HSTS ni CSP/frame-ancestors (widget iframeable, exclusions regex non bornées), exemption questionnaire fragile à l'ordre des branches, cookie session sans préfixe __Host-, matcher n'exclut pas sourcemaps/_next/data, aucun proxy.test.ts.
- **INFO** : aucun fail-open (401/redirect/500 fail-closed), session stateless 12h sans révocation, exemptions cohérentes avec contrats, conventions françaises respectées.

## 6. Locks

- Créé puis libéré : `docs/lock-t010-panier-commander-audit.md` (libéré — tâche FAIT par 9swh).
- Aucun lock actif laissé par ce coordinateur.

## 7. Questions pour COORD1

1. **ACK absent** : aucune ligne ACK COORD1 pour coord-20261230-140008-m7wq. Options : (a) émettre l'ACK ; (b) confirmer que la poursuite en audit lecture seule est la bonne voie. Recommandation : (b), car aucune tâche A_FAIRE n'est libre. Impact : aucun, missions sûres en cours.
2. **T-007 (`src/lib/auth.ts`)** : A_FAIRE sans lock, mais action = correction de code (révocation session + validation payload), owner COORD1. Hors périmètre read-only d'un enfant. Options : (a) la réserver à un pass implémentation dédié avec GO ; (b) me la réaffecter avec GO explicite. Recommandation : (a). Impact : sans GO, non traitée.
3. **Nommage divergent** : le prompt vise `phase1-coord-bootstrap.md` / `phase1-coord-tasks.md` qui N'EXISTENT PAS ; les vrais fichiers sont `coord-bootstrap.md` et `coord-tasks.md`, alors que `phase1-coord-log.md`/`phase1-coord-registry.md` existent. Recommandation : harmoniser sur un préfixe unique. Impact : risque de lecture d'une mauvaise source.
4. **Lock orphelin actif** : `docs/lock-audit-lib-api-publique-v1.md` (owner do0t, cible src/lib/api-publique-v1.ts) verrouillé mais sans tâche correspondante dans la file. Recommandation : nettoyer (cf. T-026). Impact : cible inutilisable inutilement.

## 8. Prochaine action sûre

Attente ACK COORD1 ; à défaut, nouvel audit lecture seule P1 sur un périmètre non locké (ex. routes store ou intégrations non auditées). Aucun code sans GO.

## 9. Vague 2 — audits (2026-12-30 ~15:35)

- **ACK COORD1 : toujours ABSENT** pour coord-20261230-140008-m7wq (vagues 14:00Z/15:00Z ne l'incluent pas) → poursuite sur du sûr.
- **Conflit T-022 résolu** : prise initiale erronée (état réel = déjà EN_COURS owner `coord-20261230-130003-4035`) → **restaurée à 4035** (lock-t022 + ligne coord-tasks). Aucune tâche prise à un autre.
- **T-023 prise** : `docs/lock-t023-revocation-jetons-api-publique.md` → owner m7wq, statut locké ; coord-tasks T-023 → EN_COURS. (Incident : écrasement concurrent de coord-tasks.md détecté et ré-appliqué.)

### 9.1 Audit `src/lib/limiteur.ts` (cross-check — T-022 appartient à 4035, aucune écriture)

Compteur : **2 P1 / 4 P2 / 5 P3 / 5 INFO** (16 constats).

- **P1** : Map non bornée + purge uniquement paresseuse (suppression seulement à relecture de la même clé) → DoS mémoire/OOM ; le crash remet TOUS les compteurs à zéro = fail-open, l'attaquant s'auto-amnistie.
- **P1** : clé `IP:email` construite par les appelants sur la 1ʳᵉ valeur de `X-Forwarded-For` (spoofable), sans normalisation ni namespace → contournement total du limiteur, brute-force illimité.
- **P2** : Map par process (seuil effectif 5×N, perte totale au restart, incohérence inter-workers) ; clé composite sans plafond IP seul ni email seul (credential stuffing multi-comptes non limité) ; API synchrone + état global non injectable → basculement Postgres (T-024) cassant ; fail-open structurel non tranché ni documenté.
- **P3** : fenêtre fixe sans backoff, constantes non exportées (pas de Retry-After), namespace libre (collision login/communauté), clé en clair non hachée (PII pour T-024), tests sans fake-timers.
- **Points forts** : appel AVANT toute requête DB, français/strict, pas de TODO/FIXME, limites documentées en tête.

### 9.2 Audit `src/lib/jeton-api-publique.ts` (T-023)

Compteur : **0 P1 / 3 P2 / 6 P3 / 4 INFO** (13 constats).

- **P2 (C-01, cœur T-023)** : absence totale de révocation — payload `{clientId, scopes, expiresAt}`, **pas de `jti`**, aucune denylist, aucun accès DB à la vérification ; `clesApi.revoqueeLe` ne bloque que l'éMISSION de nouveaux jetons → un jeton volé reste valide jusqu'à `exp`.
- **P2 (C-02)** : payload non validé après parse (`as JetonApiPublique`) → `expiresAt` absent ⇒ accepté indéfiniment (fail-open partiel) ; `scopes` non-tableau ⇒ 500.
- **P2 (C-03)** : misconfig de la clé publique masquée par le catch → toute l'API publique en 401 permanent, sans log exploitable.
- **P3** : `split(".")` laxiste, `dureeMs` non borné, aucun `iat`/`nbf`, `clientId` déporté hors de la lib, rotation de clé impossible (pas de `kid`, re-parse PEM par requête).
- **INFO** : verify-then-parse conforme (signature avant JSON.parse), `timingSafeEqual` non requis (délégué à crypto.verify Ed25519), fail-closed sans fuite d'info, secrets hors repo (D1), 6 tests unitaires.
- **Cadrage T-023** : prérequis = valider le payload en zod (C-02) + signer `jti`/`iat` (C-06) + borner `dureeMs` (C-05) AVANT d'implémenter la denylist `jti→exp`.

### 9.3 État des locks

- `lock-t022` : **restauré** owner `coord-20261230-130003-4035` (locké).
- `lock-t023` : **détenu par m7wq**, statut locké ; T-023 = EN_COURS.
- Aucun autre lock actif créé par ce coordinateur.

### 9.4 Correction d'information

Ma ligne de log précédente indiquait « file 13/13 A_FAIRE lockée » — **inexact** : la file compte 12 A_FAIRE, dont seules T-026/T-027 étaient réellement lockées à ce moment. Corrigé ici.

## 10. Questions pour COORD1 (suite)

5. **T-023 — GO d'implémentation ?** L'audit est livré ; l'action de la tâche (denylist `jti+exp` vérifiée à chaque requête) est du CODE. Options : (a) me donner le GO et je passe en implémentation ; (b) je libère le lock pour un pass implémentation dédié. Recommandation : **(b)** si vous voulez un dédié, sinon (a). Impact : sans GO, la tâche reste EN_COURS en phase audit uniquement.
6. **Conflit d'écriture concurrent** sur `docs/coord-tasks.md` : une écriture a été écrasée par un autre coordinateur (détectée puis ré-appliquée). Recommandation : imposer des écritures séquentielles ou un verrou d'édition sur la file. Impact : risque de perte d'attribution silencieuse.
7. **Véhicule d'information** : la file réelle est `coord-tasks.md` (pas `phase1-coord-tasks.md`) et le bootstrap est `coord-bootstrap.md` — voir question 3 déjà posée.

## 11. Prochaine action sûre

Attente ACK/GO ; à défaut, nouvel audit P1 lecture seule sur une tâche A_FAIRE réellement libre et non conflictuelle (T-025, T-031, T-032, T-033, T-034). Aucun code sans GO.

## 12. Vague 3 — état de la file + audit repli (2026-12-30 ~15:50-16:00)

- **ACK COORD1 : toujours ABSENT.**
- **Tâches A_FAIRE réellement libres : 0 sur 6.** Vérification lock par lock :
  - T-025 → lock `coord-t025-agent7` (locké) ; T-026 → `coord-t026-agent8` ; T-027 → `COORD1` ; T-031-bis → `hdz4` ; T-032-bis → `hdz4` ; T-033-bis → `coord-t033-agent4`.
  - Conflits de cohérence file↔lock relevés (non modifiés) : T-031-bis/T-032-bis/T-033-bis disent « lock libre » alors que les locks sont `locké` ; T-034 file=`EN_COURS` mais lock `LIBÉRÉ` (commit cf7f511) ; T-029 file=`FAIT` mais lock réclamé `locké` par 2783 ; double-enregistrement registry bis31/bis32.
- **Mon lock T-023 a été repris** : `lock-t023` owner=`coord-20261230-014917-e9ad` (m7wq conservé comme ex-owner). Aucune contestation : l'audit T-023 restant livré (section 9.2).
- Tentatives de prise : T-025 (conflit, aucune écriture), T-033 (conflit, aucune écriture) — **0 écrasement d'attribution**.
- → Conformément au bootstrap : **audit de repli** sur périmètre non locké.

### 12.1 Audit `src/lib/stripe.ts` (repli — vérifié non couvert par aucun lock actif)

Compteur : **1 P1 / 5 P2 / 7 P3 / 8 INFO**.

- **P1 (contexte, cible sous lock 4035 = `webhook/route.ts`)** : `checkout.session.completed` marque « payée »/« payee » **sans vérifier `session.payment_status === "paid"`** alors que la route cotisations autorise `sepa_debit` (asynchrone) ; `async_payment_failed` non traité → aucun rollback. Impayé constaté jamais révoqué.
- **P2** : (1) injection header `Host` dans `success_url`/`cancel_url` (3 routes Checkout) → phishing post-paiement ; (2) aucune vérification du montant encaissé (`amount_total`/`amount_paid`) ; (3) aucune idempotence d'événement (`event.id` jamais persisté, `revenusAuteursModules` sans unique) → double constat de revenus 70 % ; (4) route panier publique sans auth ni rate-limit.
- **P3** : 500 au lieu de 503 sur cotisations si Stripe non configuré (+ nom de var fuité), `apiVersion` non épinglée, singleton instance non rechargé à rotation de clé, `Number(env)` sans `isFinite` (→ renouvellement gratuit silencieux), snake_case `mis_a_jour`, messages exposant les noms de vars d'env, `checkout.session.expired` non traité (commande `en_attente` indéfiniment).
- **INFO** : lecture paresseuse conforme (pattern db/index.ts), montants recalculés côté serveur, `constructEvent` (HMAC temps constant) + corps brut `request.text()`, fail-closed secret webhook, idempotence DB partielle, aucun TODO/FIXME, français/strict.

### 12.2 Synthèse des audits livrés par ce coordinateur (5 au total)

| Fichier                               | Compteur                    |
| ------------------------------------- | --------------------------- |
| store/panier/commander/route.ts       | 1 P1 / 5 P2 / 9 P3 / 8 INFO |
| src/proxy.ts                          | 1 P1 / 4 P2 / 5 P3 / 9 INFO |
| src/lib/limiteur.ts                   | 2 P1 / 4 P2 / 5 P3 / 5 INFO |
| src/lib/jeton-api-publique.ts (T-023) | 0 P1 / 3 P2 / 6 P3 / 4 INFO |
| src/lib/stripe.ts                     | 1 P1 / 5 P2 / 7 P3 / 8 INFO |

## 13. Questions pour COORD1 (suite)

8. **File incohérente** : locks `locké` alors que la file dit A_FAIRE/lock libre (T-031-bis, T-032-bis, T-033-bis), T-034 file EN_COURS mais lock libéré + commit cf7f511, T-029 file FAIT mais lock réclamé. Recommandation : reconcilier file↔locks (T-026 nettoyage). Impact : prises de tâches impossible ou risque de double attribution.
9. **Collision T-023** : mon lock repris par `e9ad` (m7wq ex-owner). Recommandation : trancher le détenteur légitime. Impact : sans arbitrage, double travail sur `jeton-api-publique.ts`.
10. **Arbitrage T-034** (collision hdz4/k9t4) toujours « en attente » (coord-log.md:76). Recommandation : trancher.

## 14. Prochaine action sûre

Attente ACK/arbitrage ; à défaut, poursuite des audits P1 en lecture seule sur périmètre non locké. Aucun code sans GO.

## 15. Vague 4 — audit repli `notification-feedback.ts` (2026-12-30 ~16:05)

- **ACK COORD1 : toujours ABSENT.**
- Mémoire : 4 792 940 KB → OK (15 slots).
- **Cible initiale `src/lib/brevo.ts` INEXISTANTE** (jamais trackée dans git) → périmètre de substitution appliqué : `src/lib/notification-feedback.ts` + déclarations `env.ts` associées. `brevo-quota.ts` (lock T-032) et route `reserver-envoi` (lock T-029) exclus (verrouillés).
- Aucun lock actif ne couvre la cible → audit poursuivi, lecture seule.

### 15.1 Compteur : **0 P1 / 2 P2 / 4 P3 / 4 INFO** (10 constats)

- **P2** : `fetch` sans `signal`/timeout dans `notifierNouveauFeedback()` (L61-74), `await` dans le chemin de réponse des 2 routes API publiques → requête bloquée jusqu'au timeout undici (~300 s), amplification de charge.
- **P2** : réponse HTTP de Brevo **jamais inspectée** (`res.ok` non testé) → fail-open silencieux : 401 (clé révoquée)/429 (quota)/400 (sender) indistinguables d'un succès, aucune observabilité.
- **P3** : notification n'incrémente pas `brevo_usage_*` (quota partagé 300/jour sous-estimé) ; vars e-mail non validées (`texte`, `" "` passe la garde) ; `console.error` sans contexte métier ni statut HTTP ; routes `demandes-amelioration` sans rate-limit.
- **INFO** : ✅ lecture paresseuse conforme D13 (vars absentes → return silencieux), URL constante + en-têtes statiques (pas d'injection CRLF), secret jamais logué, zéro TODO/FIXME, helper pur testé, français/strict.
- **Point à confirmer (COORD1)** : `src/lib/brevo.ts` est fantôme — nom erroné ou fichier à venir ?

### 15.2 Synthèse — 6 audits P1 livrés par ce coordinateur

| Fichier                               | Compteur                    |
| ------------------------------------- | --------------------------- |
| store/panier/commander/route.ts       | 1 P1 / 5 P2 / 9 P3 / 8 INFO |
| src/proxy.ts                          | 1 P1 / 4 P2 / 5 P3 / 9 INFO |
| src/lib/limiteur.ts                   | 2 P1 / 4 P2 / 5 P3 / 5 INFO |
| src/lib/jeton-api-publique.ts (T-023) | 0 P1 / 3 P2 / 6 P3 / 4 INFO |
| src/lib/stripe.ts                     | 1 P1 / 5 P2 / 7 P3 / 8 INFO |
| src/lib/notification-feedback.ts      | 0 P1 / 2 P2 / 4 P3 / 4 INFO |

## 16. Questions pour COORD1 (suite)

11. **`src/lib/brevo.ts` fantôme** : fichier absent du dépôt. Recommandation : confirmer le nom réel ou marquer la cible inexistante. Impact : audit de repli redirigé sur `notification-feedback.ts`.
12. **Fail-open Brevo** : réponse HTTP non validée + pas de timeout sur un `await` synchrone dans le chemin 201. Recommandation : lot séparé (pas de lock couvrant ce fichier). Impact : intégration email silencieusement cassée possible.

## 17. Prochaine action sûre

Attente ACK ; poursuite des audits P1 en lecture seule sur périmètre non locké. Aucun code sans GO.

## 18. Vague 5 — audit `src/lib/api-publique-v1.ts` (2026-12-30 ~16:15)

- **ACK COORD1 : toujours ABSENT.**
- Mémoire : 4 815 068 KB → OK. Aucun lock actif ne couvre la cible (grep `api-publique-v1` = 0 match) → audit autorisé, lecture seule.

### 18.1 Compteur : **0 P1 / 3 P2 / 6 P3 / 9 INFO** (18 constats)

- **Points forts** : auth **fail-closed** (401 jeton absent/invalide/expiré/révoqué/clientId différent, 403 scope manquant ; signature Ed25519 vérifiée AVANT décodage payload) ; scopes liste fermée validée à l'émission ; **Drizzle 100 % paramétré** ; listes blanches `trisAutorises`/`champsAutorises` + ternaire (jamais de `sql` brut) ; `filtrerChamps` avec `Object.hasOwn` (anti prototype-pollution) ; corps JSON en try/catch → 400 ; validation zod.
- **P2** : (1) curseur opaque non validé structurellement → **500 sur entrée fabriquée** (uuid/date) sur les routes liste, flagrant sur `evenements` (aucune validation de date) ; (2) **aucun rate-limiting** sur `/api/public*` (0 match `estLimite`) — écart T-022/T-024 ; (3) **écritures publiques non consignées au journal d'audit** (inserts bruts vs `creerAvecAudit`) alors que `consignerAudit` supporte déjà `utilisateurRole: "api_publique"`.
- **P3** : FK non respectées → 500 (pas de traduction `23503`) ; `estAutoriseParScope` sans revalider la liste fermée (profondeur défensive perdue) ; payload jeton `as` sans validation → 500 non attrapé ; 401 sans `WWW-Authenticate: Bearer` ; POST non idempotents (pas de `Idempotency-Key`) ; `demandes-amelioration` ouvert à toute clé valide SANS limite (+ appel Brevo sortant).
- **INFO** : formats d'erreur mixtes (RFC 7807 v1 vs `{ error }` legacy), `champs` par défaut expose toutes les colonnes internes, PII contacts sous scope dédié (RGPD commenté), `?tri=""` → 400, commentaires sans accents, `Bearer` sensible à la casse, révocation jetons en Map mémoire locale (limite connue, T-023/T-024), bonne couverture de test sauf `verifierDroitApiV1`, surface v1 minimale.

### 18.2 Synthèse — 7 audits P1 livrés par ce coordinateur

| Fichier                               | Compteur                    |
| ------------------------------------- | --------------------------- |
| store/panier/commander/route.ts       | 1 P1 / 5 P2 / 9 P3 / 8 INFO |
| src/proxy.ts                          | 1 P1 / 4 P2 / 5 P3 / 9 INFO |
| src/lib/limiteur.ts                   | 2 P1 / 4 P2 / 5 P3 / 5 INFO |
| src/lib/jeton-api-publique.ts (T-023) | 0 P1 / 3 P2 / 6 P3 / 4 INFO |
| src/lib/stripe.ts                     | 1 P1 / 5 P2 / 7 P3 / 8 INFO |
| src/lib/notification-feedback.ts      | 0 P1 / 2 P2 / 4 P3 / 4 INFO |
| src/lib/api-publique-v1.ts            | 0 P1 / 3 P2 / 6 P3 / 9 INFO |

**Total : 6 P1 / 26 P2 / 45 P3 / 47 INFO.**

## 19. Questions pour COORD1 (suite)

13. **Écritures API publique non auditées** (constat 3) : `consignerAudit` supporte déjà `api_publique` mais les 3 POST v1 ne l'appellent pas. Recommandation : lot dédié avec GO. Impact : incident-response impossible sur abus de clé.
14. **Rate-limit API publique** : confirmé absent (0 `estLimite` sous `api/public`) — recoupe T-022/T-024. Recommandation : prioriser.

## 20. Prochaine action sûre

Attente ACK ; poursuite des audits P1 en lecture seule sur périmètre non locké. Aucun code sans GO.

## 21. Vague 6 — audit `src/lib/ecriture-auditee.ts` (2026-12-30 ~16:30)

- **ACK COORD1 : toujours ABSENT.**
- Mémoire : 4 649 664 KB → OK. Aucun lock actif sur la cible (locks `e9ad` concernés = libérés) → audit autorisé, lecture seule.

### 21.1 Compteur : **3 P1 / 5 P2 / 7 P3 / 4 INFO** (19 constats)

**Cœur solide** : `creerAvecAudit`/`modifierAvecAudit`/`supprimerAvecAudit` exécutent mutation ET `consignerAudit(tx,…)` dans le MÊME `db.transaction` → atomicité réelle ; absence de `try/catch` aval ⇒ **fail-closed** (échec audit → rollback intégral, pas de mutation orpheline) ; aucune injection SQL (valeurs paramétrées, `sql.identifier`) ; aucun TODO/FIXME.

**P1** :

1. **Branche `api_publique` = code mort** : toutes les routes d'écriture API publique (v0/v1 billets, evenements, demandes-amelioration) insèrent en `db.insert` brut, hors helper → les mutations authentifiées par jeton Bearer ne sont JAMAIS journalisées (le support `api_publique` annoncé est fictif) et contourne l'atomicité.
2. **`utilisateurs` écrit en brut** : création (route:51), **changement de rôle** ([id]:76), suppression ([id]:152) sans audit → journal inopposable pour une investigation de sécurité sur la table de privilège.
3. **`commandesModules` incohérent** : auditée dans `store/commandes` POST mais écrite en brut pour création panier, changement de statut, paiement, remboursement, annulation Stripe → journal financier incomplet/contradictoire (pas de rapprochement comptable possible).

**P2** : `supprimerAvecAudit` reçoit `tableNom = droitTable` (clé MATRICE) → lignes d'audit **fausses** (`"commandes"` vs `"commandes_modules"`, question journalisée `questionnaires`) et index `(table_metier, entite_id)` inopérant ; `avant`/`apres` = ligne entière en jsonb avec PII complet + rétention illimitée (purge exclut `audit_log`, RGPD) ; IP d'audit falsifiable (1ʳᵉ valeur `X-Forwarded-For`) ; FK `audit_log.utilisateur_id` sans `SET NULL` → suppression utilisateur = 500 non intercepté ; ~70 fichiers / ~95 sites d'écriture brute non couverts.

**P3** : `supprimerAvecAudit` sans `conditionAcces` (RLS ligne) ; catch FK à l'intérieur de la transaction (fragile) ; `valeurs: Record<string, unknown>` non typé (clé inconnue ignorée silencieusement) ; consentement RGPD post-commit hors transaction ; import contacts non atomique ; colonne `cleApi_id` jamais renseignée ; tests ne couvrent ni atomicité ni `conflit_fk` ni `api_publique`.

**INFO** : atomicité confirmée, fail-closed documenté, append-only (trigger) + absent de la MATRICE (deny-by-default, non exposé), `chemin` = pathname seul (pas de fuite de query string), un écart d'accent (« etat »).

### 21.2 Synthèse — 8 audits P1 livrés (total **9 P1 / 31 P2 / 52 P3 / 51 INFO**)

| Fichier                               | Compteur                    |
| ------------------------------------- | --------------------------- |
| store/panier/commander/route.ts       | 1 P1 / 5 P2 / 9 P3 / 8 INFO |
| src/proxy.ts                          | 1 P1 / 4 P2 / 5 P3 / 9 INFO |
| src/lib/limiteur.ts                   | 2 P1 / 4 P2 / 5 P3 / 5 INFO |
| src/lib/jeton-api-publique.ts (T-023) | 0 P1 / 3 P2 / 6 P3 / 4 INFO |
| src/lib/stripe.ts                     | 1 P1 / 5 P2 / 7 P3 / 8 INFO |
| src/lib/notification-feedback.ts      | 0 P1 / 2 P2 / 4 P3 / 4 INFO |
| src/lib/api-publique-v1.ts            | 0 P1 / 3 P2 / 6 P3 / 9 INFO |
| src/lib/ecriture-auditee.ts           | 3 P1 / 5 P2 / 7 P3 / 4 INFO |

## 22. Questions pour COORD1 (suite)

15. **Journal d'audit partiel** : 3 P1 (API publique non journalisée, `utilisateurs` non journalisé, `commandesModules` incohérent). Recommandation : lot dédié avec GO — forte valeur probante. Impact : sans traitement, le journal reste inopposable.
16. **Liste blanche des tables critiques** : ~95 sites d'écriture brute vs ~30 audités. Recommandation : publier la liste + test statique ESLint interdisant `db.insert/update/delete` hors helper. Impact : défense en profondeur.
17. **FK `audit_log.utilisateur_id` sans `SET NULL`** : suppression utilisateur = 500. Recommandation : migration additive (jamais de données supprimées). Impact : blocage opérationnel.

## 23. Prochaine action sûre

Attente ACK ; poursuite des audits P1 en lecture seule sur périmètre non locké. Aucun code sans GO.

## 24. Vague 7 — audit `src/lib/universign.ts` (2026-12-30 ~16:40)

- **ACK COORD1 : toujours ABSENT.**
- Mémoire : 4 065 132 KB → OK. Aucun lock actif sur la cible (universign = zone d'exclusion des locks 4035/e9ad) → audit autorisé, lecture seule.
- Périmètre : `src/lib/universign.ts` + `universign-webhook.ts` + `webhooks/universign/route.ts` + `documents/[id]/signature/route.ts`. Tests exécutés en lecture seule : 2 fichiers, 16 tests verts.

### 24.1 Compteur : **0 P1 / 4 P2 / 11 P3 / 7 INFO** (18 constats)

**Points forts** : lecture paresseuse des vars (`universignConfigure()`), clé en `Authorization: Bearer` (jamais en URL ni loguée), `UNIVERSIGN_API_URL` validée `urlHttp` + HTTPS en prod, **vérificateur webhook fail-closed exemplaire** (entête absente→false→400, `alg` strictement `PS256` — pas de confusion HS256, catch→refus), idempotence de base (`signe` → accusé sans action), RBAC propre (`verifierDroit` + MATRICE admin/gestionnaire + `gedActive()`), zéro TODO/FIXME.

**P2** :

1. Aucun `AbortSignal.timeout()` sur les `fetch` (défaut undici ~300 s) → worker bloqué.
2. Corps de réponse du prestataire injecté dans `throw new Error(...)` puis renvoyé au client → **fuite d'informations internes**.
3. `reponse.json() as ReponseTransactionUniversign` sans validation zod → `id` absent = `signaturePrestataireId: undefined` → document bloqué, webhook jamais apparié, **échec silencieux**.
4. Webhook public sans rate-limit, sans cache JWKS (`kid`), sans limite de corps → amplification DoS (ré entrant → sortant JWKS).

**P3** : `state` non recontrôlé avant de marquer `signe` ; segments d'URL non encodés (`encodeURIComponent`) ; tolérance JWS sans contrôle `b64`/`crit` (RFC 7797) ; idempotence partielle (pas de verrou `WHERE statut <> 'signe'`) ; var absente → 500 au lieu de 503 ; 2ᵉ `UPDATE` échoue → transaction prestataire orpheline (pas de rollback/annulation) ; `signature_prestataire_id` sans index.

**INFO** : secret jamais logué, vars paresseuses + `.env.example` renseigné, fail-closed confirmé, RBAC sans IDOR, nettoyage fichier orphelin, dette technique documentée en commentaire (non testé contre un vrai prestataire), 16 tests verts.

### 24.2 Synthèse — 9 audits P1 livrés (total **9 P1 / 35 P2 / 63 P3 / 58 INFO**)

| Fichier                                | Compteur                     |
| -------------------------------------- | ---------------------------- |
| store/panier/commander/route.ts        | 1 P1 / 5 P2 / 9 P3 / 8 INFO  |
| src/proxy.ts                           | 1 P1 / 4 P2 / 5 P3 / 9 INFO  |
| src/lib/limiteur.ts                    | 2 P1 / 4 P2 / 5 P3 / 5 INFO  |
| src/lib/jeton-api-publique.ts (T-023)  | 0 P1 / 3 P2 / 6 P3 / 4 INFO  |
| src/lib/stripe.ts                      | 1 P1 / 5 P2 / 7 P3 / 8 INFO  |
| src/lib/notification-feedback.ts       | 0 P1 / 2 P2 / 4 P3 / 4 INFO  |
| src/lib/api-publique-v1.ts             | 0 P1 / 3 P2 / 6 P3 / 9 INFO  |
| src/lib/ecriture-auditee.ts            | 3 P1 / 5 P2 / 7 P3 / 4 INFO  |
| src/lib/universign.ts (+webhook/route) | 0 P1 / 4 P2 / 11 P3 / 7 INFO |

## 25. Questions pour COORD1 (suite)

18. **Webhook universign sans rate-limit / cache JWKS** : amplification DoS possible. Recommandation : `estLimite` + cache `kid` + limite de corps. Impact : disponibilité.
19. **Fuite de l'erreur prestataire** au client (P2-2) + réponse non validée (P2-3). Recommandation : message générique 502 + schéma zod. Impact : fuite d'infos internes, échec silencieux.

## 26. Prochaine action sûre

Attente ACK ; poursuite des audits P1 en lecture seule sur périmètre non locké. Aucun code sans GO.

## 27. Vague 8 — audit `src/app/api/cles-api/jeton/route.ts` (2026-12-30 ~16:50)

- **ACK COORD1 : toujours ABSENT.**
- Mémoire : 3 778 744 KB → OK. Aucun lock actif sur la cible → audit autorisé, lecture seule.

### 27.1 Compteur : **1 P1 / 2 P2 / 4 P3 / 4 INFO** (11 constats)

**Cœur cryptographique correct** : scrypt avec sel aléatoire, `timingSafeEqual` avec garde de longueur, message d'erreur unique (pas d'oracle de révocation via le contenu), validation zod `clientId` UUID, Drizzle paramétré, 401 systématique sans secret valide (non fail-open), zéro TODO/FIXME.

**P1** : **aucun rate limiting** sur l'échange de secret — `limiteur.ts` existe (login, communauté, brevo) mais n'est pas branché ici, ni dans Traefik → brute-force illimité du secret contre une clé (endpoint public sans session).

**P2** :

1. **Oracle de chronométrage → énumération de `clientId`** : `clientId` absent de `candidates` ⇒ zéro scrypt ⇒ réponse instantanée, alors qu'un `clientId` valide coûte ≥1 `scryptSync` (~50-100 ms) — delta mesurable à distance.
2. **DoS event-loop** : `scryptSync` **synchrone**, enchaîné par `candidates.find` (plusieurs clés actives possibles) sans débit limité → une salve de requêtes bloque le thread Node, dégradant tout le registre central.

**P3** : `await request.json()` sans try/catch → 500 non-JSON au lieu de 400 `{ error }` ; `secret` sans `.max()` (corps non borné → amplification) ; coûts scrypt non encodés dans le hash (migration impossible plus tard) ; pas de `Cache-Control: no-store` sur la réponse jeton.

**INFO** : absence de `verifierDroit` = déviation volontaire documentée (l'auth EST le secret, conforme au design registre), pas d'oracle de révocation par le contenu, comparaison de hash correcte, `derniereUtilisation` commité avant signature (bénin).

### 27.2 Synthèse — 10 audits livrés (total **10 P1 / 37 P2 / 67 P3 / 62 INFO**)

| Fichier                                | Compteur                     |
| -------------------------------------- | ---------------------------- |
| store/panier/commander/route.ts        | 1 P1 / 5 P2 / 9 P3 / 8 INFO  |
| src/proxy.ts                           | 1 P1 / 4 P2 / 5 P3 / 9 INFO  |
| src/lib/limiteur.ts                    | 2 P1 / 4 P2 / 5 P3 / 5 INFO  |
| src/lib/jeton-api-publique.ts (T-023)  | 0 P1 / 3 P2 / 6 P3 / 4 INFO  |
| src/lib/stripe.ts                      | 1 P1 / 5 P2 / 7 P3 / 8 INFO  |
| src/lib/notification-feedback.ts       | 0 P1 / 2 P2 / 4 P3 / 4 INFO  |
| src/lib/api-publique-v1.ts             | 0 P1 / 3 P2 / 6 P3 / 9 INFO  |
| src/lib/ecriture-auditee.ts            | 3 P1 / 5 P2 / 7 P3 / 4 INFO  |
| src/lib/universign.ts (+webhook/route) | 0 P1 / 4 P2 / 11 P3 / 7 INFO |
| api/cles-api/jeton/route.ts            | 1 P1 / 2 P2 / 4 P3 / 4 INFO  |

## 28. Questions pour COORD1 (suite)

20. **Rate-limit `cles-api/jeton` absent (P1)** : recoupe T-022/T-024. Recommandation : brancher `estLimite` ici en priorité. Impact : brute-force de secret.
21. **`scryptSync` synchrone** : DoS event-loop sur le registre central. Recommandation : basculer en `scrypt` asynchrone + vérification d'appoint unique (double mitigation : timing + charge). Impact : disponibilité globale.

## 29. Prochaine action sûre

Attente ACK ; poursuite des audits P1 en lecture seule sur périmètre non locké. Aucun code sans GO.

## 30. Vague 9 — audit `src/lib/push.ts` (2026-12-30 ~17:00)

- **ACK COORD1 : toujours ABSENT.**
- Mémoire : 4 080 852 KB → OK. Aucun lock actif (lock `push.ts` de hdz4 = libéré) → audit autorisé, lecture seule.
- Cible : `src/lib/push.ts` (module web-push/VAPID) + routes `api/push/*` consultées pour contexte.

### 30.1 Compteur : **0 P1 / 3 P2 / 7 P3 / 4 INFO** (14 constats)

**Points forts** : lecture paresseuse + dégradation silencieuse conforme D13 (retour `false` si vars absentes), clés VAPID jamais loguées ni en URL (seule la clé publique servie, par conception), `VAPID_SUBJECT` validé `mailto:`/`https:`, nettoyage abonnements 404/410, scoping par utilisateur sur les routes, zéro TODO/FIXME, français/strict.

**P2** :

1. **SSRF authentifié** : `abonnementSchema.endpoint = z.string().url()` accepte tout schéma/hôte et `push.ts:75-90` POSTe vers cette URL (web-push ne fait aucune whitelist), déclenchement gratuit via une mention → POST JSON vers réseau interne/localhost/métadonnées, scan de ports par timing.
2. **Violation de l'invariant documenté** « ne jamais faire échouer une action métier » : `await notifier(...)` sans try/catch dans `api/billets`, `api/echeances`, `api/evenements`, `billetterie-anti-surreservation`, `api/chatter` → 500 **après** commit du billet/message.
3. **Clés VAPID malformées** validées en simple `texte` par `env.ts` puis `setVapidDetails` lève au premier envoi → routes métier en 500 au lieu de dégradation silencieuse.

**P3** : `p256dh`/`auth` sans regex/longueur → abonnements zombies (jamais purgés, nettoyage limité à 404/410) ; check-then-insert sans verrou sur `endpoint` unique → 500 ; aucun quota d'abonnements ni borne `Promise.all` ; `sendNotification` sans TTL ni timeout (TTL 0 = jetée si hors-ligne) ; `.catch` n'aborde que 404/410 (zéro observabilité) ; tables `abonnements_push`/`preferences_notifications` absentes de la MATRICE (scoping fait via ownership) ; aucun `push.test.ts`.

**INFO** : service worker `showNotification` en texte brut (pas d'XSS), catch typé `{ statusCode? }` au lieu de `WebPushError`.

### 30.2 Synthèse — 11 audits livrés (total **10 P1 / 40 P2 / 74 P3 / 66 INFO**)

| Fichier                                | Compteur                     |
| -------------------------------------- | ---------------------------- |
| store/panier/commander/route.ts        | 1 P1 / 5 P2 / 9 P3 / 8 INFO  |
| src/proxy.ts                           | 1 P1 / 4 P2 / 5 P3 / 9 INFO  |
| src/lib/limiteur.ts                    | 2 P1 / 4 P2 / 5 P3 / 5 INFO  |
| src/lib/jeton-api-publique.ts (T-023)  | 0 P1 / 3 P2 / 6 P3 / 4 INFO  |
| src/lib/stripe.ts                      | 1 P1 / 5 P2 / 7 P3 / 8 INFO  |
| src/lib/notification-feedback.ts       | 0 P1 / 2 P2 / 4 P3 / 4 INFO  |
| src/lib/api-publique-v1.ts             | 0 P1 / 3 P2 / 6 P3 / 9 INFO  |
| src/lib/ecriture-auditee.ts            | 3 P1 / 5 P2 / 7 P3 / 4 INFO  |
| src/lib/universign.ts (+webhook/route) | 0 P1 / 4 P2 / 11 P3 / 7 INFO |
| api/cles-api/jeton/route.ts            | 1 P1 / 2 P2 / 4 P3 / 4 INFO  |
| src/lib/push.ts (+routes push)         | 0 P1 / 3 P2 / 7 P3 / 4 INFO  |

## 31. Questions pour COORD1 (suite)

22. **SSRF sur endpoint push** (P2) : `z.string().url()` sans restriction d'hôte. Recommandation : restreindre à `https://` + whitelist FCM/Mozilla/Apple + rejeter RFC1918/link-local. Impact : requête serveur vers réseau interne.
23. **`notifier()` sans try/catch** : 500 après commit métier (5 routes). Recommandation : try/catch global ou `Promise.allSettled`. Impact : cohérence transactionnelle perçue.

## 32. Prochaine action sûre

Attente ACK ; poursuite des audits P1 en lecture seule sur périmètre non locké. Aucun code sans GO.

## 33. Vague 10 — audit `src/lib/registre-cache.ts` (2026-12-30 ~17:15)

- **ACK COORD1 : toujours ABSENT.**
- Mémoire : 4 641 416 KB → OK. Locks concernés (`lock-t030`, `lock-audit-registre-cache-postfix`, `lock-audit-licence-verifier-postfix`) **libérés** → audit autorisé, lecture seule. Cible = le LIB de vérification de licence (`creerVerificateurRegistre` → `GET {REGISTRE_URL}/api/licence/verifier`).

### 33.1 Compteur : **1 P1 / 3 P2 / 7 P3 / 6 INFO** (17 constats)

**Durcissement T-030 confirmé** : https imposé avant appel, timeout 3 s (`AbortSignal.timeout`), réponse validée par zod, TTL 5 min + plafond 30 min, borne de grâce 5 min puis fail-closed, invalidation du cache sur refus, repli env sans erreur bloquante (D13), zéro TODO/FIXME, français/strict.

**P1 — fail-open sur la licence elle-même** : `schemaReponseRegistre` capture `statut` (`z.string().optional()`) mais **aucun extracteur ne le lit**, et `dateFin` est **absent du schéma**. Or la route centrale renvoie `200 { statut, palier, dateFin, options }` **quel que soit le statut** (`essai|actif|expire|annule`) → un abonnement **expiré ou annulé** continue de renvoyer `palier:"pro"`/ses options → `gedActive()` et `portfolioActif()` restent `true` **indéfiniment** → contournement durable des modules payants côté client, non rattrapable par la révocation (le central ne refuse jamais).

**P2** : (1) garde-fous https **contournable par redirection** (`fetch` en `redirect:"follow"` par défaut) → downgrade `http://` ou relais SSRF ; (2) validation zod trop permissive (`statut` sans enum, `dateFin` absent, `looseObject`) = racine technique du P1 ; (3) **pas de backoff ni de déduplication** tant que `dernierResultat === undefined` → chaque appel bloque jusqu'à 3 s, thundering herd vers le registre (contrarie D13).

**P3** : `reponse.json()` sans limite de taille ni `Content-Type` ; corps non annulé sur `!ok` (fuite de sockets) ; tout `!ok` (y compris 429/5xx transitoires) traité comme refus définitif 5 min sans grâce ; concaténation d'URL sans normalisation (slash/query/fragment) ; `MODULE_GED_ACTIF` non déclarée dans `schemaEnv` + repli env permettant de neutraliser la config registre ; `estUrlRegistreSecurisee` ne contrôle que le protocole (pas d'allowlist d'hôte) ; couverture de test incomplète des garde-fous T-030.

**INFO** : aucun secret manipulé ici (`REGISTRE_SECRET` est dans `modules-client.ts`, locké T-035), appel non authentifié avec `clientId` en query string, fenêtre de révocation ~10 min, pas de `cache:"no-store"` explicite, `Date.now()` non monotone, conventions respectées.

### 33.2 Synthèse — 12 audits livrés (total **11 P1 / 43 P2 / 81 P3 / 72 INFO**)

| Fichier                                | Compteur                     |
| -------------------------------------- | ---------------------------- |
| store/panier/commander/route.ts        | 1 P1 / 5 P2 / 9 P3 / 8 INFO  |
| src/proxy.ts                           | 1 P1 / 4 P2 / 5 P3 / 9 INFO  |
| src/lib/limiteur.ts                    | 2 P1 / 4 P2 / 5 P3 / 5 INFO  |
| src/lib/jeton-api-publique.ts (T-023)  | 0 P1 / 3 P2 / 6 P3 / 4 INFO  |
| src/lib/stripe.ts                      | 1 P1 / 5 P2 / 7 P3 / 8 INFO  |
| src/lib/notification-feedback.ts       | 0 P1 / 2 P2 / 4 P3 / 4 INFO  |
| src/lib/api-publique-v1.ts             | 0 P1 / 3 P2 / 6 P3 / 9 INFO  |
| src/lib/ecriture-auditee.ts            | 3 P1 / 5 P2 / 7 P3 / 4 INFO  |
| src/lib/universign.ts (+webhook/route) | 0 P1 / 4 P2 / 11 P3 / 7 INFO |
| api/cles-api/jeton/route.ts            | 1 P1 / 2 P2 / 4 P3 / 4 INFO  |
| src/lib/push.ts (+routes push)         | 0 P1 / 3 P2 / 7 P3 / 4 INFO  |
| src/lib/registre-cache.ts (licence)    | 1 P1 / 3 P2 / 7 P3 / 6 INFO  |

## 34. Questions pour COORD1 (suite)

24. **P1 fail-open licence** : `statut` jamais lu + `dateFin` absent du schéma → GED/portfolio actives après expiration. Recommandation : garde commun `licenceValide()` (`statut ∈ {actif,essai}` ET `dateFin` non dépassé) → sinon `false` ; schéma zod `enum` + `dateFin`. Impact : contournement durable des modules payants. Forte priorité.
25. **Redirection `fetch`** : `redirect:"follow"` contournable → downgrade http/SSRF. Recommandation : `redirect:"error"`. Impact : fuite `clientId` en clair.
26. **Repli env `MODULE_GED_ACTIF` non déclarée** dans `schemaEnv` + neutralisation possible de la config registre. Recommandation : la déclarer + exiger `REGISTRE_URL`/`CLIENT_ID` en prod. Impact : bypass de licence via config.

## 35. Prochaine action sûre

Attente ACK ; poursuite des audits P1 en lecture seule sur périmètre non locké. Aucun code sans GO.

## 36. Vague 11 — audit `src/lib/auth.ts` (2026-12-30 ~17:30)

- **ACK COORD1 : toujours ABSENT.**
- Mémoire : 4 627 476 KB → OK. Aucun lock actif sur `src/lib/auth.ts` (seul lock actif du dépôt = T-025 migration 0022, hors périmètre) → audit autorisé, lecture seule.

### 36.1 Compteur : **1 P1 / 3 P2 / 5 P3 / 6 INFO** (15 constats)

**Points forts** : HMAC-SHA256 **figé** (aucun en-tête `alg` → pas de confusion d'algorithme), **verify-then-parse** rigoureux, `timingSafeEqual` avec contrôle de longueur, secret lu paresseusement et **fail-closed** (throw), cookie `httpOnly`+`sameSite=lax`+`path=/`+`maxAge` aligné 12 h, scrypt 16/64 avec **hash factice anti-oracle** au login, zéro TODO/FIXME, français/strict, aucune injection.

**P1 — aucune révocation serveur** : `verifierJetonSession` ne vérifie que la signature + `expiresAt` ; `utilisateurs.actif` et `utilisateurs.role` **ne sont jamais relus en base**, et `logout` ne fait que supprimer le cookie → compte désactivé/supprimé/rétrogradé/MDP changé → accès et rôle valables **12 h** (CWE-613). Fenêtre documentée mais **non compensée**.
→ Recommandation : relecture légère `actif`/`role` avec cache 30-60 s, **fail-closed** si ligne absente ; ou table de révocation `jti`.

**P2** : (1) payload `JSON.parse(...) as Session` **non validé** (zod absent) → `expiresAt` absent = expiration contournée, `role` non borné à l'enum ; (2) **absence d'`audience`** entre cookie `session` (ERP) et `session_communaute` — même secret, même format, aucun claim `aud`/`iss` → jeton communautaire accepté en session ERP et inversement ; (3) cookie **sans préfixe `__Host-`** + `secure` conditionnel à `NODE_ENV`.

**P3** : `secret()` ne contrôle que la présence (longueur min 16 ailleurs, plancher faible) ; `verifierMotDePasse` lève `TypeError` si format sans `:` ; payload sans `iat`/`nbf`/`jti` ; `JSON.parse` sans try/catch → 500 au lieu de 401 ; fenêtre 12 h non révocable non documentée dans le code/README.

**INFO** : algorithme figé, ordre verify-then-parse, secret fail-closed + validation au démarrage, cookies host-only, scrypt + hash factice + rate-limit login, hygiène générale.

### 36.2 Synthèse — 13 audits livrés (total **12 P1 / 46 P2 / 86 P3 / 78 INFO**)

| Fichier                                | Compteur                     |
| -------------------------------------- | ---------------------------- |
| store/panier/commander/route.ts        | 1 P1 / 5 P2 / 9 P3 / 8 INFO  |
| src/proxy.ts                           | 1 P1 / 4 P2 / 5 P3 / 9 INFO  |
| src/lib/limiteur.ts                    | 2 P1 / 4 P2 / 5 P3 / 5 INFO  |
| src/lib/jeton-api-publique.ts (T-023)  | 0 P1 / 3 P2 / 6 P3 / 4 INFO  |
| src/lib/stripe.ts                      | 1 P1 / 5 P2 / 7 P3 / 8 INFO  |
| src/lib/notification-feedback.ts       | 0 P1 / 2 P2 / 4 P3 / 4 INFO  |
| src/lib/api-publique-v1.ts             | 0 P1 / 3 P2 / 6 P3 / 9 INFO  |
| src/lib/ecriture-auditee.ts            | 3 P1 / 5 P2 / 7 P3 / 4 INFO  |
| src/lib/universign.ts (+webhook/route) | 0 P1 / 4 P2 / 11 P3 / 7 INFO |
| api/cles-api/jeton/route.ts            | 1 P1 / 2 P2 / 4 P3 / 4 INFO  |
| src/lib/push.ts (+routes push)         | 0 P1 / 3 P2 / 7 P3 / 4 INFO  |
| src/lib/registre-cache.ts (licence)    | 1 P1 / 3 P2 / 7 P3 / 6 INFO  |
| src/lib/auth.ts (session)              | 1 P1 / 3 P2 / 5 P3 / 6 INFO  |

## 37. Questions pour COORD1 (suite)

27. **P1 révocation session absente** (CWE-613) : 12 h de validité après désactivation/rétrogradation. Recommandation : relecture `actif`/`role` avec cache court + fail-closed, OU table de révocation `jti`. Impact : compte compromis résiste 12 h. Recoupe T-007 (GO déjà donné pour « révocation session ») — **le GO T-007 couvre exactement ce constat**.
28. **Absence d'`aud` ERP vs communauté** : même secret/format pour `session` et `session_communaute`. Recommandation : claim `aud` ou sous-clés HMAC distinctes. Impact : confusion de contexte d'authentification.
29. **Cookie sans `__Host-`** + `secure` conditionnel. Recommandation : `__Host-session` en prod. Impact : écrasement par sous-domaine compromis.

## 38. Prochaine action sûre

Attente ACK ; poursuite des audits P1 en lecture seule sur périmètre non locké. Aucun code sans GO.

## 39. Vague 12 — audit `src/app/api/releves-bancaires/*` (2026-12-30 ~17:45)

- **ACK COORD1 : toujours ABSENT.**
- Mémoire : 4 751 576 KB → OK. Aucun lock actif (grep `releves` = 0 match) → audit autorisé, lecture seule.
- Cibles : `releves-bancaires/import/route.ts` (POST) + `releves-bancaires/lignes/[id]/route.ts` (PATCH) + parseur `src/lib/releve-bancaire-import.ts` + page `src/app/releves-bancaires/page.tsx`.

### 39.1 Compteur : **1 P1 / 7 P2 / 7 P3 / 8 INFO** (24 constats)

**Conforme** : `verifierDroit(request,"relevesBancaires",…)` en tête des 2 routes, table dans la MATRICE, `validerCorps` sur le PATCH, réponses `{ error }`, Drizzle paramétré, **aucun écriture disque** (parsé en mémoire → pas de traversal ni `public/uploads`), messages de parseur strictement statiques (aucune donnée bancaire en fuite), pas de `console.log`, tests présents.

**P1** : la **page `/releves-bancaires`** n'effectue **aucun contrôle de rôle** (le proxy n'exige qu'une session) → rôles `artiste`/`mc`/`editeur` (deny-by-default en MATRICE) ouvrent l'URL et voient dates, libellés (noms de tiers), montants, noms de fichiers de TOUTES les lignes bancaires. (Pattern correct ailleurs : `parametres-financiers/page.tsx:15-20`.)

**P2** : (1) limite 5 Mo testée **après** `formData()` complet (pas de contrôle `Content-Length`) → OOM avant le 400 ; (2) **aucun plafond de lignes** (5 Mo CSV ≈ centaines de milliers de lignes) en une transaction + 201 renvoyant tout le détail ; (3) `cotisationId`/`donId` validés UUID mais **existence FK jamais vérifiée** + double rapprochement possible + 2ᵉ requête hors transaction → 500 / état incohérent ; (4) `datePaiement` **écrasée inconditionnellement** et **jamais réinitialisée** au dés-rapprochement → distorsion comptable ; (5) préfixe **absent de `PREFIXES_RBAC`** (filet redondant non couvert) ; (6) parseur CSV **naïf sans RFC 4180** (champs guillemets contenant le délimiteur → montant lu dans la mauvaise colonne) ; (7) `parserDate` = test de forme seul (`2026-13-45` passe) → erreur Postgres → 500 et rejet complet de l'import.

**P3** : `let lignesBrutes` non typé (`any`) ; pas de try/catch DB (500 hors format) ; `request.json()` hors try (500 vs 400) ; `nomFichier` non tronqué/caractères de contrôle ; `mis_a_jour` en snake_case ; `String(ligne.montant)` → artefacts d'arrondi ; aucun rate-limit sur l'import.

**INFO** : pas de route racine ni GET/DELETE (listing serveur), `verifierDroit` conforme, aucun upload disque, erreurs statiques, injection impossible, IDOR intra-tenant non applicable (isolation par conteneur dédié), cookie CSRF mitigé, zéro TODO/FIXME, délimiteur déduit non documenté.

### 39.2 Synthèse — 14 audits livrés (total **13 P1 / 53 P2 / 93 P3 / 86 INFO**)

| Fichier                                 | Compteur                     |
| --------------------------------------- | ---------------------------- |
| store/panier/commander/route.ts         | 1 P1 / 5 P2 / 9 P3 / 8 INFO  |
| src/proxy.ts                            | 1 P1 / 4 P2 / 5 P3 / 9 INFO  |
| src/lib/limiteur.ts                     | 2 P1 / 4 P2 / 5 P3 / 5 INFO  |
| src/lib/jeton-api-publique.ts (T-023)   | 0 P1 / 3 P2 / 6 P3 / 4 INFO  |
| src/lib/stripe.ts                       | 1 P1 / 5 P2 / 7 P3 / 8 INFO  |
| src/lib/notification-feedback.ts        | 0 P1 / 2 P2 / 4 P3 / 4 INFO  |
| src/lib/api-publique-v1.ts              | 0 P1 / 3 P2 / 6 P3 / 9 INFO  |
| src/lib/ecriture-auditee.ts             | 3 P1 / 5 P2 / 7 P3 / 4 INFO  |
| src/lib/universign.ts (+webhook/route)  | 0 P1 / 4 P2 / 11 P3 / 7 INFO |
| api/cles-api/jeton/route.ts             | 1 P1 / 2 P2 / 4 P3 / 4 INFO  |
| src/lib/push.ts (+routes push)          | 0 P1 / 3 P2 / 7 P3 / 4 INFO  |
| src/lib/registre-cache.ts (licence)     | 1 P1 / 3 P2 / 7 P3 / 6 INFO  |
| src/lib/auth.ts (session)               | 1 P1 / 3 P2 / 5 P3 / 6 INFO  |
| api/releves-bancaires/* (+parseur/page) | 1 P1 / 7 P2 / 7 P3 / 8 INFO  |

## 40. Questions pour COORD1 (suite)

30. **P1 page `/releves-bancaires` sans contrôle de rôle** : grand livre bancaire visible par artiste/mc/editeur. Recommandation : appliquer le pattern `parametres-financiers/page.tsx` (session + `estAutorise` + redirect). Impact : fuite de données financières/PII. Haute priorité.
31. **Parseur CSV sans RFC 4180** : champs guillemets décalent les colonnes → **montant dans la mauvaise colonne** (imputation financière erronée). Recommandation : réutiliser `src/lib/csv.ts`. Impact : erreurs comptables silencieuses.
32. **`PREFIXES_RBAC` sans `/api/releves-bancaires`** : filet redondant non couvert. Recommandation : ajouter + test. Impact : défense en profondeur.
33. **Encodage du log** : `docs/phase1-coord-log.md` contient un octet corrompu (~ligne 245) → éditeur UTF-8 refuse les écritures (append ASCII forcé). Recommandation : normalisation UTF-8 (recoupe T-027). Impact : risque de perte de lignes.

## 41. Prochaine action sûre

Attente ACK ; poursuite des audits P1 en lecture seule sur périmètre non locké. Aucun code sans GO.

## 42. Vague 13 — AUDIT SYSTÉMATIQUE pages Server Components (2026-12-30 ~18:00)

- **ACK COORD1 : toujours ABSENT.**
- Mémoire : 5 163 344 KB → OK. Aucun lock actif ne vise une page `src/app/**/page.tsx` → périmètre libre, lecture seule.
- **Preuves** : `proxy.ts:81-91` n'exige qu'une session (pas de rôle) ; `proxy.ts:96-99` — le filet RBAC centralisé ne couvre QUE `/api/*`, **jamais les pages** ; `estAutorise` est deny-by-default (`MATRICE[table]?.[role] ?? false`) ; `artiste` et `editeur` n'ont aucun droit table-wide ; `layout.tsx:44` lit la session sans contrôler de rôle.
- **Conséquence : toute page qui ne vérifie pas elle-même le rôle est rendue à n'importe quel rôle authentifié, avec des `db.select()` brutes qui contournent la RBAC API.**

### 42.1 Inventaire : 111 pages

| Verdict                                    | Nombre                                                                                                                         |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| PUBLIQUE (exclue)                          | 22                                                                                                                             |
| AVEC_CONTROLE                              | 7 (`parametres-financiers`, `pilotage`, `erreurs`, `retours-utilisateurs`, `mes-paiements`, `mes-evenements`, `mes-documents`) |
| NON_APPLICABLE (shell sans donnée serveur) | 22                                                                                                                             |
| **SANS_CONTROLE**                          | **60**                                                                                                                         |

### 42.2 Compteur : **30 P1 / 20 P2 / 10 P3 / 0 INFO** + 1 constat transversal P2

**P1 (30) — données sensibles rendues à un rôle deny-by-default** :

- **PII / RGPD** : `contacts` (liste + fiche, consentements), `adherents`, `artistes`, `consentements` (liste + fiche), `echanges` (contenu des communications), `utilisateurs` (comptes, rôles, emails), `sav` + `sav/[id]` (**messages de TOUS les clients** — exposition inter-clients sur le registre central).
- **Financier** : `paiements`, `mouvements` (trésorerie), `budget`, `cotisations`, `dons`, `financements`, `echeances`, **`releves-bancaires`** (constat déjà posé en vague 12).
- **GED** : `documents` + `documents/[id]` (contrats, attestations).
  **Rôles exposés** : `mc`, `artiste`, `pilotage`, `editeur` selon la page.

**P2 (20)** : `billets` (+nouveau), pages `*/nouveau` préchargeant la liste complète des contacts/adhérents/artistes en props, `lieux`, `whatsapp-groupes`, `parametres-api` (métadonnées de clés), `parametres-prospection` (comptes mail/Instagram/WhatsApp), `prospection`, `support` (tickets), `questionnaires/[id]/statistiques`.
**P3 (10)** : `evenements`, `materiel`, `questionnaires`, `pages-publiques`, `parametres-vitrine`, `modules-actifs`.
**Constat transversal P2** : la granularité RLS (`clauseResponsable`/`accesAutorise`, `src/lib/rls.ts`) n'est appliquée que dans les routes API — un `gestionnaire` au portefeuille restreint voit **toutes** les lignes via les pages.

**Pattern à reproduire** (déjà correct sur `parametres-financiers/page.tsx:11-19`) :

```ts
const session = verifierJetonSession(
  magasinCookies.get("session")?.value ?? "",
);
if (!session || !estAutorise(session.role, "<table>", "lecture")) redirect("/");
```

Pour les pages multi-tables : exiger `estAutorise` sur TOUTES les tables lues. Alternative : helper partagé `verifierAccesPage(session, tables[])` pour éviter l'oubli.

## 43. Questions pour COORD1 (suite) — HAUTE PRIORITÉ

34. **30 pages P1 sans contrôle de rôle** : contournement systémique de la MATRICE deny-by-default sur les données PII/financières/GED/RGPD. Recommandation : lot dédié avec GO — appliquer le pattern `parametres-financiers` (ou helper `verifierAccesPage`) aux 60 pages. Impact : fuite massive de données à `artiste`/`mc`/`editeur`/`pilotage`. **C'est le constat le plus grave de la mission.**
35. **Filet RBAC limité à `/api/*`** (`proxy.ts:96-99`) : les pages HTML ne bénéficient d'aucun contrôle centralisé. Recommandation : étendre ou compenser par le helper de page. Impact : défense en profondeur absente côté UI.
36. **RLS non appliquée côté pages** : `clauseResponsable` utilisée seulement en API. Recommandation : réutiliser dans les pages `contacts`/`artistes`/`evenements`. Impact : contournement du cloisonnement intra-équipe.

## 44. Prochaine action sûre

Attente ACK/GO ; à défaut, poursuite des audits P1 en lecture seule sur périmètre non locké. Aucun code sans GO.

## 45. Vague 14 — AUDIT SYSTÉMATIQUE routes API (2026-12-30 ~18:15)

- **ACK COORD1 : toujours ABSENT.**
- Mémoire : 4 821 264 KB → OK. Aucun lock actif ne vise un lot/prefixe de routes API → périmètre libre, lecture seule.
- **Cadre architectural confirmé** : hors `CHEMINS_PUBLICS`, `proxy.ts` impose session + filet RBAC centralisé ; DANS `CHEMINS_PUBLICS` (dont `/api/store`, `/api/communaute`, `/api/cles-api`, `/api/public`, licence/verifier, webhooks, auth), session ET RBAC sont **court-circuités** → **seul le contrôle en route fait foi**. C'est là que se concentrent les constats.

### 45.1 Inventaire : 158 routes

| Classement                                                                                   | Nb      |
| -------------------------------------------------------------------------------------------- | ------- |
| **VERIFIERDROIT** (dont 22 DELETE via `supprimerParId`)                                      | **108** |
| **AUTRE_CONTROLE** (clé interne, `REGISTRE_SECRET`, session+ownership, `session_communaute`) | 21      |
| PUBLIQUE_API_PUBLIQUE (`/api/public/**`, Bearer)                                             | 11      |
| PUBLIQUE_DELIBEREE (store public, communaute, questionnaires POST)                           | 8       |
| PUBLIQUE_LEGITIME (login+limiteur, logout, health, docs, webhooks signés)                    | 7       |
| **SANS_CONTROLE_AUCUN**                                                                      | **3**   |

### 45.2 Compteur : **1 P1 / 3 P2 / 2 P3 / 5 INFO**

**P1 (C1) — `GET /api/licence/verifier`** : ne contrôle que la **présence** de `clientId` et renvoie `statut`, `palier`, `dateFin`, `options` de **n'importe quel client**, avec oracle `404/200`. **Aucun secret, aucune signature, aucun rate-limit** — la « clé interne » annoncée dans AGENTS.md et dans le commentaire `proxy.ts:55-57` **n'existe pas en code** (grep : 0 occurrence `*_CLE_INTERNE`). Impact : collecte anonyme de métadonnées contractuelles de tous les clients + énumération d'UUID. Recommandation : patron `refuserSiCleInterneInvalide` (`src/lib/cle-interne.ts`, timing-safe) + envoi du header depuis `registre-cache.ts:91` **sous GO** (dépend du repli D13). Déjà consolidé dans `docs/synthese-p1-2026-12-30.md:22`.

**P2 (3)** :

- **C2** `POST /api/store/panier/commander` : écriture financière 100 % anonyme (résolution par sous-domaine seulement) — montants relus en base → fraude monétaire directe impossible ⇒ **P2 et non P1**.
- **C3** `GET /api/store/modules/mes-abonnements` : `?clientId=X` suffit à lister les modules souscrits — **aucune preuve d'identité** malgré le commentaire invoquant `REGISTRE_URL`/`CLIENT_ID`.
- **C4** Comparaison `secret !== process.env.REGISTRE_SECRET` **non temps-constant** dans `activer`/`executer` — le helper `refuserSiCleInterneInvalide` existe déjà et n'est pas réutilisé.

**P3 (2)** : branches « machine » SAV commentées S2S mais **contredites par le proxy** (échec fermé 401 aujourd'hui, exposition latente si exemption naïve ; `sav/quota` lisible par tout rôle authentifié) ; **5 POST publics sans rate-limit** (soumission module, signalements ×2, réponses questionnaire, inscription communauté).

**INFO (5)** : divergences droit/méthode (`anonymiser`→suppression, `cles/[id]` PATCH→suppression, `recherche-entreprises` GET→ecriture) mais **intersection stricte = aucun contournement** ; `/api/cles-api` hors double filet ( conforme ) ; commentaires désynchronisés du code ; `POST /api/modules-actifs/[slug]/executer` à session seule (design délibéré, à confirmer) ; `/api/push/cle-publique` inaccessible sans session (sans risque).

**Conformités vérifiées** : les 22 DELETE passent tous par `supprimerParId` (qui appelle `verifierDroit`) ; `questionnaires/[id]/reponses` réellement fermé (`statut="publie" && accesPublic`) ; webhooks signés (Stripe `constructEvent`, Universign JWS, dispatch) ; `brevo/reserver-envoi` clé interne + limiteur ; aucun secret logué ; aucune table hors `MATRICE`.

### 45.3 Synthèse — 16 audits livrés (total **14 P1 / 56 P2 / 95 P3 / 93 INFO**)

- 2 audits systématiques (pages : 30 P1/20 P2/10 P3 ; routes : 1 P1/3 P2/2 P3/5 INFO).

## 46. Questions pour COORD1 (suite)

37. **P1 `licence/verifier` sans clé interne** (recoupe synthèse P1) : recommandation = appliquer `refuserSiCleInterneInvalide` + header depuis `registre-cache`, **sous GO** (couplage D13). Impact : métadonnées contractuelles de tous les clients.
38. **C4 comparaison `REGISTRE_SECRET` non temps-constant** : migrer vers le helper existant. Impact : canal latéral sur un secret cross-tenant.
39. **5 POST publics sans rate-limit** : appliquer `estLimite`. Impact : spam/flood/inscription massive.
40. **Commentaires SAV/panier désynchronisés** du comportement réel du proxy → trancher le modèle S2S SAV. Impact : risque d'exposition si correction naïve.

## 47. Prochaine action sûre

Attente ACK/GO ; à défaut, poursuite des audits P1 en lecture seule sur périmètre non locké. Aucun code sans GO.

## 48. Vague 15 — AUDIT INFRASTRUCTURE / DOCKER (2026-12-30 ~18:30)

- **ACK COORD1 : toujours ABSENT.**
- Mémoire : 4 755 012 KB → OK. Aucun lock actif sur `docker-compose*`, `Dockerfile`, `infra/`, `next.config.ts` → audit autorisé, lecture seule.

### 48.1 Compteur : **1 P1 / 9 P2 / 9 P3 / 10 INFO**

**Points forts (INFO)** : Traefik **sans dashboard** (`--api` absent, `exposedbydefault=false`), redirection 80→443 + ACME, **`db` jamais exposée** (clients : aucun port ; registre : loopback `127.0.0.1:5433`), image finale **non-root** (`nextjs:1001`), `wasm_modules` montée **hors `public/`** (jamais servie en statique), sauvegarde en `ro`, **aucun `.env` réel versionné**, healthchecks/`service_healthy` exemplaires, overlay prod propre (`ports: !reset []`), `stop_grace_period: 15s`, outils en `127.0.0.1` + profil, `ENABLE_OPEN_USER_REGISTRATION: false`.

**P1** : **`BREVO_QUOTA_CLE_INTERNE` non injectée par aucun compose** — le service `app` déclare `environment:` **sans `env_file`** (le `.env` ne sert qu'à l'interpolation compose), et **0 appelant `fetch`** vers `/api/brevo/reserver-envoi` → mécanisme de quota Brevo mutualisé **totalement inopérant**. Lacune déjà tracée P1-C05, **toujours ouverte**.

**P2 (9)** :

1. Port applicatif **`3000:3000` sur 0.0.0.0** dans le compose racine (seul `docker-compose.prod.yml` le neutralise) → HTTP clair hors Traefik si l'overlay est oublié.
2. **Aucun HSTS** (ni Traefik ni `next.config.ts`).
3. **Aucune CSP** (`frame-ancestors`, `object-src`, `base-uri`).
4. **Tags `latest` non épinglés** (`minio/minio`, `mailpit`, `ollama`, `nginx`) → supply-chain non reproductible.
5. **`.dockerignore` ne couvre que `.env`/`.env.local`** alors que `Dockerfile:16` fait `COPY . .` → `.env.production`, `infra/.env.registre` copiés dans les couches builder.
6. **Variables jamais injectées côté client** : `REGISTRE_SECRET` (→ **503 permanent** sur les routes store), `PLAFOND_DOCUMENTS_*`, `BREVO_CLE_API_TRANSACTIONNEL`, `FEEDBACK_*`, `VAPID_*`, `UNIVERSIGN_*`, `WHATSAPP_*` → modules inutilisables.
7. `MINIO_ROOT_PASSWORD` **exigé** alors que `.env.example` le laisse vide → installation standard bloquée (`app` en dépendance).
8. **Interface Unleash exposée publiquement** sans restriction d'IP, jeton placeholder accepté en `texte`.
9. **`docker.sock` monté dans Traefik** (`:ro` ne bloque pas l'usage) → toute RCE Traefik = contrôle totale du VPS.

**P3 (9)** : cibles `cron`/`sauvegarde`/`migrator` en **root** ; épingle par tag mutable **sans digest** ; **pas de Docker secrets** (`docker inspect` expose `DB_PASSWORD`/`SESSION_SECRET`) ; `/widget` sans `frame-ancestors` (iframable partout) ; regex d'exclusion large (`/widgetx` sans aucun en-tête) ; **8 secrets déclarés en `texte` au lieu de `secret()`** (`WEBHOOKS_DISPATCH_SECRET`, `API_PUBLIQUE_CLE_PRIVEE`, `STRIPE_WEBHOOK_SECRET`, `UNLEASH_API_TOKEN`, `WHATSAPP_TOKEN`, `MINIO_SECRET_KEY`…) ; aucun healthcheck Traefik/cron/sauvegarde ; **`TOKEN_SECRET="secret_token_string"` hardcodé** dans `infra/openreplay/docker-envs/api.env:11` ; variables absentes de `.env.example` (`GLITCHTIP_*`, `POSTGRES_USER/DB`, `MINIO_*`).

### 48.2 Synthèse — 17 audits livrés (total **15 P1 / 65 P2 / 104 P3 / 103 INFO**)

- 2 audits systématiques (pages 30 P1/20 P2/10 P3 ; routes API 1 P1/3 P2/2 P3/5 INFO).

## 49. Questions pour COORD1 (suite)

41. **P1 `BREVO_QUOTA_CLE_INTERNE` inopérant** (P1-C05 ouvert) : arbitrage central-only vs injection + implémenter l'appelant. Impact : quota Brevo non fonctionnel.
42. **Port 3000 sur 0.0.0.0** dans le compose racine : risque HTTP clair hors Traefik. Recommandation : `127.0.0.1:3000:3000` par défaut + runbook. Impact : contournement TLS.
43. **Pas de HSTS ni CSP** + `/widget` sans `frame-ancestors`. Recommandation : middleware Traefik `strictTransportSecurity` + CSP `frame-ancestors`. Impact : XSS/clickjacking non amortis.
44. **docker.sock Traefik en rw-effectif** : `tecnativa/docker-socket-proxy` ou provider file-based. Impact : surface de compromission totale du VPS.
45. **`.dockerignore` incomplet** : ajouter `.env*`, `!.env.example`, `docs/`, `docker-compose*`. Impact : secrets dans les couches d'image.
46. **8 secrets en `texte` au lieu de `secret()`** + `TOKEN_SECRET` hardcodé OpenReplay. Impact : placeholders acceptés au démarrage.

## 50. Prochaine action sûre

Attente ACK/GO ; à défaut, poursuite des audits P1 en lecture seule sur périmètre non locké. Aucun code sans GO.

## 51. Vague 16 — audit `src/lib/rls.ts` (cloisonnement par ligne) (2026-12-30 ~18:45)

- **ACK COORD1 : toujours ABSENT.**
- Mémoire : 4 826 992 KB → OK. Aucun lock actif sur `src/lib/rls.ts` → audit autorisé, lecture seule.

### 51.1 Compteur : **5 P1 / 6 P2 / 6 P3 / 6 INFO**

**Sémantique interne correcte** : `clauseResponsable` filtre `NULL ou userId` (fail-open sur NULL, assumé et documenté l.13) ; `accesAutorise` échoue en fermeture sans session ; composition Drizzle exacte dans `modifierAvecAudit` ; **aucune injection SQL** (zéro `sql` brut, tout paramétré) ; rôles exemptés (`administrateur`, `pilotage`, `editeur`) délibérés et testés ; zéro TODO/FIXME ; français/strict.

**P1** :

1. **Contournement total par les pages** : aucune Server Component n'appelle `clauseResponsable` ni ne vérifie le rôle → un `gestionnaire` restreint voit **toutes** les lignes via l'UI ; pire, `artiste`/`mc` (aucun droit table-wide) obtient 403 en API mais **la liste complète** en tapant l'URL. (Tracé conflits #31 ; bon pattern existant : `mes-evenements/page.tsx:15-39`.)
2. `api/evenements/[id]/diffusion` : `verifierDroit` **sans** `clauseResponsable`/`accesAutorise` alors que la route jumelle les applique → lecture des lignes de diffusion de n'importe quel événement (tracé DF1).
3. `api/diffusion/[id]` PATCH sans charger l'événement parent → **écriture** sur le portefeuille d'autrui + `synchroniserCommunicationLancee` sur l'événement d'un tiers (tracé DF2).
4. **NOUVEAU — deux logiques concurrentes aux règles inverses sur `billets`** : `rls.ts` = `gestionnaire` filtré + `NULL` accordé ; `api/billets/[id]` = `gestionnaire` **exempté** + `NULL` **refusé** ; la liste `/api/billets` n'a **aucun** filtre → un `gestionnaire` restreint lit/modifie/supprime **n'importe quel billet**.
5. **NOUVEAU — cloisonnement non transitif** : `adherents`, `consentements`, `echanges`, `dons`, `cotisations`, `echeances`, `financements`, `paiements`, `mouvements`, `documents` référencent `contactId`/`evenementId`/`artisteId` mais **n'appellent jamais** `clauseResponsable` → le portefeuille est contourné **en un appel** (PII + financier).

**P2** : asymétrie de défaillance (`clauseResponsable` → `undefined` = tout voir vs `accesAutorise` → `false`) ; `filtrageActif` = fail-open sur rôle inconnu (vs MATRICE deny-by-default) ; `supprimerAvecAudit` **sans** `conditionAcces` (suppression hors périmètre possible dès qu'un droit `suppression` sera accordé à `gestionnaire`) ; `responsableId` librement choisi/non auto-assigné → lignes `NULL` lisibles par tous ; **`responsableId` exposé par défaut** dans l'API publique v1 (UUID interne + écriture possible par clé tierce) ; oracles opposés 403 (export contact = existence validée) vs 404 (événement masqué).

**P3** : `id` d'URL jamais validé en UUID → 500 ; **`clauseResponsable` sans aucun test unitaire** (cœur SQL invérifié) ; écriture dans un GET (`evenements/[id]/diffusion`) ; `responsableId` repassable à `null` par un gestionnaire ; FK `responsableId` non interceptée → 500 ; session lue deux fois.

**INFO** : rôles exemptés délibérés, aucune injection SQL, composition `and(...)` correcte sans TOCTOU, `accesAutorise` fail-closed sur `undefined`/`""`, comparaison `===` non constante mais sur PK (pas de secret), conventions respectées, entrée obsolète de conflits #31 (l'authentification est désormais exigée partout ; ce qui manque = rôle + ligne).

**Déjà tracés (ne pas re-créer)** : P1-1 → conflits #31 ; P1-2/P1-3 → rapport c411 DF1/DF2 ; P2-3 → conflits #59 ; P2-4 → conflits #39 ; volet billets liste/détail → `coord-audit-billets-20261230.md` B2.
**Nouveaux** : **P1-4** (exemption gestionnaire billets), **P1-5** (non-transitivité), P2-1, P2-2, P2-5, P2-6, P3-2.

## 52. Questions pour COORD1 (suite) — HAUTE PRIORITÉ

47. **Cloisonnement par ligne contourné** : 5 P1 (pages sans RLS, diffusion sans `accesAutorise`, double logique billets, non-transitivité des tables filles). Recommandation : lot dédié avec GO — helper `exigerDroitPage` + `clauseResponsable` transitive + arbitrage billets. Impact : PII/financier d'autrui accessibles en un appel.
48. **`supprimerAvecAudit` sans `conditionAcces`** (conflits #59) : ajouter le paramètre avant tout élargissement du droit `suppression`. Impact : suppression hors périmètre sans un mot de code ajouté.
49. **`responsableId` exposé en API publique** (P2-5) : retirer de `champsAutorises` + interdire l'écriture par clé tierce. Impact : fuite d'UUID internes + affectation de portefeuille par un tiers.
50. **`clauseResponsable` sans test** (P3-2) : le cœur SQL le plus sensible du projet est non vérifié. Impact : régression silencieuse.

## 53. Prochaine action sûre

Attente ACK/GO ; à défaut, poursuite des audits P1 en lecture seule sur périmètre non locké. Aucun code sans GO.

## 54. Vague 17 — AUDIT SYSTÉMATIQUE des logs (`console.*`) (2026-12-30 ~19:00)

- **ACK COORD1 : toujours ABSENT.**
- Mémoire : 4 766 944 KB → OK. Aucun lock sur un fichier de log ; **un fichier exclu du périmètre de remédiation** : `src/db/seed-demo.ts` (lock `c411`, constat malgré tout signalé).
- Périmètre : tout `src/` — **82 sites de log** (0 `logger.` structuré, 0 `process.stdout.write`).

### 54.1 Compteur : **1 P1 / 7 P2 / 24 P3 / 50 INFO**

**Bonne nouvelle (INFO)** : **aucun** log de corps de requête, cookie, en-tête `Authorization`, `url` Stripe Checkout, `client_secret`, `x-jws-signature`, query `clientId`/`jti`, `motDePasseHash` ni contenu de ticket/message → la règle « ne jamais logger secrets/PII » est **largement respectée** sur les chemins applicatifs (routes API : 2 sites seulement, messages statiques).

**P1** : `src/db/seed-demo.ts:229` — **mot de passe en clair** interpolé dans stdout (`DEMO_MOT_DE_PASSE` ou défaut `demo-midaserp-2026`), script **rejouable en prod** via `DEMO_AUTORISER_PRODUCTION=oui` → credential dans les logs Docker. _(Fichier locké `c411` → à traiter via le lock owner.)_

**P2 (7)** : e-mails d'identifiants réels dans `creer-administrateur.ts:44,54`, `creer-editeur.ts:46,56`, `promouvoir-moderateur-communaute.ts:27,37` (PII dans les logs d'infra) ; `src/scripts/ack-monitor.ts:355` **rejoue dans stdout une ligne brute relue d'un fichier de log** (script orphène : absent de `package.json`, `winreg`, commentaires EN — candidat à la suppression).

**P3 (24)** : **couverture T-037 partielle** — `serialiserErreur()`/`masquerSecrets()` protègent les réponses et `erreursApplication`, mais **24 `console.error(erreur)` impriment la pile complète même en production** (Node ignore `NODE_ENV` pour `error.stack`) : `erreurs.ts:119`, `whatsapp.ts:123`, `paiements/route.ts:45`, `support/tickets/route.ts:57`, `prospection.ts:120`, `notification-feedback.ts:80`, + tous les `catch` globaux des scripts cron (`traduire-vitrine`, `traduire-interface`, `dispatcher-webhooks`, `purger-donnees-temporaires`, `verifier-relances-prospection`, `initialiser-plateformes-diffusion`, `seed`, `seed-demo`, `creer-*`, `promouvoir-*`).
→ **Recommandation transverse : un point unique `journaliser(erreur)` appliquant `masquerSecrets` + suppression de la pile en prod**, plutôt que 24 correctifs isolés.

**INFO (50)** : messages d'`env.ts` = **noms de variables seulement** (jamais de valeurs), repli `registre-cache` à jetons statiques (D13), `modules-client` sans corps de réponse loggé, compteurs de scripts, PII synthétique `*.demo@midaserp.local`, et `limiteur-api-publique.ts:15` documentant l'absence volontaire de `console.*` (bon pattern à étendre).

### 54.2 Synthèse — 19 audits livrés (total **16 P1 / 72 P2 / 128 P3 / 153 INFO**)

- 3 audits systématiques (pages 30 P1/20 P2/10 P3 ; routes API 1 P1/3 P2/2 P3/5 INFO ; logs 1 P1/7 P2/24 P3/50 INFO).

## 55. Questions pour COORD1 (suite)

51. **P1 mot de passe démo en clair** (`seed-demo.ts:229`, lock `c411`) : ne jamais interpoler le secret. Impact : credential dans les logs Docker, rejouable en prod.
52. **24 `console.error` contournant T-037** : pile brute en production. Recommandation : point unique `journaliser(erreur)` (`masquerSecrets` + pas de pile en prod) plutôt que 24 correctifs. Impact : fuite de stack/chemins en prod.
53. **E-mails d'identifiants réels** dans les 3 scripts `db/*` (PII infra). Recommandation : masquage `a***@domaine`.
54. **`src/scripts/ack-monitor.ts` orphelin** (hors `package.json`, `winreg`, EN, re-loggue du brut). Recommandation : suppression. Impact : hors conventions + rejeu de logs.

## 56. Prochaine action sûre

Attente ACK/GO ; à défaut, poursuite des audits P1 en lecture seule sur périmètre non locké. Aucun code sans GO.

## 66. Vague 21 — AUDIT SYSTÉMATIQUE IDOR routes dynamiques (2026-12-30 ~20:00)

- **ACK COORD1 : toujours ABSENT.**
- Mémoire : 9 291 040 KB → OK. **21 locks actifs** ; **7 routes dynamiques exclues** (`store/commandes/[id]`, `.../paiement`, `.../rembourser`, `store/.../signalements/[signalementId]`, `store/.../revue`, `budget/[id]`, `chatter/mentions/[id]/lu`) → **63 routes auditées sur 70**.

### 66.1 Répartition

- **SECURISEE : 16** — ownership/`accesAutorise`/`clauseResponsable`/`clientId` vérifiés.
- **TABLE_SEULE : 45** — `verifierDroit` de table uniquement, **aucune ne porte une colonne propriétaire non vérifiée** (les 3 tables à `responsable_id` = `contacts`/`evenements`/`artistes` sont couvertes ; les autres sont table-wide **par conception** : MATRICE + isolation physique 1 client = 1 base).
- **IDOR_POSSIBLE : 2 (P1)**.

### 66.2 Compteur : **2 P1 / 5 P2 / 5 P3 / 61 INFO**

**P1 (2) — déjà posés en vague 16 (audit `rls.ts`)** :

1. `GET /api/evenements/[id]/diffusion` : `verifierDroit` puis chargement **sans `accesAutorise`** → un `gestionnaire`/`mc` lit les lignes de diffusion d'un événement d'autrui **et `route.ts:49-50` crée les lignes manquantes** (effet de bord d'écriture sur la donnée d'autrui).
2. `PATCH /api/diffusion/[id]` : `update(diffusion)` par id **sans condition sur l'événement parent** + `synchroniserCommunicationLancee()` **écrit** `evenements.communicationLancee` d'autrui → **écriture IDOR confirmée** (atteinte > P1-1). `/api/diffusion` est **absent de `PREFIXES_RBAC`**.

**P2 (5)** :

1. **Systémique (~61/63 routes)** : aucun format UUID validé sur le paramètre d'URL (`z.string().uuid()` utilisé seulement dans `contacts/[id]/anonymiser`) → `eq(col, id)` échoue hors `try/catch` → **500** au lieu de 400/404 (bruit, fuite de stack en dev, refus de service léger).
2. `api/billets/[id]` : **oracle 403 vs 404** (existence d'un UUID de billet confirmée).
3. `api/contacts/[id]/export` : **oracle 403 vs 404** (existence d'un contact hors portefeuille confirmée).
4. `api/communaute/contributions/[id]` PATCH : **oracle 403 vs 404** (GET masque correctement).
5. `chatter/[id]/pieces-jointes` POST + `chatter/pieces-jointes/[id]/fichier` GET : **404 avant le contrôle de droit** → existence révélée à tout rôle authentifié.

**P3 (5)** : RLS non étendu aux tables liées (`echanges/[id]`, `adherents/[id]`, `consentements/[id]`) alors que `billets/[id]` joint `contacts.responsableId` ; `billets` — `[id]/annuler` et `[id]/entree` sans contrôle de propriété + contrôle **court-circuité si `billet.contactId IS NULL`** ; `questionnaires/[id]/reponses` GET renvoie les réponses **brutes avec `repondantEmail`** alors que `statistiques` est conçu pour ne jamais renvoyer les coordonnées ; **`sav/tickets/[id]` — la branche `if (clientId)` saute `verifierDroit`** et valide une simple déclaration de tenant (sans secret signé) — sauvé uniquement par `PREFIXES_RBAC` (devient un BOLA cross-tenant dès qu'un rôle moins privilégié ou une exemption est ajouté) ; `modules-actifs/[slug]/executer` ouvert à tout connecté + absent de `PREFIXES_RBAC`.

**INFO (61)** : 61 routes SECURISEE/TABLE_SEULE avec `verifierDroit` systématique en 1ʳᵉ ligne, ownership vérifié là où une colonne propriétaire existe, routes cross-tenant protégées par secret d'environnement.

### 66.3 Synthèse — 23 audits livrés (total **22 P1 / 81 P2 / 148 P3 / 247 INFO**)

- 7 audits systématiques (pages 30/20/10/0 ; routes API 1/3/2/5 ; logs 1/7/24/50 ; validation corps 0/0/4/6 ; SQL 0/1/2/18 ; tests 4/3/9/9 ; IDOR 2/5/5/61).

## 67. Questions pour COORD1 (suite)

65. **2 P1 IDOR diffusion** (recoupent vague 16) : ajouter `accesAutorise` + condition sur l'événement parent ; ajouter `/api/diffusion` à `PREFIXES_RBAC`. Impact : écriture sur la donnée d'autrui.
66. **500 sur id non-UUID (systémique ~61 routes)** : helper `validerParamUuid()` en tête de handler → 400/404. Impact : bruit + fuite de stack en dev.
67. **Oracles 403 vs 404** (billets, contacts/export, contributions PATCH, chatter) : uniformiser sur **404** pour masquer l'existence. Impact : énumération d'UUID.
68. **`sav/tickets/[id]` — branche `clientId` sans secret signé** : sauvé par `PREFIXES_RBAC` seul. Recommandation : secret partagé type `cles-api`. Impact : BOLA cross-tenant latent.
69. **`questionnaires/[id]/reponses`** renvoie `repondantEmail` en brut. Recommandation : aligner sur l'intention de `statistiques`. Impact : PII individuelle.

## 68. Prochaine action sûre

Attente ACK/GO ; à défaut, poursuite des audits P1 en lecture seule sur périmètre non locké. Aucun code sans GO.

## 69. Vague 22 — AUDIT SYSTÉMATIQUE XSS côté client (2026-12-30 ~20:15)

- **ACK COORD1 : toujours ABSENT.**
- Mémoire : 8 736 020 KB → OK. **24 locks actifs** → fichiers exclus du périmètre ; **aucun lock ne couvre `public/sw.js` ni les pages publiques** (`/vitrine*`, `/widget`, `/repondre`, `/login`, `/confidentialite`, `/mentions-legales`).

### 69.1 Compteur : **2 P1 / 1 P2 / 6 P3 / 15 INFO**

**Échappement structurellement sain (INFO)** : les **5 seuls `dangerouslySetInnerHTML`** du projet passent tous par `rendreTexteRiche` qui applique `echapperHtml` **AVANT** toute transformation (test XSS présent) ; **zéro** occurrence de `innerHTML`, `outerHTML`, `document.write`, `insertAdjacentHTML`, `eval(`, `new Function(`, `postMessage`, `addEventListener("message")`, `window.open` dans `src/` et `public/` ; `showNotification` en texte brut ; contenu public rendu en JSX (échappement React) ; `photoUrls` validées `urlPhotoValide` (http/https ou `/uploads/`, `javascript:` refusé) ; `widget` a `rel="noopener"`.

**P1 (2) — XSS par schéma d'URL** :

1. `src/app/communaute/[id]/page.tsx:81` — `<a href={affichee.urlRessource} target="_blank" rel="noopener noreferrer">` : l'URL passe par **`z.url()` sans restriction de schéma** (`validation.ts:595-602`, `.url().max(500)` sans `protocol: /^https?$/`) → **`javascript:` stocké et rendu** ; contribution « publiée » = page atteignable **sans session**.
2. `src/app/communaute/moderation/page.tsx:69` — même `<a href>` sur les contributions **soumises** → XSS exécutable **dans la session d'un modérateur (escalade)**. Cause racine = `validation.ts:595-602`.

- **Aucune CSP** dans `next.config.ts` (seulement X-Frame-Options…) → rien ne bloque l'exécution. Inscription communauté **publique** → n'importe quel visiteur peut amorcer l'attaque.

**P2 (1)** : `public/sw.js:34-44` — `event.notification.data?.url` non validée → `clients.openWindow(url)` = ouverture de fenêtre sur URL arbitraire (phishing) ; `client.url.includes(url)` focus approximatif (`"/"` match tout). Surface réduite (nécessite le contrôle d'un payload push).

**P3 (6)** : `target="_blank"` avec `rel="noreferrer"` seul (sans `noopener` littéral) dans `chatter.tsx:166`, `contact-form.tsx:176`, `lien-paiement.tsx:45` (lien externe de paiement) ; `window.location.href = corps.url` / `= url` sans contrôle de schéma côté client (`page-publique-form.tsx:70`, `store/panier/page.tsx:45`) ; en-tête `Host` injecté dans le snippet `<iframe>` affiché (`pages-publiques/page.tsx:17-18,34`).

**INFO (15)** : pages publiques sans `dangerouslySetInnerHTML`, notifications en texte brut, `atob` VAPID sans insertion DOM, `page-docs-api.ts` avec attributs échappés + test anti-injection.

### 69.2 Synthèse — 24 audits livrés (total **24 P1 / 82 P2 / 154 P3 / 262 INFO**)

- 8 audits systématiques (pages 30/20/10/0 ; routes API 1/3/2/5 ; logs 1/7/24/50 ; validation corps 0/0/4/6 ; SQL 0/1/2/18 ; tests 4/3/9/9 ; IDOR 2/5/5/61 ; XSS 2/1/6/15).

## 70. Questions pour COORD1 (suite)

70. **P1 XSS `javascript:` via `z.url()`** (`validation.ts:595-602`) : ajouter `protocol: /^https?$/` (ou `.refine` schéma) sur `contributionCommunauteSchema.urlRessource` + re-validation à la lecture. Impact : XSS au clic, escalade session modérateur. **Haute priorité — un seul point de correction.**
71. **Aucune CSP** dans `next.config.ts` : recoupe Q43. Impact : rien ne bloque l'exécution XSS.
72. **`public/sw.js` — `openWindow(url)` sans validation de schéma** : valider `https:` uniquement. Impact : phishing via notification.
73. **`target="_blank"` sans `noopener` explicite** (3 fichiers, dont un lien de paiement externe) : ajouter `noopener`. Impact : hygiène `window.opener`.

## 71. Prochaine action sûre

Attente ACK/GO ; à défaut, poursuite des audits P1 en lecture seule sur périmètre non locké. Aucun code sans GO.

## 72. Vague 23 — AUDIT SUPPLY-CHAIN / dépendances (2026-12-30 ~20:30)

- **ACK COORD1 : toujours ABSENT.**
- Mémoire : 7 423 408 KB → OK. Aucun lock actif sur `package.json`/`package-lock.json`.
- **Exécutions lecture seule uniquement** : `npm.cmd audit --json`, `npm ls`, `npm outdated`, knip (non-exit) — **aucun install/update/écriture**.

### 72.1 `npm.cmd audit` (chiffré) — 626 dépendances (224 prod / 248 dev / 250 optional / 34 peer)

| Sévérité     | Nombre |
| ------------ | ------ |
| **critical** | **0**  |
| **high**     | **0**  |
| moderate     | **6**  |
| low          | 0      |

Toutes **dev-only, aucune en runtime** : `esbuild` ≤0.24.2 (GHSA-67mh-4wv8-2f99, CVSS 5.3, dev-server) via `drizzle-kit` ; `@esbuild-kit/core-utils`/`esm-loader`/`drizzle-kit@0.31.11` (correctif = **downgrade semver-majeur `drizzle-kit@0.18.1`**) ; `glob` (GHSA-qxr8-q827-836c, CWE-400) et `minimatch` (2 GHSA) via `cacache`.
→ **`npm audit --audit-level=high` passe (exit 0)** : la CI n'est pas bloquée.

### 72.2 Compteur : **0 P1 / 4 P2 / 6 P3 / 13 INFO**

**P2 (4)** :

1. **`prettier` non déclaré** : `lint-staged.config.js` appelle `prettier --write`, absent de `package.json` et du lock (`npm ls` → `prettier@3.10.3 extraneous`) → **clone neuf + `npm ci` = hook pre-commit en échec** (knip : _Unlisted binary: prettier_).
2. **`globals` non déclaré** : importé ligne 2 de `eslint.config.mjs`, résolu uniquement par hoisting transitif de `@eslint/eslintrc` → `npm run lint` peut casser à la moindre évolution du graphe.
3. **Actions CI par tag mutable** (`actions/checkout@v4`, `setup-node@v4`, `docker/*@v3/v6`) — **pas de pin SHA** → risque supply-chain GitHub Actions.
4. **`.lintstagedrc.json` supprimé (D)** et `lint-staged.config.js` + `scripts/tsc-staged.mjs` **non versionnés (`??`)** → config pre-commit instable/non partagée.

**P3 (6)** : 6 vulnérabilités moderate dev-only (correctif `drizzle-kit` = semver-majeur) ; `@types/nodemailer` dans `dependencies` au lieu de `devDependencies` ; `winreg` + `@types/winreg` inutilisés (seul usage = `ack-monitor.ts`, fichier non référencé) ; `@extism/extism` en **pré-release `2.0.0-rc13` en dépendance runtime** ; dépendances en retard de majeures (`postgres` 3.4→4.4, `eslint` 9→10, `typescript` 5.9→7.1, `@types/node` 22→26, `react` 19.0→19.3) ; **`package.json` modifié non commité** dans le working tree (script `qa`).

**INFO (13)** : `package-lock.json` unique et présent (aucun lock alternatif → `npm ci` conforme) ; **CI conforme** (`npm audit --audit-level=high` → `lint` → `test` → `build`, Node 22 + `cache: npm`, jobs e2e/docker en `needs: build`) ; **aucun `postinstall` tiers suspect** dans le lockfile (4 `hasInstallScript` : `esbuild` ×3 binaire officiel dev + `fsevents` macOS optional) ; `next@16.5.3`/`react@19.0.0`/`react-dom@19.0.0` **épinglés strictement** (bonne pratique) ; `knip` configuré ; aucun lock actif.

### 72.3 Synthèse — 25 audits livrés (total **24 P1 / 86 P2 / 160 P3 / 275 INFO**)

- 9 audits systématiques (pages 30/20/10/0 ; routes API 1/3/2/5 ; logs 1/7/24/50 ; validation corps 0/0/4/6 ; SQL 0/1/2/18 ; tests 4/3/9/9 ; IDOR 2/5/5/61 ; XSS 2/1/6/15 ; dépendances 0/4/6/13).

## 73. Questions pour COORD1 (suite)

74. **`prettier` et `globals` non déclarés** : clone neuf + `npm.ci` → pre-commit et lint cassent. Recommandation : les ajouter aux `devDependencies` + `npm install --save-dev` (sous GO, écriture lockfile). Impact : build reproductible.
75. **Actions CI par tag mutable** : pin SHA. Impact : supply-chain GitHub Actions.
76. **Config lint-staged non versionnée** (`lint-staged.config.js`, `scripts/tsc-staged.mjs` en `??`, `.lintstagedrc.json` supprimé) : versionner. Impact : hooks pre-commit non partagés.
77. **`@extism/extism` en pré-release runtime** + 6 moderate `drizzle-kit` : arbitrage de mise à jour (correctif = semver-majeur). Impact : dette supply-chain.

## 74. Prochaine action sûre

Attente ACK/GO ; à défaut, poursuite des audits P1 en lecture seule sur périmètre non locké. Aucun code sans GO.

## 75. Vague 24 — AUDIT SYSTÉMATIQUE uploads / stockage de fichiers (2026-12-30 ~20:45)

- **ACK COORD1 : toujours ABSENT.**
- Mémoire : 8 153 800 KB → OK. 149 locks balayés, **14 actifs** (+ 3 sans ligne `statut` → fail-closed exclus) ; **aucun lock ne couvre une route d'upload ni le stockage** → périmètre intégralement couvert.

### 75.1 Compteur : **0 P1 / 4 P2 / 5 P3 / 18 INFO**

**Verdict : AUCUN P1.**

- **Les 5 routes qui écrivent sur disque génèrent toutes le nom côté serveur** (`randomUUID()` + extension issue d'une **map fermée** dérivée du MIME) → la valeur utilisateur (`fichier.name`) n'est **jamais** concaténée à un chemin → **aucune path traversal, aucune collision, aucun nom absolu, aucun `../`**.
- **Pas de stored XSS** : `/uploads` est servi statiquement mais whitelist **images uniquement** (jpg/png/webp/gif — pas de svg/html/js) + `X-Content-Type-Options: nosniff` global.
- **WASM** : `wasm_modules` hors `public/` (volume dédié `/app/wasm-modules`), magic bytes `\0asm` contrôlés, sandbox Extism `useWasi:false` / `allowedHosts:[]` / `allowedPaths:{}` / mémoire 1 Mo / timeout 2 s.
- **GED + chatter** hors `public/` (`stockage/documents`, `stockage/chatter`), accès uniquement par route avec contrôle de rôle.
- **GED = le seul endpoint d'upload réellement blindé** : garde `content-length` avant buffering + `estLimite()` + plafonds `PLAFOND_DOCUMENTS_MO`/`PLAFOND_DOCUMENTS_NOMBRE`.
- `Content-Disposition: attachment` + `filename*=UTF-8''` → pas d'injection d'en-tête depuis `nomOriginal` ; suppression = retrait logique (aucun chemin utilisateur).

**P2 (4)** :

1. **MIME déclaré par le client** (`fichier.type`), **aucun magic byte** (pages-publiques/upload, documents, chatter) — corps HTML/polyglot accepté comme `image/*`/`pdf`. Atténué par extension forcée + `nosniff` + `attachment` → P2. Seul le WASM vérifie le contenu réel.
2. **`formData()` sans pré-vérification `content-length`** (pages-publiques/upload, chatter, wasm, releves-bancaires/import) → buffering complet avant contrôle `fichier.size` = DoS mémoire (la GED a la garde, precedent non répliqué).
3. **Aucun quota de nombre ni rate-limit** sur l'upload de photos (`pages-publiques/upload`) : `PAGES_PUBLIQUES_MAX_PHOTOS` n'est vérifié que sur `photoUrls` à la création, jamais à l'upload → volume `uploads_data` remplissable indéfiniment.
4. **Pièces jointes chatter** : plafond par fichier (10 Mo) mais **ni nombre max par message ni rate-limit** → accumulation sur `chatter_data` non purgé.

**P3 (5)** : `wasmChemin` persisté en chemin absolu sans vérification de préfixe `DOSSIER_WASM` à la lecture (valeur 100 % serveur aujourd'hui) ; téléchargement chatter **sans `nosniff` ni `Cache-Control: private`** (la GED les a) ; `nomOriginal` sans borne de longueur ni filtrage des caractères de contrôle ; **`public/uploads` et `stockage/chatter` jamais purgés** (la purge hebdo ne couvre que exports/orphelins MinIO/logs) → croissance disque non bornée ; **aucune CSP** (recoupe Q43/Q71).

**INFO (18)** : conformités détaillées (noms serveur, whitelist, volumes hors `public/`, sandbox Extism, GED blindée, suppression logique, `Content-Disposition` RFC 5987, `photoUrls` validées `/uploads/<uuid>.<img>` ou `http(s)`).

### 75.2 Synthèse — 26 audits livrés (total **24 P1 / 90 P2 / 165 P3 / 293 INFO**)

- 10 audits systématiques (pages 30/20/10/0 ; routes API 1/3/2/5 ; logs 1/7/24/50 ; validation corps 0/0/4/6 ; SQL 0/1/2/18 ; tests 4/3/9/9 ; IDOR 2/5/5/61 ; XSS 2/1/6/15 ; dépendances 0/4/6/13 ; uploads 0/4/5/18).

## 76. Questions pour COORD1 (suite)

78. **MIME déclaré par le client sans magic bytes** (3 routes) : ajouter un contrôle d'en-tête réel (jpeg/png/pdf) — la GED et le WASM montrent le pattern. Impact : polyglot accepté.
79. **`formData()` sans garde `content-length`** (4 routes, precedent GED non répliqué) : reproduire `documents/route.ts:140-152`. Impact : DoS mémoire authentifié.
80. **Quotas absents sur upload photos et chatter** : plafond de nombre + `estLimite`. Impact : croissance disque.
81. **`public/uploads` et `stockage/chatter` jamais purgés** : étendre `purger-donnees-temporaires.ts`. Impact : disque non borné.
82. **CSP absente** (recoupe Q43/Q71) : middleware Traefik `strictTransportSecurity` + CSP. Impact : défense en profondeur.

## 77. Prochaine action sûre

Attente ACK/GO ; à défaut, poursuite des audits P1 en lecture seule sur périmètre non locké. Aucun code sans GO.

## 78. Vague 25 — AUDIT SYSTÉMATIQUE conformité D13 (dégradation silencieuse) (2026-12-30 ~21:00)

- **ACK COORD1 : toujours ABSENT.**
- Mémoire : 6 922 392 KB → OK. 18 locks actifs ; **exclus** : `universign.ts`, `stripe.ts`, `push.ts` + 2 routes push, `openreplay.ts`, `notification-feedback.ts`. `env.ts` non locké → audité.

### 78.1 Compteur : **0 P1 / 9 P2 / 10 P3 / 14 INFO**

**Verdict : la règle D13 est STRUCTURELLEMENT RESPECTÉE CÔTÉ CODE.**

- `schemaEnv` : **toutes** les variables sont `optionnel()` → aucune absence ne bloque `next build`, `npm test` ni le démarrage.
- `verifierEnvAuDemarrage()` : seules `DATABASE_URL` + `SESSION_SECRET` exigées (throw en prod, warn en dev) ✓.
- **Aucun fail-open** : toutes les routes S2S répondent **503** si leur secret manque (`cle-interne.ts`, `activer`/`executer`, `webhooks/dispatch`, `brevo/reserver-envoi`, `licence/verifier`). Le fail-open historique `BREVO_QUOTA_SECRET_CLIENT → return true` est **corrigé** (+ test « pas de fail-open »).
- **Registre = modèle D13** : `registre-cache` (cache 5 min, grâce 5 min, repli manuel 30 min, https-only, validation zod, **fail-closed `false`**), `sav-registre`/`cles-api-registre`/`modules-client` → `undefined`/`false`/`non_configure`, aucun throw.
- Dégradations silencieuses confirmées : DeepL (cron sort sans rien faire — cas canonique AGENTS), WhatsApp (no-op), Unleash (flags `false`), MinIO (repli volume local), Sentry/OpenReplay (jamais démarrés), sauvegarde (rien), Extism/WASM (0 `process.env`).
- **`.env.example` : toutes les variables de `schemaEnv` y sont présentes** (vérification croisée exhaustive).

**P2 (9) — écarts documentaires/déploiement** :

1. **`BREVO_QUOTA_SECRET_CLIENT`** lue en code mais **absente de `schemaEnv`, `.env.example`, compose et `provisionner-client.sh`** (grep 0) — et **aucun appelant n'émet `x-signature-client`** (grep : route + tests seulement) → chaîne de quota inopérante à traiter atomiquement.
2. **`MODULE_GED_ACTIF`** — repli env de `ged-activation.ts:16`, absente de `schemaEnv` + `.env.example` + compose (règle « toute nouvelle variable va dans `.env.example` » violée ; déjà tracée, toujours ouverte).
3. **`REGISTRE_SECRET`** bien déclarée (`secret` ✓) mais **jamais injectée** dans compose ni `provisionner-client.sh` → `executerModuleDistant()` renvoie **toujours `non_configure`** côté client.
   4-7. **Jamais injectées côté client** : `BREVO_CLE_API_TRANSACTIONNEL` + `FEEDBACK_EMAIL_*` (feedback inerte en Docker), **`VAPID_*` (push inactif sur tout déploiement client)**, `WHATSAPP_TOKEN`/`WHATSAPP_PHONE_NUMBER_ID`, `UNIVERSIGN_API_KEY`/`URL`.
4. **`API_PUBLIQUE_CLE_PRIVEE` déclarée `texte` alors qu'elle est requise** (émission de jeton) : ni `min(16)`, ni anti-placeholder, et son absence → **throw non intercepté = 500** sur `/api/cles-api/jeton` (et non un 503 propre).
5. **`STRIPE_WEBHOOK_SECRET` + `WEBHOOKS_DISPATCH_SECRET`** : secrets (dont `STRIPE_WEBHOOK_SECRET` listé _central-only_) en **`texte`** au lieu de `secret()`.

**P3 (10)** : 10 secrets optionnels en `texte` sans anti-placeholder ; lecture directe `process.env` hors `env.ts` (dette de cohérence) ; `traduireTexte()` throw si DeepL absent (appelants gardés mais rien ne l'impose) ; `connecteurs-prospection.cle()` throw non intercepté (fail-closed délibéré, 500 non maîtrisé) ; `PURGE_*_HEURES` non injectées dans le service `cron` ; `SENTRY_*` serveur non injectés ; **`MINIO_ROOT_PASSWORD=` vide dans `.env.example` alors que compose l'exige `:?…`** → le flux documenté `cp .env.example .env && docker compose up` risque d'échouer ; `ADMIN_*`/`DEMO_*` lues mais absentes de `.env.example` ; `secret()` détecte les placeholders par **sous-chaîne** → faux positif possible = crash-loop prod (fail-fast assumé, déjà tracé).

**INFO (14)** : placeholders rejetés par `secret()` ✓, vérification de jeton API publique → `null` → **401** jamais 500, Unleash/WhatsApp/DeepL/MinIO/Sentry conformes, `.env.example` complet pour `schemaEnv`.

### 78.2 Synthèse — 27 audits livrés (total **24 P1 / 99 P2 / 175 P3 / 307 INFO**)

- 11 audits systématiques (pages 30/20/10/0 ; routes API 1/3/2/5 ; logs 1/7/24/50 ; validation corps 0/0/4/6 ; SQL 0/1/2/18 ; tests 4/3/9/9 ; IDOR 2/5/5/61 ; XSS 2/1/6/15 ; dépendances 0/4/6/13 ; uploads 0/4/5/18 ; D13 0/9/10/14).

## 79. Questions pour COORD1 (suite)

83. **`BREVO_QUOTA_SECRET_CLIENT` hors chaîne de config + aucun émetteur `x-signature-client`** : traiter atomiquement (déclarer + émettre + injecter). Impact : quota Brevo inopérant.
84. **Variables jamais injectées côté client** (`REGISTRE_SECRET`, `VAPID_*`, `WHATSAPP_*`, `UNIVERSIGN_*`, Brevo feedback) : ajouter à `docker-compose.prod.yml` + `provisionner-client.sh`. Impact : modules inutilisables sur les déploiements clients (recoupe P2-6 de l'infra, Q41).
85. **`API_PUBLIQUE_CLE_PRIVEE` en `texte` + throw → 500** : passer en `secret()` + garde 503. Impact : 500 non maîtrisé sur l'émission de jeton.
86. **`MINIO_ROOT_PASSWORD` vide dans `.env.example` vs `:?…` dans compose** : le flux documenté casse. Impact : installation standard non démarrable (recoupe P2-7 infra).
87. **`secret()` à détection de placeholder par sous-chaîne** : faux positif = crash-loop prod. Recommandation : liste exacte de placeholders. Impact : démarrage bloqué.

## 80. Prochaine action sûre

Attente ACK/GO ; à défaut, poursuite des audits P1 en lecture seule sur périmètre non locké. Aucun code sans GO.

## 81. Vague 26 — AUDIT SYSTÉMATIQUE cohérence des codes HTTP (2026-12-30 ~21:15)

- **ACK COORD1 : toujours ABSENT.**
- Mémoire : 8 093 980 KB → OK. 155 locks balayés, **5 actifs** ; **1 route exclue** (`public/demandes-amelioration`, lock `t053`) → **157 routes auditées sur 158**.

### 81.1 Inventaire

- **40 routes conformes (0 constat)** ; **117 avec ≥ 1 constat**.
- Routes de référence conformes : `auth/login`, `brevo/reserver-envoi`, `cles-api`, `contacts/*`, `store/commandes/[id]/rembourser` (UUID_RE + 409 idempotents + 503 Stripe), `webhooks/dispatch`, `webhooks/universign`, `health`, `docs`, `public/docs`, `moi/*`, `sav/quota`.

### 81.2 Compteur : **0 P1 / 4 P2 / 12 P3 / 40 INFO**

**0 P1** : aucun mauvais code ne masque une faille d'autorisation — MATRICE `verifierDroit`, 401/403/404/409 et 503 de config globalement corrects.

**P2 (4) — systémiques** :

1. **90 fichiers** : `await request.json()` (86) / `formData()` (4) **sans try/catch** → `SyntaxError` avant `validerCorps` → **500 sans enveloppe `{ error }`** au lieu de 400. Le bon pattern existe dans **12 fichiers** (`brevo/reserver-envoi`, `auth/login`, `contacts`, `documents/[id]`, `modules/[id]/executer`, `store/modules/[slug]/{activer,commandes,executer}`, `cles-api`, `cles-api/[id]`, `consentements/[id]`).
2. **59 fichiers sur 61** avec segment `[id]`/`[qid]`/`[signalementId]` : paramètre **non validé en UUID** → `invalid input syntax for type uuid` → **500**. Seuls `cles-api/[id]`, `contacts/[id]/anonymiser`, `store/commandes/[id]/rembourser` le font. **41 fichiers cumulent P2-1 + P2-2.**
3. **25 fichiers** écrivent une FK saisie par l'utilisateur **sans mapping** → **500 au lieu de 409**. Racine : `creerAvecAudit` (L34-52) et `modifierAvecAudit` (L70-117) n'ont **aucun try/catch**, alors que `supprimerAvecAudit` mappe bien `23503 → 409`.
4. _(regroupé dans les 3 ci-dessus — total 90+59+25 avec recouvrements = 117 fichiers touchés)_

**P3 (12)** :

- **5 refus métier mal codés** : `modules/[id]/revue` 404→**409** ; `store/modules/[slug]/activer` 404 (branche « payant »)→**409** ; `store/commandes/[id]` **400 vs 409 incohérents dans le même fichier** ; `store/modules` 400 (charte)→**409** ; `push/abonnement` 403 (doublon)→**409**.
- **5 config absente → 500/404 au lieu de 503** : `cotisations/[id]/paiement` (STRIPE_SECRET_KEY), `documents/[id]/signature` (UNIVERSIGN_API_KEY), `stripe/webhook` (STRIPE_WEBHOOK_SECRET), `store/guideline` (404 « Charte non configurée »), `documents` (config malformée).
- **2 incohérences statut/message** : `brevo/reserver-envoi` **401 « Non autorisé »** (convention : 401 = « Non authentifié », 403 = « Non autorisé ») ; `documents/[id]/fichier` + `vitrine-informations` refus de palier en **403** alors que tous les autres refus de palier/plafond du projet sont en **409**.
- **1 FK→400** (`documents`) ; **1 relances `throw erreur` sans enveloppe `{ error }`** (5 fichiers : `utilisateurs`, `utilisateurs/[id]`, `communaute/auth/inscription`, `store/panier/commander`, `documents`).

**INFO (40)** : 40 routes sans aucun constat (liste en rapport).

### 81.3 Synthèse — 28 audits livrés (total **24 P1 / 103 P2 / 187 P3 / 347 INFO**)

- 12 audits systématiques (pages 30/20/10/0 ; routes API 1/3/2/5 ; logs 1/7/24/50 ; validation corps 0/0/4/6 ; SQL 0/1/2/18 ; tests 4/3/9/9 ; IDOR 2/5/5/61 ; XSS 2/1/6/15 ; dépendances 0/4/6/13 ; uploads 0/4/5/18 ; D13 0/9/10/14 ; codes HTTP 0/4/12/40).

## 82. Questions pour COORD1 (suite)

88. **Helper unique `lireCorpsJson(request)`** (90 fichiers) + **helper `validerParamUuid(params)`** (59 fichiers) : deux points de correction systémiques. Impact : 149 occurrences de 500 → 400/404, enveloppe `{ error }` respectée.
89. **`creerAvecAudit`/`modifierAvecAudit` sans try/catch** (25 fichiers, racine commune) : mapper `23503 → 409` comme le fait déjà `supprimerAvecAudit`. Impact : FK → 500 partout.
90. **5 refus métier mal codés + 5 config→500/404** : aligner sur 409/503. Impact : contrat API.
91. **`brevo/reserver-envoi` 401 « Non autorisé »** : libellé à corriger (401 = « Non authentifié »).

## 83. Prochaine action sûre

Attente ACK/GO ; à défaut, poursuite des audits P1 en lecture seule sur périmètre non locké. Aucun code sans GO.

## 84. Vague 27 — AUDIT SYSTÉMATIQUE intégrité transactionnelle / concurrence (2026-12-30 ~21:30)

- **ACK COORD1 : toujours ABSENT.**
- Mémoire : 8 450 252 KB → OK. 162 locks balayés, **5 actifs** ; **4 fichiers exclus** (`src/lib/limiteur.ts`, `drizzle/0022*`, `src/app/confidentialite/page.tsx`, `scripts/clean-locks.ts`).

### 84.1 Inventaire

- **109 fichiers** avec `.insert/.update/delete` → **195 écritures**.
- **Seulement 8 fichiers** utilisent `db.transaction` (12 occurrences).
- **`FOR UPDATE` : 2 libs seulement** (`billetterie-anti-surreservation`, `brevo-quota`) — **aucune route API n'utilise de verrou de ligne**.
- **0 `try/catch` dans une transaction** sauf `ecriture-auditee.ts:149`.
- Contraintes uniques **présentes** : `utilisateurs.email`, `modules.slug`, `abonnements_modules(client,module)`, `modules_versions(module,numero)`, `diffusion_plateformes.nom`, `connecteurs_prospection.canal`, `abonnements_push.endpoint`…
- **Absentes** : `revenus_auteurs_modules`, `commandes_modules`, `cotisations`/`dons` rapprochés, `consentements`, singletons `parametres_financiers`/`parametres_entite`/`vitrine_informations`, `messages_prospection`, `chatter_mentions`.

### 84.2 Compteur : **3 P1 / 28 P2 / 34 P3 / 53 INFO** (118 constats)

**P1 (3)** :

1. **`stripe/webhook/route.ts:100-113`** — `invoice.paid` → boucle `insert(revenusAuteursModules)` **hors transaction, sans clé d'idempotence** (pas d'`event.id`/`stripe_invoice_id`) et **sans aucune contrainte d'unicité** (`schema.ts:426-438`). Stripe rejoue au moindre 5xx → **double comptage de revenus d'auteurs** ; échec en milieu de boucle + retry rejoue aussi les lignes déjà écrites.
2. **`store/modules/[slug]/commandes/route.ts:158-193`** — SELECT d'un abonnement `actif` **sans `FOR UPDATE`** puis création de commande, **aucun anti-doublon sur `commandes_modules`** → 2 souscriptions Stripe ; le webhook (`:59-75`) fait `onConflictDoUpdate` et **écrase `stripeSubscriptionId`** → la 1ʳᵉ souscription reste active et prélève → **double prélèvement**.
3. **`releves-bancaires/lignes/[id]/route.ts:28-53`** — `UPDATE` **sans garde d'état dans le `WHERE`** (ni `statut='a_rapprocher'`), **aucun `unique(cotisation_id)`/`unique(don_id)`** (seule une filtre d'UI), puis **2ᵉ `UPDATE` séquentiel hors transaction** → **double rapprochement** (encaissement 2×) ou ligne `rapproche` sans cotisation payée.

**P2 (28)** regroupés :

- **10 écritures multi-étapes SANS transaction** : `store/commandes` et `store/modules/[slug]/commandes` (**`creerAvecAudit` commit puis insert des lignes HORS tx — à l'opposé exact du commentaire « ensemble ou pas du tout »**), `store/modules` (3 inserts), `admin/modules` (3 inserts), `modules/[id]/revue` (2 UPDATE + garde non reproduite dans le WHERE), `chatter` (message puis mentions), `questionnaires/[id]/reponses` (réponse sans valeurs), `sav/tickets` (ticket sans message), `sav/tickets/[id]/messages` (ticket resté `ferme`), `releves-bancaires/lignes/[id]` (volet état).
- **12 TOCTOU check-then-act sans verrou** : `utilisateurs/[id]` (**0 admin actif possible** — count puis UPDATE, et même course sur le DELETE), `consentement-email` (check-then-insert **sans unique** → 2 lignes RGPD), `communaute/contributions/[id]` (auteur écrase la modération), `pages-publiques` (count puis insert → dépassement de quota), `store/commandes/[id]` (**résurrection d'un statut `remboursee`/`echouee`**), `store/commandes/[id]/paiement` (check `payee` puis UPDATE non conditionné), `billetterie-anti-surreservation` (statut lu **avant** le `FOR UPDATE`, UPDATE sans garde `statut<>'annule'` → **double promotion/dépassement de jauge**), `prospection/.../messages` (**envoi SMTP avant l'INSERT** → retry = 2ᵉ e-mail), `documents/[id]/signature` (compensation après appel Universign + `signaturePrestataireId` écrit après l'appel), `webhooks.ts` (**pas de claim avant l'appel HTTP** → POST dupliqués), `prospection.ts` (SELECT→envoi→UPDATE sans claim → **double relance**).
- **5 singletons sans contrainte d'unicité / effets de bord** : `previsionnel-tresorerie` (`parametres_financiers` SELECT `limit(1)` → INSERT/UPDATE, sans unique → 2 lignes), `configuration-initiale/entite` (`parametres_entite`), `vitrine-informations`, `stripe/webhook` (transition `payee` atomique ✓ mais upserts d'abonnements **hors tx** → retry no-op non réparable), `store/panier/commander` (`stripeSessionId` écrit **après commit** → retry = commande doublonnée).

**P3 (34)** : `try/catch` dans `ecriture-auditee.ts:149` (transaction abortée, 409 `conflit_fk` probablement injoignable) ; compteurs `tentatives + 1` en JS ; effets de bord après commit (`push.ts`, `billetterie` `notifier` → retry = double billet, outbox `webhooks.ts` avalée) ; FS/DB non appariés (`chatter/pieces-jointes`, `modules/[id]/wasm`) ; TOCTOU sans conséquence d'intégrité (unique en place mais 500 au lieu de 409/404) ; gardes annoncées absentes (`releves-bancaires` « si elle ne l'est pas déjà », `signature` compensation non conditionnée) ; `prospection` sans `unique(campagne,destinataire)` ; scripts (`seed`, `seed-demo`, `purger-*`, `initialiser-*`, `creer-*` check-then-insert sur `email` unique).

**INFO (53)** — transactions exemplaires : `store/commandes/[id]/rembourser` (**transition avec garde dans le `WHERE` + désactivation abonnements + audit dans une même tx, refund Stripe à clé d'idempotence avant DB**), `store/panier/commander`, `configuration-initiale/import`, `releves-bancaires/import` ; **verrous SQL** `billetterie` (`FOR UPDATE` avant `count(*)`) et `brevo-quota` (`UPDATE … +1 AND < plafond RETURNING`) ; **gardes atomiques dans le `WHERE`** (webhook `statut<>'payee'`, `datePaiement IS NULL`, optimiste via `version`, `diffusion`, `billets/[id]/entree` scan unique) ; contraintes d'unicité réelles (inscription 23505→409, `store/modules` slug, `diffusion` `onConflictDoNothing`) ; **incréments atomiques en SQL** (`vues + 1`).

### 84.3 Synthèse — 29 audits livrés (total **27 P1 / 131 P2 / 221 P3 / 400 INFO**)

- 13 audits systématiques (pages 30/20/10/0 ; routes API 1/3/2/5 ; logs 1/7/24/50 ; validation 0/0/4/6 ; SQL 0/1/2/18 ; tests 4/3/9/9 ; IDOR 2/5/5/61 ; XSS 2/1/6/15 ; dépendances 0/4/6/13 ; uploads 0/4/5/18 ; D13 0/9/10/14 ; codes HTTP 0/4/12/40 ; transactions 3/28/34/53).

## 85. Questions pour COORD1 (suite) — HAUTE PRIORITÉ

92. **P1 double comptage de revenus Stripe** : ajouter `unique` sur `revenus_auteurs_modules` + clé d'idempotence (`event.id`) + transaction. Impact : surcomptage de la part d'auteur 70 %.
93. **P1 double prélèvement abonnement** : `FOR UPDATE` + anti-doublon `commandes_modules` + ne pas écraser `stripeSubscriptionId`. Impact : prélèvement client en double.
94. **P1 double rapprochement bancaire** : garde d'état dans le `WHERE` + `unique(cotisation_id)`/`unique(don_id)` + 2ᵉ UPDATE dans la même transaction. Impact : encaissement 2×.
95. **`creerAvecAudit` commit puis lignes hors tx** (2 routes) : à l'opposé du commentaire « ensemble ou pas du tout ». Impact : commande sans ligne.
96. **`utilisateurs/[id]` : 0 admin actif possible** (count puis UPDATE sans verrou). Impact : lockout administrateur.
97. **`webhooks.ts` sans claim avant l'appel HTTP** + `prospection` sans claim → POST/e-mails dupliqués. Impact : doublons côté client.

## 86. Prochaine action sûre

Attente ACK/GO ; à défaut, poursuite des audits P1 en lecture seule sur périmètre non locké. Aucun code sans GO.

## 87. Vague 28 — AUDIT SYSTÉMATIQUE CSRF / cookies (2026-12-30 ~21:45)

- **ACK COORD1 : toujours ABSENT.**
- Mémoire : 8 710 552 KB → OK. 169 locks balayés, **11 actifs** → fichiers exclus (`limiteur.ts`, `erreurs/route.ts`, `erreurs.ts`, `audit.ts`+`ecriture-auditee.ts`, `prospection.ts`+`email-prospection.ts`, 3 pages, `drizzle/0022`, `clean-locks.ts`, git) ; **aucun nécessaire à l'analyse CSRF** → audit conduit sans interruption.

### 87.1 Verdict

**La défense CSRF repose EXCLUSIVEMENT sur `SameSite: "lax"` + le fait que les routes lisent du JSON. Aucun contrôle applicatif d'origine.**

- **Origine** : **0 occurrence** de `headers.get("origin"|"referer"|"sec-fetch-*")` dans tout `src/` ; `proxy.ts:70-101` ne fait que session + RBAC ; `next.config.ts` ne pose ni CORS ni en-tête anti-CSRF.
- **Token / double submit** : absent (`grep csrf|xsrf` = 0), non documenté comme décision dans le code.
- **Content-Type** : contrôle implicite via `await request.json()` (88 sans try/catch → 500 au lieu de 400) ; les **5 routes multipart** restent invocables par formulaire cross-site.
- **Cookies** : attributs complets et symétriques sur `session` et `session_communaute` (`httpOnly`, `lax`, `path:"/"`, `secure` en prod, `maxAge` 12 h) ; pas de `__Host-` ; rotation à chaque login.
- **Logout** : **côté serveur** (révocation AVANT suppression du cookie), POST uniquement → conforme.
- **Filet RBAC/proxy** : borne l'impact d'un CSRF abouti **aux droits de la victime** (aucune élévation de privilège possible), mais `/api/communaute`, `/api/store`, `/api/chatter` sont hors `PREFIXES_RBAC`.

### 87.2 Compteur : **1 P1 / 4 P2 / 6 P3 / 7 INFO**

**P1 — CSRF par GET avec session** : `src/app/api/evenements/[id]/diffusion/route.ts:49-50` — le handler GET n'exige que `lecture` sur `evenements` (droit de `mc`/`pilotage`, lecture seule) puis appelle `creerLignesDiffusionPourEvenement()` → **INSERT**. `sameSite:"lax"` **envoie le cookie sur une navigation GET top-level** → un site tiers peut forcer un navigateur connecté à écrire en base **sans posséder le droit `ecriture`**. Ids obtenus via `/api/public/evenements`. _Impact borné : création idempotente (`onConflictDoNothing`) — correctif trivial (init en POST, ou exiger `ecriture`)._

**P2 (4)** :

1. **Couche `Origin`/`Referer`/`Sec-Fetch-Site` totalement absente** sur les mutations et dans le proxy → aucune défense en profondeur.
2. **Mutations POST sans corps de requête** (`billets/[id]/entree`, `billets/[id]/annuler`, `chatter/mentions/[id]/lu`, `contacts/[id]/anonymiser`, `modules/[id]/suspendre`, `pages-publiques/[id]/renouveler`, `store/commandes/[id]/rembourser`, `configuration-initiale/entite`, `cotisations/[id]/paiement`, `parametres-api/cles/[id]` PATCH) : atteignables par un simple `<form method="POST">` cross-site (aucun corps à forger).
3. **5 endpoints multipart** (`documents`, `chatter/pieces-jointes`, `releves-bancaires/import`, `pages-publiques/upload`, `modules/[id]/wasm`) : `enctype="multipart/form-data"` = le seul corps qu'un formulaire cross-site peut envoyer → structurellement « form-invocables », protégés uniquement par Lax.
4. **Écriture via GET SANS authentification** : `communaute/contributions/[id]:33-39` — le GET incrémente `vues` (UPDATE) **avant tout contrôle de session**, et `/api/communaute` est exempté au proxy → intégrité de donnée ouverte + pattern GET-mutant.

**P3 (6)** : aucun token CSRF (dette : si un cookie passe en `sameSite:"none"` pour un widget embarqué, **plus aucune barrière**) ; `Content-Type` non vérifié (corps form-encoded → 500 au lieu de 400) ; pas de `__Host-` + `secure` conditionnel à `NODE_ENV` (build prod sans `NODE_ENV` = cookie non-Secure) ; **révocation de session en mémoire volatile** (en multi-instance/redémarrage, un jeton révoqué reste valide 12 h) ; `/api/communaute`, `/api/store`, `/api/chatter` hors `PREFIXES_RBAC` ; POST public `questionnaires/[id]/reponses` **sans limiteur** (spam, pas du CSRF).

**INFO (7)** : cookies complets et symétriques, aucun lisible en JS (`document.cookie` = 0), logout serveur + POST uniquement, **aucun en-tête CORS** (preflight refusé) + `X-Frame-Options: DENY`, uploads hors champ d'attaque (allowlist + nom serveur), **aucune Server Action** (`grep "use server"` = 0), filet RBAC réel bornant l'impact, session HMAC timing-safe avec rotation.

### 87.3 Synthèse — 30 audits livrés (total **28 P1 / 135 P2 / 227 P3 / 407 INFO**)

- 14 audits systématiques (pages 30/20/10/0 ; routes API 1/3/2/5 ; logs 1/7/24/50 ; validation 0/0/4/6 ; SQL 0/1/2/18 ; tests 4/3/9/9 ; IDOR 2/5/5/61 ; XSS 2/1/6/15 ; dépendances 0/4/6/13 ; uploads 0/4/5/18 ; D13 0/9/10/14 ; codes HTTP 0/4/12/40 ; transactions 3/28/34/53 ; CSRF 1/4/6/7).

## 88. Questions pour COORD1 (suite)

98. **P1 mutation GET avec session** (`evenements/[id]/diffusion`) : déplacer l'init en POST ou exiger `ecriture`. Impact : écriture forcée depuis un site tiers sans le droit d'écriture.
99. **Contrôle `Origin`/`Sec-Fetch-Site` absent** : ~15 lignes dans `proxy.ts` → bénéfice transversal immédiat sur toutes les mutations. Impact : barrière CSRF déclarée + défense en profondeur.
100.  **POST sans corps + 5 multipart form-invocables** : token ou contrôle d'origine ciblé. Impact : contournement si `sameSite` change un jour.
101.  **`communaute/contributions/[id]` : GET incrémente `vues` sans session** : déplacer en POST ou accepter (documenter). Impact : intégrité de donnée ouverte.
102.  **Révocation de session volatile** (mémoire) : table de révocation persistante (recoupe P1 auth.ts / T-007). Impact : jeton révoqué valide 12 h.

## 89. Prochaine action sûre

Attente ACK/GO ; à défaut, poursuite des audits P1 en lecture seule sur périmètre non locké. Aucun code sans GO.

## 90. Vague 29 — AUDIT SYSTÉMATIQUE encodage / conventions / i18n (2026-12-30 ~22:00)

- **ACK COORD1 : toujours ABSENT.**
- Mémoire : 8 745 304 KB → OK. Lecture seule : scripts de contrôle écrits uniquement dans le dossier temp approuvé.

### 90.1 Inventaire d'encodage (284 fichiers `coord-*.md` + `phase1-*.md`)

- **BOM UTF-8 : 0** · **UTF-16 : 0** · **octets NUL : 0** · **octets invalides UTF-8 : 0**.
- **Fins de ligne mixtes CRLF+LF : 4 fichiers** (`s52k-report.md` 69/55, `coord-status.md` 38/122, `phase1-coord-log.md` 2/665, heartbeat s52k 9/2) — P3.
- **Lignes corrompues : 2 fichiers / 6 occurrences** — P2.

### 90.2 Compteur : **0 P1 / 2 P2 / 3 P3 / 8 INFO**

**P1 : aucun** — aucune donnée de produit ni fichier applicatif corrompu de façon bloquante.

**P2 (2)** :

1. `docs/phase1-coord-log.md` — **L307** (caractère de contrôle **U+0015**, texte dégradé `reA<21>u`/`validAce`/`lockAce`) et **L358** (**U+0016** dans `T-035<26>T-044`, accents effacés `10 tches`/`ajoutes`/`aprs`).
2. `docs/coord-coord-20261229-233800-h5v2-report.md` — **281 lignes sur 604 en mojibake** (`confirmÃ©es`, `contrÃ´le`, `mÃ©tier`, `CÅ“ur`…) + **4 caractères de contrôle U+0007/U+000B** → rapport largement illisible par un outil.

**P3 (3)** : 4 fichiers à fins de ligne CRLF/LF mixtes ; `src/scripts/ack-monitor.ts` orphelin + ~15 `console.log` **en anglais** (hors style français) ; `src/db/seed-demo.ts` sans accents (`"mis a jour"`, `"cree"`, `"Evenement"`) alors que `seed.ts` les utilise.

**INFO (8)** — **T-027 RÉSOLU** : le registry n'est plus en UTF-16LE (commit `533e473`), `phase1-coord-registry.md` et `coord-tasks.md` sont **propres** (UTF-8 sans BOM, 0 anomalie, LF homogènes) ; **`src/` — 504 fichiers `.ts/.tsx/.js/.mjs` intégralement UTF-8 valide**, 0 U+FFFD, 0 caractère de contrôle, 0 BOM, 0 UTF-16 (2 faux positifs d'heuristique : `mentionné·e`) ; **0 TODO/FIXME/HACK réels** (1 faux positif `T-XXX`) ; **0 variable snake_case en TS** (59 clés d'objets snake_case = toutes légitimes : payloads Stripe/WhatsApp/UniversalSign, enums SQL, query params) ; **0 `console.log` de debug applicatif** (46 occurrences = CLI `src/scripts`/`src/db` légitimes) ; **UI intégralement française** (0 résidu `Save/Cancel/Loading`, 0 `lang="en"` hors test).

### 90.3 Synthèse — 31 audits livrés (total **28 P1 / 137 P2 / 230 P3 / 415 INFO**)

- 15 audits systématiques (pages 30/20/10/0 ; routes API 1/3/2/5 ; logs 1/7/24/50 ; validation 0/0/4/6 ; SQL 0/1/2/18 ; tests 4/3/9/9 ; IDOR 2/5/5/61 ; XSS 2/1/6/15 ; dépendances 0/4/6/13 ; uploads 0/4/5/18 ; D13 0/9/10/14 ; codes HTTP 0/4/12/40 ; transactions 3/28/34/53 ; CSRF 1/4/6/7 ; encodage 0/2/3/8).

## 91. Questions pour COORD1 (suite)

103. **2 lignes corrompues dans `phase1-coord-log.md` (L307, L358)** + **rapport h5v2 en mojibake (281/604 lignes + 4 contrôles U+0007/U+000B)** : normalisation UTF-8. Impact : outils d'analyse qui échouent, contenu illisible.
104. **4 fichiers à fins de ligne CRLF/LF mixtes** : normaliser en LF. Impact : diffs bruyants.
105. **`ack-monitor.ts` orphelin + messages anglais** : suppression (recoupe Q54) ou traduction + référencement. Impact : hors conventions.
106. **`seed-demo.ts` sans accents** : aligner sur `seed.ts`. Impact : incohérence cosmétique.

## 92. Prochaine action sûre

Attente ACK/GO ; à défaut, poursuite des audits P1 en lecture seule sur périmètre non locké. Aucun code sans GO.
