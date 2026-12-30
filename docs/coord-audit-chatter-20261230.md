# Audit P1 lecture seule — famille `src/app/api/chatter/**` (2026-12-30) — **STOP : périmètre intégralement verrouillé**

- **Périmètre assigné** : `src/app/api/chatter/**` (audit sécurité, modèle `docs/coord-audit-recherche-20261230.md`).
- **Mode** : LECTURE SEULE — aucun fichier `src/` modifié, aucun lock posé ni libéré, aucun commit, aucune commande npm, aucune question posée à l'utilisateur. **Seul fichier créé : `docs/coord-audit-chatter-20261230.md`** (ce rapport).
- **Branche** : `phase-2-conception-design` (vérifiée : `git branch --show-current`).
- **Verdict Étape 0 : STOP** — **6/6 routes du périmètre sont couvertes par un lock actif** (statut ≠ libéré) au moment du scan final. Aucun constat d'audit n'est classé (0 P1 / 0 P2 / 0 P3 / 0 INFO), l'audit n'est pas livré. Conflit et chronologie détaillés ci-dessous, avec arbitrage demandé à COORD1.

---

## Étape 0 — Arbre exact des routes et contrôle des locks

### Arbre (glob `src/app/api/chatter/**`, vérifié à 2 moments de la session — identique)

```
src/app/api/chatter/
├── route.ts                                     GET + POST   (159 l.)  ← fil d'une fiche (lecture/écriture)
├── [id]/
│   └── pieces-jointes/
│       └── route.ts                             POST          (87 l.)  ← upload pièce jointe
├── pieces-jointes/
│   └── [id]/
│       └── fichier/
│           └── route.ts                         GET           (55 l.)  ← téléchargement pièce jointe
├── mentions/
│   ├── route.ts                                 GET            (liste des mentions)
│   ├── route.test.ts                            (test — pas une route)
│   ├── non-lues/
│   │   └── route.ts                             GET            (compteur non lues)
│   └── [id]/
│       └── lu/
│           ├── route.ts                         PATCH          (état lu)
│           └── route.test.ts                    (test — pas une route)
```

**Arbre : 6 fichiers `route.ts` / 6 routes + 2 fichiers de test.** Méthodes exportées : GET/POST (racine), POST (upload), GET (téléchargement), GET (mentions), GET (non-lues), PATCH (lu). Aucune route DELETE dans la famille.

### Contrôle des locks — 3 scans chronologiques (l'arbre de locks évolue pendant la session)

**Scan 1 (initial, glob `**/lock-*.md`) : 36 locks**, dont **1 seul** citant le périmètre : `lock-audit-hdz4-chatter-mentions-lu.md` (statut `locké`, `docs/lock-audit-hdz4-chatter-mentions-lu.md:7`) → périmètre : `chatter/mentions/[id]/lu/route.ts` (cible) + `chatter/mentions/route.ts` et `chatter/mentions/non-lues/route.ts` (lecture comparative). À ce stade, 3 routes semblaient libres (`chatter/route.ts`, `chatter/[id]/pieces-jointes`, `chatter/pieces-jointes/[id]/fichier`) et l'analyse préparatoire a démarré sur elles.

**Scan 2 (grep `chatter|pieces-jointes|fichier` sur TOUS les `docs/lock-*.md`, y compris untracked `??` — `git status --porcelain` listé intégralement)** : un 2ᵉ lock était apparu — `lock-audit-hdz4-chatter-pieces-jointes.md` (statut `locké`, ligne 7) → périmètre : `chatter/pieces-jointes/[id]/fichier/route.ts` + `chatter/[id]/pieces-jointes/route.ts` (+ `chatter/pieces-jointes/[id]/route.ts`, **fichier qui n'existe pas** dans l'arbre — écart de périmètre côté lock) → **2 routes de plus exclues**.

**Scan 3 (final, juste avant rédaction)** : un 3ᵉ lock était apparu — `lock-audit-hdz4-chatter-racine.md` (statut `locké`, ligne 7) → périmètre : `src/app/api/chatter/route.ts` (GET + POST) + `src/lib/chatter.ts` (+ lectures comparatives `mentions/route.ts`, `utilisateurs/mentionnables`, `push.ts`, `rls.ts`, `autorisation.ts`, 2 composants UI) → **dernière route exclue**.

**Verdict : les 3 locks chatter sont actifs (statut `locké`, owner `coord-20261230-153132-hdz4`, horodatage déclaré `2026-12-30T15:31:32Z`) et couvrent 6/6 routes → STOP intégral, aucun conflit de lecture partielle possible, aucune route auditable.**

### Inventaire locks au scan final (43 fichiers `docs/lock-*.md`)

- **Locks actifs (statut ≠ libéré) : 16** — `3ouu-webhooks-abonnements-route`, `4035-stripe-lib`, `brevo-reserver-envoi-postfix`, `efje-feature-flags`, **`hdz4-chatter-mentions-lu`**, **`hdz4-chatter-pieces-jointes`**, **`hdz4-chatter-racine`**, `hdz4-store-revue`, `hdz4-store-signalements-id`, `hdz4-utilisateurs-mentionnables`, `licence-verifier-postfix`, `v0hf-budget-id`, `t024-limiteur`, `t025-migration-doublon`, `t035-modules-client`, `t037-erreurs`.
- **Locks libérés : 27** (dont `k3m9-webhooks-dispatch` libéré 16:20:58Z, `e9ad-lieux-id-route` libéré 16:26:10, `3ouu-cles-api-route` libéré 16:19:39, et les netstoyages orphelins hdz4/t0xx).
- **Grep périmètre dans TOUS les locks** (`(?i)chatter`, actifs + libérés + untracked) → **exactement 3 fichiers** : les 3 locks hdz4 ci-dessus ; aucun autre lock (actif ou libéré) ne cite `api/chatter` ni `pieces-jointes`. Le lock untracked `lock-audit-3ouu-cles-api-route.md` (`??` dans `git status`) ne couvre que `src/app/api/cles-api/route.ts`.

### Conflit à arbitrer (COORD1)

| Question | Éléments |
|---|---|
| **Conflit** | Périmètre chatter **100 % verrouillé** par un seul owner (`coord-20261230-153132-hdz4`) via 3 locks : racine + pièces jointes + mentions. Aucune route restante → audit impossible sans arbitrage. |
| **Chronologie** | Les locks `chatter-racine` et `chatter-pieces-jointes` **n'existaient pas au premier scan** de cette session (36 locks) et sont apparus ensuite (43 locks au scan final) : le périmètre s'est verrouillé pendant l'exécution de l'assignation. Aucun des 3 locks n'a été posé ni libéré par ce sous-agent. |
| **Rec. 1** | Relancer cet assignement après libération des 3 locks hdz4 (audit alors en un seul lot sur les 6 routes, aucune relecture à refaire hors contexte). |
| **Rec. 2** | Si COORD1 estime que le lock hdz4 est orphelin/inactif (les autres locks du même owner ont été nettoyés « sans heartbeat actif < 15 min » à 15:06:42Z alors que ces 3 locks déclarent un horodatage postérieur 15:31:32Z), demander confirmation de l'activité du heartbeat hdz4 puis trancher libération/arbitrage. |
| **Écart lock** | `lock-audit-hdz4-chatter-pieces-jointes.md:4` cite `src/app/api/chatter/pieces-jointes/[id]/route.ts` — **fichier inexistant** (seul `[id]/fichier/route.ts` existe) ; périmètre à corriger côté owner. |

---

## Éléments factuels hors périmètre (aucun constat d'audit classé)

### 1. Point QA transmis par COORD1 — path traversal sur `nomFichier` (route **exclue** : lockée)

Vérification factuelle demandée explicitement, effectuée avant détection du lock (`lock-audit-hdz4-chatter-pieces-jointes`), **sans livraison d'audit de la route** :

- **Constat : le path traversal sur `nomFichier` n'est PAS exploitable.** `src/app/api/chatter/[id]/pieces-jointes/route.ts:64` construit `const nomFichier = \`${randomUUID()}.${extension}\`` : segment de chemin intégralement **généré côté serveur** (UUID4 `crypto.randomUUID`, caractères hex + tirets) ; `extension` provient de `EXTENSIONS_PAR_MIME[fichier.type]` (`src/lib/chatter-stockage.ts:9-13` : allowlist fermée `application/pdf`→`pdf`, `image/jpeg`→`jpg`, `image/png`→`png`). **Le client n'a aucune influence sur le nom de chemin** : ni `..`, ni séparateur `/` ou `\`, ni nom libre ne peuvent atteindre `path.join(DOSSIER_CHATTER, nomFichier)` (`route.ts:67`).
- `DOSSIER_CHATTER = path.join(process.cwd(), "stockage", "chatter")` (`chatter-stockage.ts:7`) : dossier **hors `public/`**, jamais servi statiquement ; volume Docker `chatter_data` monté **`:ro`** sur le conteneur cron (`docker-compose.yml:160`) et en écriture sur l'app (`docker-compose.yml:101`).
- `nomOriginal` (`fichier.name`, `route.ts:75`) **n'est jamais utilisé dans un chemin système** : stocké en colonne `text` (`src/db/schema-metier.ts:879`) et restitué uniquement en header `Content-Disposition` avec `encodeURIComponent` (`pieces-jointes/[id]/fichier/route.ts:52`).
- Le **warning de build** (« fichier dynamique », traçage fs Turbopack sur `path.join`) est un **faux positif de traçage statique** : Next.js ne peut pas résoudre le chemin à la construction ; il n'indique aucune faille. Warning préexistant documenté (`docs/constats-securite-routes-3-2026-12-28.md:5`, `docs/coord-coord-20261230-013042-0zyw-report.md:78`).
- Observation **hors périmètre, non classée** (route lockée) : côté téléchargement `path.join(DOSSIER_CHATTER, piece.cheminFichier)` (`fichier/route.ts:47`) lit une valeur DB sans défense en profondeur (`basename`/normalisation) — sûr aujourd'hui car la valeur est toujours le UUID+extension écrit à la ligne 64.

### 2. Lectures effectuées (contexte collecté, non exploité en audit)

Routes : `chatter/route.ts` (159 l.), `chatter/[id]/pieces-jointes/route.ts` (87 l.), `chatter/pieces-jointes/[id]/fichier/route.ts` (55 l.) — intégralement lues. Contexte : `src/lib/chatter.ts`, `src/lib/chatter-tables.ts`, `src/lib/chatter-stockage.ts`, `src/lib/validation.ts:116-118` (`chatterMessageSchema`) et `:739-751` (`validerCorps`), `src/lib/autorisation.ts` (MATRICE L12-275, `estAutorise` L277-279, `verifierDroit` L286-302), `src/lib/rbac-middleware.ts` (L17-46 `PREFIXES_RBAC`, L92-113), `src/proxy.ts` (L8-63 `CHEMINS_PUBLICS`, L70-102), `src/lib/rls.ts` (51 l.), `src/lib/push.ts:108-126` (`notifierMention`), `src/db/schema-metier.ts:860-899` (3 tables chatter), `src/app/api/contacts/[id]/route.ts` (comparatif). Tests : grep `chatter` dans `src/**/*.test.ts` → `src/lib/chatter.test.ts` + 2 tests `mentions` (ceux-ci, lockés aussi).

**Aucun de ces éléments n'est classé en P1/P2/P3/INFO** : l'analyse a été interrompue au moment du constat de verrouillage intégral. Le rapport d'audit complet reste à produire par le propriétaire du lock ou après libération.

---

## Bilan global

| Sévérité | Nb |
|----------|----|
| **P1** | **0** |
| **P2** | **0** |
| **P3** | **0** |
| **INFO** | **0** |
| **Total (constats d'audit)** | **0** |

Chiffres exacts de l'étape 0 : **6 routes** dans le périmètre → **6 exclues pour lock actif (100 %)** → **0 route auditable** ; **43 locks** au scan final (**16 actifs / 27 libérés**), dont **3 actifs couvrant le périmètre chatter** ; **0 fichier modifié** hors ce rapport ; **0 commit** ; **0 question utilisateur**.

**Statut : STOP — conflit de locks rapporté, audit non livré (conformément à la règle « si tout est locké, STOP et rapporte le conflit »).**

### Interdictions respectées

- Seul fichier créé : `docs/coord-audit-chatter-20261230.md` ; aucun fichier `src/` ni autre `docs/` modifié ; aucun lock posé ni libéré ; aucun commit/push ; aucune commande npm (uniquement glob/grep/read/`git branch --show-current`/`git status --porcelain`) ; **aucune question posée à l'utilisateur**.
