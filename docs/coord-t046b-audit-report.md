# Rapport d'audit P1 lecture seule — T-046b (P1-C08, consentement OpenReplay)

- **Tâche** : T-046b — conditionner `demarrerSuiviAnonyme()` au consentement, y compris pages publiques
- **Mode** : AUDIT P1 LECTURE SEULE — **aucun code modifié**, aucune commande git/npm
- **Lock** : `docs/lock-t046b-audit-recon.md` (recon-t046b), libéré le 2026-12-30T19:51:18Z — `libéré — audit livré`
- **Date** : 2026-12-30 (session courante)
- **Chevauchement T-048g** : **OUI** — `docs/lock-t048g-openreplay.md` (owner **m3d7**, statut **locké / EN_COURS**) couvre `src/lib/openreplay.ts` → lecture du périmètre T-046b uniquement, aucune écriture, signalée ci-dessous.

---

## 0. Résultat du scan de locks (étape 0)

| Lock                                                                                    | Statut                    | Couverture                                 | Décision                                                                                                 |
| --------------------------------------------------------------------------------------- | ------------------------- | ------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| `docs/lock-t048g-openreplay.md` (m3d7)                                                  | **locké / EN_COURS**      | `src/lib/openreplay.ts`                    | **Chevauchement** : lecture seule de ce fichier, pas de travail d'écriture (de toute façon interdit ici) |
| `docs/lock-audit-openreplay-postfix.md` (do0t)                                          | libéré (2026-02-12 18:34) | `src/lib/openreplay.ts` (post-fix ff75eb0) | Non bloquant                                                                                             |
| Aucun lock `docs/lock-t046b*` existant avant cette session                              | —                         | —                                          | Lock créé : `docs/lock-t046b-audit-recon.md`                                                             |
| Aucun lock sur `layout.tsx` ni sur `banniere-consentement-suivi.tsx` (grep `lock-*.md`) | —                         | —                                          | Pas de conflit sur les fichiers de câblage T-046b                                                        |

---

## 1. Réponse aux questions d'audit

### (1) `demarrerSuiviAnonyme` est-il appelé sans prérequis de consentement, et où ?

**Appels existants (2) :**

- `src/app/login/page.tsx:17` (dans un `useEffect`, page publique)
- `src/app/store/proposer/page.tsx:27` (page publique sans session)

**Mais le prérequis est INTERNALISÉ dans le lib** — l'appel est inconditionnel côté page, la porte est dans le module :

- `src/lib/openreplay.ts:376-379` — `demarrerSuiviAnonyme()` enregistre le souhait puis appelle `demarrerSuiviSelonSouhait()`
- `src/lib/openreplay.ts:320` — `if (!consentementSuiviAccorde()) return; // RGPD`
- `src/lib/openreplay.ts:235` — seconde barrière dans `assurerTracker()` : `if (!consentementSuiviAccorde()) return Promise.resolve(null)`
- `src/lib/openreplay.ts:407` — `suivreEvenementMetier()` également gate (ligne 407)

**Verdict : aucun démarrage réel sans consentement** (fail-closed, double barrière + repli propre si localStorage inaccessible, `openreplay.ts:120-128`). Les pages peuvent appeler : sans clé `midas:suivi-ux-consentement` = `accorde`, rien ne démarre.

### (2) Le stockage du consentement existe-t-il déjà ?

**Oui, complet côté lib** :

- Clé : `CLE_CONSENTEMENT_SUIVI = "midas:suivi-ux-consentement"` (localStorage navigateur), valeur `"accorde"` — `src/lib/openreplay.ts:80`
- Lecture : `consentementSuiviAccorde()` — `openreplay.ts:120-128` (repli `false` sans fenêtre / sans stockage / en cas d'erreur)
- Accord : `accorderConsentementSuivi()` — `openreplay.ts:133-142` (écrit la clé puis rejoue le souhait en attente)
- Révocation : `retirerConsentementSuivi()` — `openreplay.ts:148-164` (supprime la clé + `instance.discard()` = arrêt définitif + purge des identifiants stockés tracker)
- Mémoire du refus (composant) : `CLE_REFUS_SUIVI = "midas:suivi-ux-consentement-refus"` = `"1"` — `src/components/banniere-consentement-suivi.tsx:31` (écrite directement par le composant, jamais `CLE_CONSENTEMENT_SUIVI` contournée — commenté et justifié lignes 25-30)
- **Durée de validité** : **aucune** (ni expiration de l'accord, ni renouvellement, ni expiration du refus)
- Aucun cookie ni stockage serveur pour le consentement (grep `cookie` : seul le cookie de session `src/app/layout.tsx:44-45`, sans rapport)

### (3) Couverture des pages publiques et du widget/iframe ?

- **Bannière montée globalement** : `src/app/layout.tsx:4` (import) + `src/app/layout.tsx:68` (`<BanniereConsentementSuivi />`), rendu **hors condition de session** (visible aussi hors login) — commentaire `layout.tsx:61-67`.
- **Aucun layout imbriqué** dans `/widget`, `/vitrine*`, `/repondre/[id]`, `/login`, `/confidentialite`, `/mentions-legales` (glob `layout.tsx` : 0 fichier) → la bannière couvre **toutes les routes publiques** via le layout racine.
- **Pages publiques** :
  - `/login` : appelle `demarrerSuiviAnonyme` (gate interne, cf. (1)) + `suivreEvenementMetier("connexion_echouee")` (`login/page.tsx:32`, gate `openreplay.ts:407`)
  - `/store/proposer` : idem (`store/proposer/page.tsx:27,69`)
  - `/vitrine*`, `/vitrine/[id]`, `/vitrine/informations`, `/vitrine/evenements`, `/repondre/[id]` : **aucun appel** de suivi (grep `demarrerSuivi|openreplay` : 0) → rien à conditionner, la bannière s'affiche quand même (sans objet tracking)
  - `/widget/page.tsx` : **aucun appel** de suivi (grep : 0) → pas de tracking dans l'iframe
- **`src/lib/texte-riche.ts`** : non pertinent (le texte de bannière est statique et non riche ; pas d'échappement à faire ici).

### (4) Le fix livré `ff75eb0` a-t-il déjà câblé une partie ?

**OUI — la quasi-totalité est déjà câblée dans l'arbre de travail courant :**

- `ff75eb0` = fix lib RGPD P1 (P1-1 PII / P1-2 consentement / P1-3 purge identité) — confirmé par `docs/master-directives.md:9`, `docs/coord-tasks.md:141,144`, `docs/coord-coord-20261229-233403-do0t-report.md:575-582` (0 P1 post-fix, 12/12 tests)
- **Le câblage T-046b est apparu depuis** : `src/components/banniere-consentement-suivi.tsx` **EXISTE** (contredit la prémisse de la tâche : « N'EXISTE PAS encore ») et `<BanniereConsentementSuivi />` est **monté** dans `src/app/layout.tsx:4,68` (contredit `docs/coord-20261230-160431-c411-report.md:659,687` : « 0 import » à l'époque).
- Tests dédiés présents : `src/lib/openreplay.test.ts:121-186` (« ne démarre jamais sans consentement », « démarre après accorder… », « retirer… appelle discard() »).
- ⚠️ **Statut git non vérifiable** (interdiction de commande git dans ce mandat) : `docs/coord-enquete-409cf62.md:113` avait le fichier **untracked** ; `docs/coord-tasks.md:133` porte encore T-046b **`A_FAIRE`**. **COORD1 doit confirmer commit/track avant de (re)lancer quiconque sur T-046b** (risque de double travail, cf. P2-2).

### (5) Risques RGPD + interactions T-048g

- **Trace / IP / données utilisateur** : le gating + `privateMode: true` + `respectDoNotTrack: true` + pseudonymisation (FNV-1a) + assainissement PII (`openreplay.ts:242-264, 175-223`) couvrent les risques majeurs côté client. Reste : l'ingest OpenReplay côté serveur capture **IP + User-Agent** de toute façon au premier octet — c'est inhérent au fonctionnement et doit être documenté dans `/confidentialite` (**délégation T-048g**, voir chevauchement).
- **Pas d'UI de retrait une fois accepté** (art. 21 RGPD) → P2-1 ci-dessous.
- **Deux trackers sous régimes différents** : `SuiviErreursClient` (Sentry/GlitchTip) démarre sans consentement (`layout.tsx:5,57`) — hors périmètre T-046b, déjà signalé par l'audit 23VR (`docs/coord-coord-20261230-161304-23VR-report.md:206`) → INFO.
- **Chevauchement T-048g** : le lock `docs/lock-t048g-openreplay.md` (m3d7, EN_COURS) couvre `src/lib/openreplay.ts` et inclut explicitement « complément `/confidentialite` » + P2 restants (`privateMode`/`domSanitizer`) — **toute retouche du lib ou de la page confidentialité doit passer par m3d7/COORD1**.

---

## 2. Constats classés

| #   | Sév.   | Fichier:ligne                                                                                             | Constat                                                                                                                                                                                                                                                                                                                                                                                                       |
| --- | ------ | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C1  | **P2** | `src/components/banniere-consentement-suivi.tsx:42-48` + `src/app/confidentialite/page.tsx:35`            | **Aucune réversibilité du consentement dans l'UI (art. 21 RGPD)** : après « Accepter » la bannière ne se réaffiche jamais (aucun accès à `retirerConsentementSuivi()`), après « Refuser » elle ne se réaffiche jamais non plus (clé refus persistante) → impossible de changer d'avis sans vider localStorage manuellement, alors que `/confidentialite` promet « retirer votre consentement à tout moment ». |
| C2  | **P2** | `docs/coord-tasks.md:133` vs `src/app/layout.tsx:4,68` + `src/components/banniere-consentement-suivi.tsx` | **Incohérence de statut / risque de double travail** : T-046b encore `A_FAIRE` et prémisse « fichier à créer » alors que le fichier existe et est monté ; statut de commit inconnu (mandat sans git) ; le fichier était `untracked` à l'enquête 409cf62. À trancher avant tout GO.                                                                                                                            |
| C3  | P3     | `src/lib/openreplay.ts:80,123,136` + `banniere-consentement-suivi.tsx:31`                                 | **Aucune durée de validité** du consentement (accord et refus définitifs, pas de renouvellement périodique — recommandation CNIL/CMP).                                                                                                                                                                                                                                                                        |
| C4  | P3     | `src/app/widget/page.tsx` (0 appel suivi) + `src/app/layout.tsx:68`                                       | **Bannière affichée dans l'iframe `/widget`** embarquée sur sites tiers alors qu'aucun tracking n'y est jamais initié → bruit UX dans l'iframe (seule page autorisée en `X-Frame-Options`, `next.config.ts`). Exclure `/widget` du rendu ou accepter et documenter.                                                                                                                                           |
| C5  | P3     | `src/components/banniere-consentement-suivi.tsx:110-112`                                                  | **Formulation potentiellement trompeuse** : « Aucune donnée personnelle n'est enregistrée » — l'ingest côté serveur reçoit tout de même IP/UA ; à nuancer (« ni nom, ni email, ni contenu de saisie ») et à apparier avec le complément `/confidentialite` (délégation T-048g).                                                                                                                               |
| C6  | INFO   | `src/lib/openreplay.ts:120-129,320,235,407`                                                               | Double barrière de consentement + repli fail-closed (sans fenêtre / storage restreint ⇒ `false`) : **aucune porte non gateée détectée**.                                                                                                                                                                                                                                                                      |
| C7  | INFO   | `src/lib/openreplay.test.ts:121-186`                                                                      | Tests du gate présents (3 scénarios : sans consentement, accord + rejouage du souhait, retrait + discard).                                                                                                                                                                                                                                                                                                    |
| C8  | INFO   | `src/app/vitrine*/**`, `src/app/repondre/[id]/*`, `src/app/widget/page.tsx`                               | **Aucun appel de suivi** sur ces pages publiques (grep 0) : rien à conditionner ; couverture assurée par le layout racine.                                                                                                                                                                                                                                                                                    |
| C9  | INFO   | `src/app/layout.tsx:5,51-52,57`                                                                           | `SuiviUxClient` (gated par consentement via `demarrerSuiviUx`) OK ; `SuiviErreursClient` (Sentry) non gated → hors périmètre T-046b, déjà tracé 23VR.                                                                                                                                                                                                                                                         |
| C10 | INFO   | `docs/lock-t048g-openreplay.md:3-8`                                                                       | **Chevauchement T-048g actif** (m3d7, `src/lib/openreplay.ts`) — lecture seule respectée.                                                                                                                                                                                                                                                                                                                     |
| C11 | INFO   | `src/lib/texte-riche.ts`                                                                                  | Non pertinent pour cette tâche (texte de bannière statique).                                                                                                                                                                                                                                                                                                                                                  |

**Décompte : P1 = 0 · P2 = 2 · P3 = 3 · INFO = 6**

---

## 3. Verdict

**T-046b est fonctionnellement LIVRÉ dans l'arbre de travail courant (0 P1)** : le tracker est gateé à double niveau sur le consentement, la bannière existe, est montée globalement (donc pages publiques comprises), le refus est mémorisé, le retrait libère `discard()`, et les tests couvrent la chaîne. La prémisse de la tâche (« fichier à créer ») et le statut `A_FAIRE` de `coord-tasks.md:133` sont **obsolètes**.

**Reste à traiter sous T-046b (avant de passer à FAIT)** : C1 (réversibilité art. 21, seul vrai point RGPD ouvert du périmètre), C2 (statut/commit à confirmer — sans git je ne peux pas trancher), C3-C5 en complément UX/transparence.

**Chevauchement T-048g : OUI** — toute modification de `src/lib/openreplay.ts` ou de `/confidentialite` (C5, complément confidentialité) doit être arbitrée avec le lock actif de m3d7.

## 4. Plan de fix recommandé (sous GO, hors de ce rapport)

1. **C1 — P2 (sous GO T-046b)** : rendre le consentement réversible dans l'UI. Option minimale : un lien discret « Gérer le suivi d'expérience » (page `/confidentialite` ou réglages) qui affiche l'état et appelle `retirerConsentementSuivi()` / propose de réaccorder (en effaçant aussi `CLE_REFUS_SUIVI`). Alternative : ré-afficher la bannière après N jours (lie à C3). **1 fichier composant + éventuellement `confidentialite/page.tsx` — vérifier que `/confidentialite` n'est pas dans le périmètre T-048g (m3d7) avant d'y toucher.**
2. **C2 — process** : COORD1 confirme `git status` sur `banniere-consentement-suivi.tsx` + `layout.tsx` (commité ? untracked ?) et met `coord-tasks.md:133` à jour (FAIT si commité + QA verte, sinon rattacher le reste au GO).
3. **C3/C5 — P3** : expiration/renouvellement du consentement (clé datée) + reformulation de la phrase de bannière ; **C4** : exclure `/widget` du rendu de la bannière si arbitrage UX.
4. Ne **pas** toucher à `src/lib/openreplay.ts` sans coordination T-048g (lock m3d7 actif).
