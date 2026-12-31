# REDO audit 26 — `src/app/api/questionnaires/route.ts`

- **ID coordonnateur** : coord-20261230-004111-3ouu
- **ISO** : 2026-12-30T20:39:57+01:00
- **Cible** : `src/app/api/questionnaires/route.ts` (GET/POST collection, **sans** `[id]`, **sans** sous-questions)
- **Nature** : re-façon « from scratch » de la section « Audit 26 » perdue ; audit P1 **lecture seule**, aucune modification de code.
- **Contexte minimal** : `src/lib/autorisation.ts` (MATRICE `questionnaires`, `estAutorise` :277, `verifierDroit` :286), `src/lib/rbac-middleware.ts` (`PREFIXES_RBAC` :17-46), `src/lib/validation.ts` (`questionnaireSchema` :290-296, `validerCorps` :739-751), `src/lib/modeles-questionnaires.ts` (`MODELES` :27), `src/lib/audit.ts` :18 + `src/lib/ecriture-auditee.ts` (`creerAvecAudit` :34), `src/db/schema-metier.ts` :526-535, `src/app/api/questionnaires/route.test.ts` (154 l.).

## Re-scan locks (statut ≠ libéré)

- `docs/lock-audit-3ouu-questionnaires-route.md` (lock historique sur la cible exacte) : **statut = libéré** (2026-12-30T18:39:00+01:00, audit livré) → ne bloque pas.
- Grep `questionnaires` dans `docs/lock-*.md` : `lock-audit-hdz4-questionnaires-id` = **libéré** (purge orpheline) ; `lock-audit-4b17-modeles-questionnaires` / `lock-audit-c411-modeles-questionnaires` = **libérés**, périmètre `src/lib/modeles-questionnaires.ts` (fichier distinct) ; `lock-t039` (périmètre `questionnaires/[id]/questions/[qid]/route.ts`) = **autre fichier**, périmètre voisin seulement ; aucun lock `efje-modeles-questionnaires` actif.
- Locks ≠ libéré au scan (ex. `t045`, `t047`, `t048a/b/d/e/f/g/h`, `t049`, `t050`, `23vr-chatter`, `hdz4-*`…) : aucun ne couvre `src/app/api/questionnaires/route.ts`.
- **Verdict : 0 lock actif sur la cible exacte → cible abordable, audit mené.**

## P1 — 0 constat

**NON, il n'y a aucun P1.** Points de contrôle passés :

- **RBAC double couche** : `verifierDroit(request, "questionnaires", "lecture"|"ecriture")` en première instruction des 2 handlers (`route.ts:9,20`) → 401/403 fail-closed ; **filet central présent** : `PREFIXES_RBAC` contient `{ prefix: "/api/questionnaires", table: "questionnaires" }` (`rbac-middleware.ts:39`) → double couche redondante (le défaut « préfixe manquant » des autres audits n'est **pas** avéré ici).
- **MATRICE** (`autorisation.ts:135-141`) : `administrateur` lecture+écriture+suppression, `gestionnaire` lecture+écriture, **`mc` lecture seule**, **`pilotage` lecture seule** (conforme AGENTS « pilotage = lecture seule ») ; `artiste`/`editeur` absents → 403 deny-by-default (`estAutorise` :277-279).
- **zod strip** : `questionnaireSchema` = `z.object` → clés inconnues stripées ; le route ne reprend que 5 champs explicitement (`route.ts:31-38`) → pas de mass assignment (`id`/`createdBy`/`createdAt` non injectables).
- **Scoping** : route sans identifiant (liste + création), aucune ligne ciblée → pas d'IDOR ; aucun filtre `client_id` ajouté (conforme AGENTS : isolation par conteneur) ; requêtes Drizzle entièrement paramétrées (`.values()`).
- **Validation** : `validerCorps` → 400 `{ error }` (`route.ts:23-26`, testé) ; champs bornés (`titre` 1..300, `description` ≤2000, `statut` enum fermé).
- **Session** : `createdBy` alimenté depuis la session (`route.ts:28,38`), session garantie par `verifierDroit` préalable ; aucun secret/effet de bord réseau.

## P2 — 2 constats

**P2-1 — `await request.json()` non gardé → 500 au lieu de 400 sur corps vide ou non JSON.**
`route.ts:23` : aucun `try/catch` autour de `request.json()` ; un corps vide/malformé lève `SyntaxError` sortant du handler → 500 Next générique, hors format `{ error }` imposé par AGENTS, alors que la faute est côté client. Contraste : `src/app/api/auth/login/route.ts:35-36` renvoie 400 `{ error: "Corps JSON invalide" }`. Motif identique au P2 des audits 23/25 (chantier global sous GO).

**P2-2 — Création de questionnaire non journalisée : `insert` nu, 0 `creerAvecAudit`.**
`route.ts:30-40` : le POST insère directement via `db.insert(questionnaires)` sans passer par `creerAvecAudit`, alors que `src/lib/audit.ts:18` impose une ligne `audit_log` pour **toute** écriture critique sur une table métier, et que ~20 routes de création y passent (grep `creerAvecAudit` : `adherents`, `artistes`, `billets`, `cotisations`, `evenements`, `lieux`, `materiel`, `mouvements`, `paiements`, `budget`, `echeances`, `echanges`…). Grep `AvecAudit|consignerAudit` dans `src/app/api/questionnaires/**` → **0 occurrence sur les écritures de la collection**. Conséquence : création (dont publication potentielle `statut:"publie"` + `accesPublic:true` → questionnaire exposé sur `/repondre`) sans trace immuable d'auteur/rôle/IP/valeurs. **Calibrage P2** (et non P1) : attribution **partiellement présente en ligne** (`createdBy`/`createdAt`, `schema-metier.ts:533-534`), contenu non financier ni PII. Correctif sous GO : `creerAvecAudit(request, questionnaires, "questionnaires", valeurs)` — applicable tel quel (le helper n'exige que la PK `id`, pas de colonne `version`).

## P3 — 5 constats

**P3-1 — POST non idempotent, aucune unicité de `titre` : double-clic = doublons.**
`route.ts:30-40` : aucun `Idempotency-Key`, aucun contrôle de doublon, et la table (`schema-metier.ts:526-535`) n'a **aucune contrainte d'unicité** (seule la PK `id`) → un retry réseau ou un double-clic crée deux questionnaires identiques.

**P3-2 — GET non paginé, retourne la table `questionnaires` entière.**
`route.ts:12-15` : `select().from(questionnaires).orderBy(desc(createdAt))` sans `.limit()` ni curseur (grep `.limit(` → 0) ; `mc`/`pilotage` (lecture seule) tirent la liste complète.

**P3-3 — Exceptions DB non mappées → 500 Next hors format `{ error }`.**
`route.ts:12-16,30-42` : ni GET ni POST n'encadrent les erreurs Postgres (panne de base, violation de contrainte) → 500 générique sans `{ error }` ni distinction 400/503 (convention AGENTS non satisfaite sur ce chemin).

**P3-4 — `modele` libre, non validé contre les clés `MODELES` : toute chaîne est persistée.**
`route.ts:37` + `validation.ts:295` : `z.string().trim().max(100).nullable().optional()` accepte n'importe quelle chaîne ; aucune vérification serveur contre `MODELES.map(m => m.cle)` (`modeles-questionnaires.ts:27`), le filtrage `find` n'existant que côté client. Donnée sale persistée plutôt que faille → P3. Hors périmètre du lock `efje-modeles-questionnaires` : constat reporté, non corrigé.

**P3-5 — Couverture de tests incomplète sur les chemins de rejet.**
`src/app/api/questionnaires/route.test.ts` (6 tests) couvre 401/403 (GET+POST), 400 zod et 201 (`:64-153`) — le brief « 0 test » serait faux — mais aucun cas : corps malformé (chemin 500 du P2-1), non-régression du journal d'audit (P2-2 ; le test `:142-153` mocke `db.insert` sans exiger de ligne `audit_log`), bornes de `questionnaireSchema` (`titre` > 300, `statut` hors enum).

## Divergences avec l'audit initial (section « Audit 26 » perdue)

- **P1 connu : AUCUN** → REDO **0 P1**, concordant.
- **P2 connus : `request.json()` non gardé + création non journalisée** → REDO **2 P2**, mêmes constats, mêmes calibrations (P2, pas P1, grâce à l'attribution en ligne `createdBy`/`createdAt`).
- **P3** : 5 constats (idempotence/unicité, pagination, exceptions 500, `modele` vs `MODELES`, tests) — couverture concordante avec l'audit initial (0 divergence de calibration).
- Antériorités confirmées : `docs/coord-audit-questionnaires-20261230.md` classait `request.json` (T6) et le journal (T7) en **P3** — calibration P2 retenue ici par cohérence avec la série 3ouu (audits 23/25), divergence notée.

## Preuves (chemin:ligne)

- `src/app/api/questionnaires/route.ts:9,20` (`verifierDroit` ×2), `:23` (`request.json()` nu — **P2-1**), `:23-26` (`validerCorps` → 400 ✓), `:28,38` (`createdBy` depuis la session), `:30-40` (insert nu sans journal — **P2-2**), `:37` (`modele` libre — P3-4), `:12-15` (GET sans `limit` — P3-2)
- `src/lib/rbac-middleware.ts:39` (entrée `/api/questionnaires` — double couche ✓), `:77-90` (droits dérivés de la méthode)
- `src/lib/autorisation.ts:135-141` (MATRICE : `mc`/`pilotage` lecture seule), `:277-279,286` (`estAutorise`/`verifierDroit`)
- `src/lib/validation.ts:290-296` (`questionnaireSchema`, zod strip), `:739-751` (`validerCorps`) ; `src/db/schema-metier.ts:526-535` (pas d'unicité `titre`, pas de colonne `version`, `createdBy`/`createdAt` présents)
- `src/lib/audit.ts:18` (convention « toute écriture critique ») ; `src/lib/ecriture-auditee.ts:34` (`creerAvecAudit`, **0 import** dans la cible) ; `src/lib/modeles-questionnaires.ts:27` (`MODELES` — non référencé par la cible)
- `src/app/api/auth/login/route.ts:35-36` (pattern `request.json()` → 400, absent ici) ; `src/app/api/questionnaires/route.test.ts:64-153` (6 tests, chemins 500/audit non couverts)
- Locks : `docs/lock-audit-3ouu-questionnaires-route.md:7` (libéré), grep `questionnaires` dans `docs/lock-*.md` → 0 lock actif sur la cible

## Conclusion (redo audit 26)

**NON, aucun P1.** RBAC double couche complet (helper + `PREFIXES_RBAC:39`), MATRICE deny-by-default avec `mc`/`pilotage` lecture seule, zod strip, Drizzle paramétré. **2 P2** (`request.json()` non gardé → 500 au lieu de 400 ; création non journalisée via `creerAvecAudit`, calibrage P2 sur attribution en ligne) et **5 P3** (POST non idempotent sans unicité `titre`, GET non paginé, exceptions DB → 500 non formatés, `modele` non validé contre `MODELES`, tests sans chemin 500 ni non-régression du journal). Correctifs sous GO COORD1.
