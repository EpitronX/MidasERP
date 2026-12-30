# Audit — Données de démonstration / seeds (VAGUE A · GO accordé)

- **Périmètre** : `src/lib/donnees-demo.ts` (+ `.test.ts`), `src/db/seed-demo.ts`, `src/db/seed.ts` (`db:seed`), `src/db/creer-administrateur.ts` (`db:creer-admin`), `src/db/creer-editeur.ts`, `package.json` scripts, appels/invocations (UI, routes, compose, Dockerfile, `.env.example`).
- **Mode** : lecture seule — **0 modification de code, 0 commande npm, 0 commit, 0 seed exécutée**.
- **Branche / HEAD** : `phase-2-conception-design` · `4b3fd4f` (2026-12-30 21:29:58 +0100).
- **Unique fichier d'écriture** : ce rapport.

## 0. Contrôles préalables

| Contrôle                                           | Résultat                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GATE mémoire R2 (`wmic OS get FreePhysicalMemory`) | `7 649 572 KB` ≥ 1 300 000 → **poursuite**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Lock `docs/lock-*.md` couvrant le périmètre        | **1 lock trouvé** : `docs/lock-audit-c411-seed-demo.md` — id/owner `coord-20261230-160431-c411`, cible `src/db/seed-demo.ts`, horodatage `2026-12-30T19:55:00+01:00`, **statut : `libéré`** (révocation COORD1 2026-12-30T18:02:13Z, puis clôture audit 2026-12-30T20:25:00+01:00 avec rapport « 1 P1 / 2 P2 / 5 P3 / 2 Info ») → **aucun lock `locké` → pas de STOP**. Re-scan `lock-*.md` : seuls `lock-audit-3ouu-materiel-route.md` et `lock-rapport-bus-horodatages-20261230.md` citent « seed » en texte, sans viser ce périmètre. |
| Fichiers du périmètre (glob)                       | `src/lib/donnees-demo.ts`, `src/lib/donnees-demo.test.ts`, `src/db/seed-demo.ts` ; `src/**/*demo*` = 3 fichiers, `src/scripts/*demo*` = **0** ; `db:seed` = `src/db/seed.ts`.                                                                                                                                                                                                                                                                                                                                                            |
| Règle d'outils (recoupement `git show`)            | `git status --porcelain` sur les 6 fichiers → **vide** (HEAD == worktree) ; toutes les lignes citées ci-dessous recoupées par `git show HEAD:<fichier>` (sorties reproduites en colonne « preuve »).                                                                                                                                                                                                                                                                                                                                     |

## 1. FAITS (état des lieux)

1. **Le seed de démo n'est appelable ni depuis l'UI ni depuis une route.** `grep -i "seed"` sur `src/app/**` → **0 occurrence** ; sur tout `src/**` → uniquement `src/db/seed.ts`, `src/db/seed-demo.ts`, `src/lib/donnees-demo.ts`, `src/lib/donnees-demo.test.ts`. `grep -S "demo"` sur `src/app/**` → seuls faux positifs du type `commandeModuleSchema` / `lignesCommandeModules` (contient « deMo »), vérifiés ligne par ligne dans `api/store/commandes/route.ts:7,51,100` et `api/stripe/webhook/route.ts:8,52…208` → **aucun endpoint de seed**. Invoqué uniquement en CLI : `package.json:18` `"db:seed-demo": "tsx src/db/seed-demo.ts"`.
2. **Un garde-fou d'environnement existe** : `seedDemoRefuse()` (`donnees-demo.ts:48-51`) refuse si `NODE_ENV === "production"` sauf `DEMO_AUTORISER_PRODUCTION = "oui"` ; appelé en tête de `seedDemo()` (`seed-demo.ts:36-41`, `process.exit(1)`). Testé par `donnees-demo.test.ts:39-46`. **Il n'existe aucun garde « base déjà peuplée »** (ni sur `seed-demo`, ni sur `seed.ts`).
3. **Un mot de passe de démo codé en dur** : `MOT_DE_PASSE_DEMO_PAR_DEFAUT = "demo-midaserp-2026"` (`donnees-demo.ts:34`), utilisé en repli par `seed-demo.ts:43` (`process.env.DEMO_MOT_DE_PASSE ?? MOT_DE_PASSE_DEMO_PAR_DEFAUT`), partagé par les 5 profils dont **`administrateur`** (`donnees-demo.ts:8-9` → `admin.demo@midaserp.local`).
4. **`db:creer-admin` / `db:creer-editeur` n'ont aucun défaut** : identifiants et mot de passe **exclusivement** via variables d'env, exigés (`creer-administrateur.ts:13-22`), longueur ≥ 12 (`:24-29`) ; idem éditeur (`creer-editeur.ts:19-31`). **Aucune backdoor par défaut côté bootstrap.**
5. **PII** : toutes les adresses sont `@midaserp.local` (TLD local non routable), téléphone `0600000000` (numéro fictif manifeste), noms systématiquement marqués « (demo) » (`Alice Admin (demo)`, `Camille Martin (demo)`…), adresse `1 rue de la Demo, Exempleville`. **Aucune donnée réelle copiée, aucun risque RGPD de personne réelle.**
6. **Monetary** : le jeu démo insère de vraies lignes chiffrées en base — billet `15.00`, cotisation `20.00`, cachet `300.00`, mouvement `45.00` (`donnees-demo.ts:81,89,94-95,101`) — reprises telles quelles par les KPI/trésorerie si le seed tourne sur une base réelle ; la dédup du mouvement n'est clé que sur `poste` (`seed-demo.ts:219-227`).
7. **Silence du dépôt** : lecture intégrale de `donnees-demo.ts` (104 l.), `seed-demo.ts` (239 l.), `seed.ts` (56 l.) → **0 clé/secret/token** ; `grep "demo-midaserp-2026"` sur `src/**,docs/**` → uniquement `donnees-demo.ts:34` + rapports d'audit (documentation, pas d'artefact exécutable).
8. **Tests** : `donnees-demo.test.ts` (5 tests) couvre `PROFILS_DEMO` (unicité e-mails), `dateIsoDansJours`, `construireJeuDemo`, `motDePasseDemoValide` et **`seedDemoRefuse`** → les fixtures sont bien consommées par la suite de tests, conformément au pattern « logique pure dans `src/lib` testée » d'AGENTS.md. Le script `seed-demo.ts` (accès DB) n'est pas testé — cohérent (pas de tests DB/HTTP dans le projet).
9. **`.env.example` ne déclare ni `DEMO_AUTORISER_PRODUCTION` ni `DEMO_MOT_DE_PASSE`** (`Select-String -Pattern "DEMO"` → 0 occurrence) ; `docker-compose*.yml`, `Dockerfile*`, `infra/*` → **0 invocation de seed et 0 `NODE_ENV`**.

## 2. Constats

### P1-1 — Compte `administrateur` de démo avec secret public + garde contingent à `NODE_ENV` (non forcé par l'exécuteur)

- **Lignes exactes** : `src/lib/donnees-demo.ts:8-9` (`role: "administrateur"`, `email: "admin.demo@midaserp.local"`), `:34` (`MOT_DE_PASSE_DEMO_PAR_DEFAUT = "demo-midaserp-2026"`) ; `src/db/seed-demo.ts:43` (repli sur le défaut), `:54,64,74` (hash + insert/update **avec `actif: true`**), `:36-41` (garde).
- **Preuve `git show`** : `git show HEAD:src/lib/donnees-demo.ts` → `9: email: "admin.demo@midaserp.local"`, `34: export const MOT_DE_PASSE_DEMO_PAR_DEFAUT = "demo-midaserp-2026";` ; `git show HEAD:src/db/seed-demo.ts` → `36: if (seedDemoRefuse(process.env)) {`, `43: const motDePasse = process.env.DEMO_MOT_DE_PASSE ?? MOT_DE_PASSE_DEMO_PAR_DEFAUT;`.
- **Pourquoi P1** : si `db:seed-demo` est lancé sur une base réelle, il crée **ou met à jour** (`seed-demo.ts:61-67` : `update … set { nom, motDePasseHash, role, actif: true }`) un compte `administrateur` **actif** dont le secret est un littéral public présent dans le dépôt → backdoor administrateur utilisable sur `/login` hors dev. La garde ne dépend que de `NODE_ENV === "production"` : `tsx` ne force pas `NODE_ENV` et aucun `NODE_ENV` n'est posé dans `docker-compose*.yml` (vérifié, 0 occurrence) → sur un hôte avec `NODE_ENV` non défini, `seedDemoRefuse` retourne `false` et **le seed passe**. De plus `DEMO_AUTORISER_PRODUCTION=oui` neutralise tout.
- **Antériorité** : **SD1 P1** de l'audit c411 (`docs/coord-20261230-160431-c411-report.md:555`) — constat **confirmé non corrigé** (fichier identique en HEAD, worktree propre).
- **Correctif proposé (sous GO)** : refuser le mot de passe par défaut dès `NODE_ENV=production` _ou_ `DEMO_MOT_DE_PASSE` absent (exiger un secret explicite ≠ littéral) ; forcer `process.exit` si `NODE_ENV` absent en prod ; journaliser toute dérogation.

### P2-1 — Garde contournable par un littéral statique, sans interlock « base déjà peuplée », sans trace

- **Lignes** : `src/lib/donnees-demo.ts:48-51` (`return environnement.DEMO_AUTORISER_PRODUCTION !== "oui";`), `src/db/seed-demo.ts:36-41`.
- **Preuve `git show`** : `git show HEAD:src/lib/donnees-demo.ts` → `48: export function seedDemoRefuse(…)`, `50: return environnement.DEMO_AUTORISER_PRODUCTION !== "oui";`.
- Un simple `DEMO_AUTORISER_PRODUCTION=oui` dans l'environnement suffit, sans journal ni second facteur ; aucun contrôle « la base contient déjà des données réelles ». **Antériorité SD2 P2** (c411 :556) — non corrigé.
- **NB** : la règle du brief « absence de garde = P1 » ne s'applique pas littéralement (une garde existe) ; la combinaison garde fragile + secret public = P1-1 ci-dessus.

### P2-2 — Montants de démo insérés comme vraies données financières

- **Lignes** : `src/lib/donnees-demo.ts:81` (`prix: "15.00"`), `:89` (`montant: "20.00"`), `:94-95` (`montantSaisi/montantCalcule: "300.00"`), `:101` (`montant: "45.00"`) ; consommation : `src/db/seed-demo.ts:192,176,214,225` ; dédup mouvement uniquement sur `poste` (`:219-227`).
- **Preuve `git show`** : `git show HEAD:src/lib/donnees-demo.ts` → lignes 81/89/94/95/101 conformes ; `git show HEAD:src/db/seed-demo.ts` → `176: await db.insert(cotisations).values({ adherentId, ...jeu.cotisation });`, `225: await db.insert(mouvements).values(jeu.mouvement);`.
- Si le seed tourne sur une base réelle, ces lignes alimentent trésorerie/KPI sans marqueur « démo » exploitable côté lecture (seul le `poste`/`nom` contient « (demo) ») → totaux faussés, risque de reprise dans un export/comptabilité. Dépend du P1-1 (exécution en prod).

### P2-3 — `db:seed` non idempotent (tarifs + compte Brevo) — antériorité, pas de régression

- **Lignes** : `src/db/seed.ts:29` (`insert(paliersTarifs).values(grille)` aveugle), `:32-35` (nouveau `comptesBrevo` UUID à chaque run), `:38-45` (re-pointage des paliers `essentiel`).
- **Preuve `git show`** : `git show HEAD:src/db/seed.ts` → `29: await db.insert(paliersTarifs).values(grille);`, `33: .insert(comptesBrevo)`.
- Impact monetary/quotas (doublons tarifaires, compteur Brevo du jour remis à 0 → dépassement plafond réel). **Déjà rapporté** : `docs/coord--report.md:111` (P2-6) et `docs/coord-2783-report-backup.md:175` (classé P1 là-bas). Je note **convergence, aucune nouvelle découverte** ; aucun garde d'environnement sur ce seed non plus (mais c'est le seed _voulu_ en prod selon `docs/runbook-deploiement-prod.md:238` → il n'est pas « de démo »).

### P3-1 — `DEMO_AUTORISER_PRODUCTION` / `DEMO_MOT_DE_PASSE` absents de `.env.example`

- Vérifié : `Select-String -Path .env.example -Pattern "DEMO"` → 0 occurrence. Règle AGENTS.md (« toute nouvelle variable va dans `.env.example` ») violée. **Antériorité SD6 P3** (c411 :560) — non corrigé.

### P3-2 — Validation du mot de passe démo = longueur seule

- **Ligne** : `src/lib/donnees-demo.ts:42-44` (`return motDePasse.length >= LONGUEUR_MIN_MOT_DE_PASSE;`) — un `DEMO_MOT_DE_PASSE` identique au défaut ou faible (≥ 12) est accepté, y compris en production via la dérogation. **Antériorité c411 :694.**

### P3-3 — Consentement marketing fictif `accepteEmails: true`

- **Lignes** : `src/lib/donnees-demo.ts:78` (`accepteEmails: true`), `src/db/seed-demo.ts:148` (`dateConsentement: new Date()`). Un contact de démo créé sur une base réelle porte un consentement e-mail « accordé » sans personne réelle derrière → annuaire/compteur de consentements faussé (plafond contacts Essentiel, exports RGPD).

### Info

- **I1 — PII factice conforme** : domaine `@midaserp.local`, `0600000000`, noms « (demo) », adresse « Exempleville » → aucun risque de personne réelle, aucune donnée réelle dans le dépôt (lecture intégrale + `git show`).
- **I2 — Seed non exposé** : 0 route/0 bouton UI (cf. FAITS 1) ; exécution = accès shell au dépôt + `npm run db:seed-demo`, donc pas de « seed en prod » par simple requête HTTP.
- **I3 — Bootstrap propre** : `db:creer-admin` / `db:creer-editeur` sans défaut, exigent env + ≥ 12 caractères (FAITS 4) → **pas de backdoor hors seed démo**.
- **I4 — Tests cohérents** : 5 tests sur les fonctions pures, dont la garde production (FAITS 8).

## 3. RISQUES

1. **Backdoor administrateur** (P1-1) : secret public dans le dépôt + `NODE_ENV` non garanti → compte admin actif sur toute base où le seed a tourné ; régression non corrigée depuis l'audit c411 (SD1).
2. **Seed en production contournable** (P2-1) : dérogation = littéral statique, sans interlock ni journal ; aucun contrôle « base peuplée ».
3. **Intégrité financière** (P2-2/P2-3) : lignes de démo et doublons tarifaires absorbés par les calculs réels (trésorerie, KPI pilotage, quotas Brevo).
4. **Dette RGPD faible mais réelle** (P3-3) : faux consentements, faux contacts dans un annuaire potentiellement exporté.
5. **Conformité documentation** (P3-1) : variables non documentées → un opérateur ne saura pas que la dérogation existe, ni que le défaut est public.

## 4. PROCHAINE ACTION

Remonter le lot à COORD1 pour arbitrage GO correction (aucune modification effectuée, aucun commit) :

- **Lot unique proposé** (aligné sur la question déjà posée `docs/coord-20261230-160431-c411-report.md:606`) : rejeter `MOT_DE_PASSE_DEMO_PAR_DEFAUT` dès `NODE_ENV=production` ou `DEMO_MOT_DE_PASSE` absent (exiger ≠ littéral), interlock « base déjà peuplée », journalisation de `DEMO_AUTORISER_PRODUCTION`, déclaration `DEMO_*` dans `.env.example`.
- Correction **P2-3** (`db:seed` idempotent : upsert + `onConflictDoNothing`) : déjà tracée ailleurs → éviter le doublon de travail, confirmer l'owner.

## 5. QUESTIONS POUR COORD1

1. **Q1** : confirmer le classement **P1-1** (conforme à l'antériorité SD1) ou fusionner avec SD1–SD4 dans le lot unique déjà proposé §606 du rapport c411 ?
2. **Q2** : qui porte la correction `seed.ts` idempotent (P2-3) — audit `2783` (classé P1 là-bas) ou ce lot « données de démo » ? Calibration divergente P1/P2 à trancher.
3. **Q3** : la dérogation `DEMO_AUTORISER_PRODUCTION=oui` doit-elle être **interdite en prod** (suppression du littéral) ou conservée avec journalisation obligatoire ?
4. **Q4** : faut-il un marqueur « démo » systématique sur les lignes insérées (colonne ou préfixe vérifiable) pour permettre un nettoyage/tri en base réelle ?

---

_Aucun commit · aucune modification hors de ce rapport · toutes les lignes citées recoupées par `git show HEAD:` (worktree propre vérifié par `git status --porcelain`)._
