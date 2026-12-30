# Vérification de couverture P1 — `src/app/api/public/demandes-amelioration/route.ts` (T-048h)

- Session : sous-agent reconnaissance (lecture seule), modèle `opencode-go/mimo-v2.6-flash`
- Branche : `phase-2-conception-design` (vérifiée : `git branch --show-current`)
- Date : 2026-12-30
- **Écriture : ce fichier UNIQUEMENT. Aucune modification `src/**`, aucun commit, aucun test/lint/build.**

---

## 1. FAITS

1. **Un rapport d'audit P1 COMPLET et dédié à cette route existe et est livré** :
   `docs/coord-t048h-audit-report.md` (81 lignes) — « Rapport d'audit T-048h — P1 lecture
   seule — `src/app/api/public/demandes-amelioration/route.ts` », lock associé
   `docs/lock-t048h-audit-d37d292e.md` **statut `libéré — audit livré`
   (2026-12-30T19:16:20Z)**, rapport référencé par le lock de livraison (ligne 15).
2. **Ce rapport contient de vrais contrôles P1 sur le code** avec citations de lignes
   source : plafond/rate-limit, jeton Ed25519 + `clientId`, validation zod, scope,
   fuite d'information, DoS — tableau de verdict §3 couvrant les 6 familles de contrôles.
   Bilan annoncé : **0 P1 / 1 P2 / 5 P3 / 4 INFO**.
3. **Le commit `b2f4f45` n'est PAS un audit** : c'est la livraison QA de T-048h
   (auteur `EpitronX`, 2026-12-30 20:36:43 +0100) — il ajoute uniquement
   `route.test.ts` (225 lignes, 8 tests) + `docs/lock-t048h-demandes-amelioration.md`
   (2 fichiers, +254 lignes). **Diff sur `route.ts` : vide** (vérifié `git show b2f4f45 --stat`).
4. **Le lock de livraison porte la preuve** : `docs/lock-t048h-demandes-amelioration.md:6-9`
   → `statut: libéré`, « T-048h livré, commit `b2f4f45`, 8/8 tests, QA lint/tsc/build OK,
   clôturé COORD1 » ; lignes 15-18 → renvoi au rapport d'audit
   `docs/coord-t048h-audit-report.md` (« 0 P1 / 1 P2 / 5 P3 / 4 INFO ; recouvrement
   T-048e = OUI »), son lock `d37d292e` libéré 2026-12-30T19:16:20Z.
5. **`docs/coord-audit-t048h-demandes-amelioration.md` (mon STOP antérieur, 103 lignes)**
   confirme n'avoir audité **aucune ligne du code** : ligne 7 « ARRÊT ÉTAPE 1 — périmètre
   LOCKÉ », lignes 28-30 « aucun contrôle P1 du corps de la route n'a été mené (lecture du
   code de la route non effectuée…) », ligne 40 (constat C5) « **Aucun constat P1/P2/P3 sur
   le code de la route lui-même** ». Ce rapport décrit l'état des locks de l'époque
   (T-048e `locké`, lock nominatif `ANNULÉ — CONFLIT`) — **état depuis périmé** (cf. §4).
6. **État du working tree (risque majeur)** : `git status` → **2 fichiers modifiés NON
   commités** sur la cible : `route.ts` (+12/−3) et `route.test.ts`. La modification ajoute
   `DEFAUT_ECRITURE` (30/min) en 3ᵉ argument du `verifierDebit` POST → **corrige exactement
   le P2-1 du rapport d'audit**, avec commentaire dans le test « le quota d'écriture P2-1 est
   corrigé ». Correspond au lock encore `locke`
   `docs/lock-t048e-p21-post-ecriture.md` (owner efje, P2-1/T-052) → **un agent correcteur
   est probablement en cours sur CE fichier à l'instant T**.
7. **`docs/coord-tasks.md:142`** : T-048h statut **FAIT**, commit `b2f4f45` (+ `e17cf48`
   pour le libération de lock), scope = « décision produit D5 (statu quo confirmé, #219
   reste ouverte) ». **Ligne 154** : la correction P2-1 est une tâche distincte **T-052
   (A_FAIRE)**.

---

## 2. TABLEAUX DE LOCALISATION

### 2.1 Rapports mentionnant la route (grep `demandes-amelioration` dans `docs/coord-*.md`)

| Fichier                                           | Lignes                                                                                                                                                           | Nature de la couverture                                                                                                                                    |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `docs/coord-t048h-audit-report.md`                | 1, 6-7, 15-18, 35, 41-45, 51-54, 60-67, 73                                                                                                                       | **AUDIT P1 DÉDIÉ COMPLET** (cible unique de la route)                                                                                                      |
| `docs/lock-t048h-demandes-amelioration.md`        | 4, 8, 15                                                                                                                                                         | Preuve de livraison (commit `b2f4f45`, rapport audit)                                                                                                      |
| `docs/lock-t048h-audit-d37d292e.md`               | tout                                                                                                                                                             | Lock de l'audit, `libéré — audit livré`                                                                                                                    |
| `docs/coord-audit-api-publique-20261230.md`       | 18, 25, 63, **137-150**, 222-224                                                                                                                                 | **Route E** : audit dédié section de l'API publique (0 P1/1 P2/2 P3/1 INFO) — sur la version **94 lignes (pré-`5ba1d86`)**, citations L22-25/L46-48/L52-57 |
| `docs/coord-audit-demandes-amelioration.md`       | 1, 25-27, 39-40, 52, 55                                                                                                                                          | STOP lock (VAGUE A, 19:56Z) — **aucune ligne de code auditée** (ligne 57)                                                                                  |
| `docs/coord-audit-t048h-demandes-amelioration.md` | 3, 14, 28-30, 40                                                                                                                                                 | STOP lock (vague 3) — **aucune ligne de code auditée**                                                                                                     |
| `docs/coord-audit-ff3b-autorisation.ts.md`        | 46, 55-56, 91                                                                                                                                                    | Contrôles connexes sur la route (401/403, ordre validation/auth, bypass scope) — P3, avec `fichier:ligne`                                                  |
| `docs/coord-audit-ff3b-proxy.ts.md`               | 12, 51-52, 124                                                                                                                                                   | Vérif « réellement publique » + 401/403 GET, avec citations                                                                                                |
| `docs/coord-audit-ff3b-api-publique-scopes.ts.md` | 54, 58                                                                                                                                                           | Hors modèle de scope (D5) documenté + incohérence `origine`                                                                                                |
| `docs/coord-audit-erreurs-route.md`               | 28, 39, 65, 71, 92, 170-209                                                                                                                                      | Comparaison de conventions avec la route sœur (citations multiples)                                                                                        |
| `docs/coord-coord-20261230-000813-m7q9-report.md` | 53, 62-63, 233, 240-243, 267                                                                                                                                     | **clientId === CLIENT_ID** sur la route (`:52`), MATRICE/GET editeur, 401/403, priorité session vs Bearer — avec citations                                 |
| `docs/coord-coord-20261230-025258-k9t4-report.md` | 282, 284                                                                                                                                                         | Preuve `git show --stat b2f4f45` = tests + lock, **diff route.ts vide**                                                                                    |
| `docs/coord-coord-20261230-205000-rsi1-report.md` | 30                                                                                                                                                               | T-048h = FAIT (`coord-tasks.md:143`, `b2f4f45`, lock libéré)                                                                                               |
| `docs/coord-20261230-160431-c411-report.md`       | 746, 772                                                                                                                                                         | Redécouverte indépendante du P2-1 (débit 120 vs 30)                                                                                                        |
| Autres (signalements, sans contrôle P1 dédié)     | `coord-coord-…-do0t:239,252`, `…-r9en:216,279`, `…-r3x9:67`, `…-w4n7:116,119`, `…-az2a:134`, `…-m7wq:127,155`, `…-h4d9:51`, `3ouu-report:146,163-166`, `q7z2:21` | Mentions / constats ponctuels (souvent P3, avec citations)                                                                                                 |

### 2.2 Contrôles P1 attendus vs rapport `coord-t048h-audit-report.md`

| Contrôle P1 demandé        | Couvert ?              | Citation dans le rapport                                                                                                                                                                |
| -------------------------- | ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rate limit / plafond       | ✅                     | §1 lignes 15-18 : `route.ts:21-25` GET 360/min, `route.ts:46-47` POST 1ʳᵉ instruction avant auth/parse, 431 > 4096 o, corps 64 Ko ; P2-1 (l.35) `route.ts:44-47` seuil effectif 120/min |
| Jeton Ed25519 + `clientId` | ✅                     | INFO-2 (l.52) : `autorisation.ts:320-330` + `jeton-api-publique.ts:272-292`, fail-closed si `CLIENT_ID` absent ; §3 (l.64)                                                              |
| Validation zod             | ✅                     | §3 (l.65) : `demandeAmeliorationSchema` via `validerCorps` → 400, bornes titre 200/description 5000/page 300, corps 64 Ko avant parse                                                   |
| Scopes API publique        | ✅ (verdict documenté) | P3-2 (l.42) `route.ts:15-19,74-83` : `estAutoriseParScope` jamais appelé — **absent par conception (D5)**, documenté 3 endroits ; §3 (l.63)                                             |
| Fuite d'information        | ✅                     | §3 (l.66) : erreurs génériques, 429 sans clé/IP, GET `editeur` seul, POST = `id`+`statut`                                                                                               |
| Abus / DoS                 | ✅                     | §3 (l.67) + P3-4 (`route.ts:35-40` GET non paginé) + P3-5 (`route.ts:111-117` await Brevo)                                                                                              |

---

## 3. PREUVES (citations)

```text
[Preuve 1 — rapport d'audit dédié existant]
docs/coord-t048h-audit-report.md:1
  # Rapport d'audit T-048h — P1 lecture seule — `src/app/api/public/demandes-amelioration/route.ts`
:6  Fichier cible : … (123 lignes)   ← = contenu de HEAD (git show HEAD:… = 123 l.)
:27-29  ### P1 — 0 / Aucun. L'authentification, la validation et le plafond sont en place…
:73  **P1-C16 : couvert** … **0 P1, 1 P2, 5 P3, 4 INFO.**

[Preuve 2 — lock de l'audit, libéré]
docs/lock-t048h-audit-d37d292e.md
  - statut : **libéré — audit livré** (`2026-12-30T19:16:20Z`)
  - rapport : `docs/coord-t048h-audit-report.md` (0 P1 / 1 P2 / 5 P3 / 4 INFO …)

[Preuve 3 — lock de livraison T-048h]
docs/lock-t048h-demandes-amelioration.md:6-9
  - statut : **libéré**
  - note de clôture : T-048h livré, commit `b2f4f45`, 8/8 tests,
    QA lint/tsc/build OK, clôturé COORD1
:15-18  - audit lecture seule livré : `docs/coord-t048h-audit-report.md`
    (0 P1 / 1 P2 / 5 P3 / 4 INFO ; recouvrement T-048e = OUI) — son lock
    `docs/lock-t048h-audit-d37d292e.md` est **libéré** (audit livré 2026-12-30T19:16:20Z)

[Preuve 4 — b2f4f45 = QA/tests, PAS un audit, diff route.ts vide]
git show b2f4f45 --stat
  Author: EpitronX, Date: Wed Dec 30 20:36:43 2026 +0100
  test(t-048h): demandes-amelioration - plafond 429/431, auth, MATRICE + lock
   docs/lock-t048h-demandes-amelioration.md           |  29 +++
   …/demandes-amelioration/route.test.ts              | 225 +++++
   2 files changed, 254 insertions(+)                ← aucun hunk route.ts
(corroboration : docs/coord-coord-20261230-025258-k9t4-report.md:282
  « diff sur route.ts vide dans ce commit »)

[Preuve 5 — mon STOP antérieur : aucune ligne auditée]
docs/coord-audit-t048h-demandes-amelioration.md:7
  statut final : ARRÊT ÉTAPE 1 — périmètre LOCKÉ par un autre owner (aucun code lu/modifié…)
:28-30  « ARRÊT à l'étape 1, aucun contrôle P1 du corps de la route n'a été mené
         (lecture du code de la route non effectuée…) »
:40 (C5) « Aucun constat P1/P2/P3 **sur le code de la route lui-même** : les contrôles
         attendus (auth Bearer clientId === CLIENT_ID, scopes fermés, validerCorps zod,
         injection SQL, rate-limit, erreurs JSON) **n'ont pas été audités** »
(docs/coord-audit-demandes-amelioration.md:27 et :57 — même constat pour le 2e STOP :
 « Aucune ligne de la route n'a été lue pour les contrôles P1 » / « Aucun constat sur le
  code de route.ts : non auditée »)

[Preuve 6 — correspondance citations audit ↔ HEAD]
git show HEAD:src/app/api/public/demandes-amelioration/route.ts
  l.11 import { lireCorpsJson, verifierDebit } …   (rapport : contexte T-048e)
  l.21 const debit = verifierDebit(request, "…:lecture", …)   (rapport : route.ts:21-25 ✓)
  l.46 const debit = verifierDebit(request, "…:ecriture");     (rapport : route.ts:46-47 ✓
       — SANS 3ᵉ argument, conforme au P2-1 du rapport)
  HEAD = 123 lignes = « 123 lignes » du rapport (ligne 6) ✓

[Preuve 7 — working tree sale (agent correcteur en cours ?)]
git status --porcelain :  M route.test.ts /  M route.ts
git diff route.ts : +import { DEFAUT_ECRITURE, … } ; verifierDebit(…, DEFAUT_ECRITURE)
git diff route.test.ts : « Le POST explicite DEFAUT_ECRITURE (30 requêtes / 60 s) :
       le quota d'écriture P2-1 est corrigé (l'audit T-048h notait le défaut…) »
docs/lock-t048e-p21-post-ecriture.md : statut: **locke** (owner efje) — cible explicite
       demandes-amelioration/route.ts (P2-1 → T-052, coord-tasks.md:154)
```

---

## 4. RISQUES

- **R1 — Travail double / écrasement (élevé)** : le working tree porte des modifications
  **non commitées** de `route.ts` + `route.test.ts` cohérentes avec le lock encore actif
  `lock-t048e-p21-post-ecriture.md` (`locke`, efje). **Lancer (re)lancer un audit-écriture
  ou un fix sur ce fichier violerait R4** et pourrait écraser le travail en cours.
- **R2 — Rapport d'audit en décalage mineur avec le working tree** : les citations du
  rapport (`route.ts:44-47`, `:46-47`) valent pour **HEAD (123 lignes)** ; si le diff en
  cours est commité, le P2-1 devient obsolète (corrigé) et les numéros de lignes du POST
  décaleront (+7 l.) → le rapport restera juste historiquement mais à re-valider après commit.
- **R3 — Ancien rapport `coord-audit-api-publique-20261230.md` Route E périmé** : citations
  sur la version **94 lignes (pré-`5ba1d86`)** — ne pas s'y référer pour des lignes actuelles.
- **R4 — Redondance de STOP** : trois rapports d'arrêt sur la même zone
  (`coord-audit-t048h-…`, `coord-audit-demandes-amelioration.md`, état locks T-048e) alors
  que l'audit était **déjà livré avant** leurs dates → un 4e STOP serait sans valeur.
- **R5 — Arbitrage D5 toujours ouvert** (issue #219) : le bypass de scope est un choix
  produit documenté, pas un oubli — ne pas le re-classer en P1 sans arbitrage COORD1.

---

## 5. PROCHAINE ACTION

**NE PAS relancer l'audit P1 de cette route.** La couverture existe et est livrée :

1. **Considérer T-048h audit = COUVERT** par `docs/coord-t048h-audit-report.md`
   (0 P1 / 1 P2 / 5 P3 / 4 INFO ; lock `d37d292e` libéré) ; le livrable code
   `b2f4f45` (tests) + `5ba1d86` (plafond) sont également FAIT (`coord-tasks.md:139,142`).
2. **Traiter uniquement les restes ouverts**, qui ne sont PAS des re-audits :
   - **T-052** (P2-1, seuil `DEFAUT_ECRITURE` 30/min sur les POST) — **en cours dans le
     working tree** (diff constaté) : attendre la livraison de l'agent efje, ne rien lancer.
   - **D5 / #219** : arbitrage scope (« quel que soit son scope ») → décision produit COORD1.
   - Recommandations P3-3/4/5 (401/403 GET, pagination GET, timeout Brevo) : passe de confort
     ultérieure, hors P1.
3. Si COORD1 veut une **re-vérification post-correctif** : la faire uniquement APRÈS commit
   du diff P2-1, en lecture seule, sur les seules lignes déplacées — pas un audit complet.

---

## 6. QUESTIONS POUR COORD1

- **Q1** : Le diff working tree sur `route.ts`/`route.test.ts` (correctif P2-1) est-il le
  travail **efje sous `lock-t048e-p21-post-ecriture.md`** ? Si oui, confirmer que personne
  d'autre ne doit toucher à ces 2 fichiers avant son commit (R4).
- **Q2** : D5 / issue #219 (bypass de scope sur le POST) : **statu quo confirmé ou scope
  dédié `demandesAmelioration:ecriture`** ? La réponse clôt le seul point encore ouvert du
  rapport T-048h.
- **Q3** : Dois-je **archiver les 3 rapports de STOP** de la zone
  (`coord-audit-t048h-…`, `coord-audit-demandes-amelioration.md` + locks obsolètes T-048e)
  pour éviter qu'un futur sous-agent ne re-STOPpe sur des locks déjà résolus ?
- **Q4** : Les anciennes citations « 94 lignes » de `coord-audit-api-publique-20261230.md`
  (Route E) doivent-elles être signalées comme périmées dans un rapport de consolidation,
  ou l'archiver tel quel ?

---

_Aucun commit. Aucun fichier `src/**` modifié. Rapport = seul fichier écrit
(`docs/coord-verification-couverture-t048h.md`)._
