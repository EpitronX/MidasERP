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
| Fichier | Compteur |
|---|---|
| store/panier/commander/route.ts | 1 P1 / 5 P2 / 9 P3 / 8 INFO |
| src/proxy.ts | 1 P1 / 4 P2 / 5 P3 / 9 INFO |
| src/lib/limiteur.ts | 2 P1 / 4 P2 / 5 P3 / 5 INFO |
| src/lib/jeton-api-publique.ts (T-023) | 0 P1 / 3 P2 / 6 P3 / 4 INFO |
| src/lib/stripe.ts | 1 P1 / 5 P2 / 7 P3 / 8 INFO |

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
| Fichier | Compteur |
|---|---|
| store/panier/commander/route.ts | 1 P1 / 5 P2 / 9 P3 / 8 INFO |
| src/proxy.ts | 1 P1 / 4 P2 / 5 P3 / 9 INFO |
| src/lib/limiteur.ts | 2 P1 / 4 P2 / 5 P3 / 5 INFO |
| src/lib/jeton-api-publique.ts (T-023) | 0 P1 / 3 P2 / 6 P3 / 4 INFO |
| src/lib/stripe.ts | 1 P1 / 5 P2 / 7 P3 / 8 INFO |
| src/lib/notification-feedback.ts | 0 P1 / 2 P2 / 4 P3 / 4 INFO |

## 16. Questions pour COORD1 (suite)
11. **`src/lib/brevo.ts` fantôme** : fichier absent du dépôt. Recommandation : confirmer le nom réel ou marquer la cible inexistante. Impact : audit de repli redirigé sur `notification-feedback.ts`.
12. **Fail-open Brevo** : réponse HTTP non validée + pas de timeout sur un `await` synchrone dans le chemin 201. Recommandation : lot séparé (pas de lock couvrant ce fichier). Impact : intégration email silencieusement cassée possible.

## 17. Prochaine action sûre
Attente ACK ; poursuite des audits P1 en lecture seule sur périmètre non locké. Aucun code sans GO.
