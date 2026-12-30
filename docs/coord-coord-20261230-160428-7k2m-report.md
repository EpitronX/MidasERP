# Rapport — coord-20261230-160428-7k2m

## ACK
- ID : coord-20261230-160428-7k2m
- Heure début : 2026-12-30T16:04:28+01:00
- Statut : actif
- Mission : en attente → audits P1 lecture seule réalisés en attendant ACK
- Confirmation des interdictions : aucune question posée à l'utilisateur ; aucun canal utilisateur ; interlocuteur unique COORD1 ; jamais de `main`, jamais de force push, QA avant tout commit, zones interdites respectées (contacts, documents, prospection, support, webhooks, vitrine, lot25 finance, T-007 auth.ts, T-010 panier).
- **ACK COORD1 : ABSENT** à la vérification (grep `ACK COORD1` sur docs/, 0 occurrence visant mon ID) → poursuite de la tâche sûre, aucun blocage.
- Fichiers créés : `docs/heartbeat-coord-20261230-160428-7k2m.md`, ligne ajoutée `docs/coord-registry.md`, ligne CONNECT `docs/coord-log.md`, le présent rapport.

## Tâche / périmètre
- 0 tâche A_FAIRE réellement libre (les 6 tâches marquées A_FAIRE — T-025, T-026, T-027, T-031-bis, T-032-bis, T-033-bis — ont toutes un `docs/lock-*.md` `Statut: locké`).
- Repli bootstrap : audits P1 LECTURE SEULE sur périmètres non lockés et hors zones interdites.
- Périmètres audités (1 agent = 1 fichier) : `src/lib/api.ts` (+ `src/lib/api.test.ts`) et `src/lib/validation.ts` (+ `src/lib/validation.test.ts`). Aucune édition hors docs.

## Constats P1 / P2 / P3 / Info

### Audit 1 — `src/lib/api.ts` : 0 P1 / 2 P2 / 5 P3 / 8 Info
P2-1 — `supprimerParId` ne valide pas le format UUID de `id` (`src/lib/api.ts:21,26`) : un id malformé provoque une erreur Postgres 22P02 hors du catch 23503 → 500 au lieu de 404/400. 22 routes DELETE impactées. Correction : regex/zod uuid en tête de helper → 404 avant appel DB.
P2-2 — Aucun test de `supprimerParId` (`src/lib/api.test.ts:4-17` est un doublon pur de `erreurs-postgres.test.ts`) : le contrat 401/403/404/409/204 n'est couvert nulle part.
P3-1 — `switch` sans `default` ni type de retour explicite (`api.ts:17,28-41`).
P3-2 — `droitTable: string` non typé → faute de frappe = 403 permanent silencieux (`api.ts:19,23`).
P3-3 — Couplage libre `droitTable`/`table` non documenté (`api.ts:19-21`).
P3-4 — Pas de `conditionAcces` (RLS par ligne) dans le helper de suppression, latent si un rôle scopé obtient `suppression` (`api.ts:17-26`).
P3-5 — Contrat 500 non conforme `{error}` si échec non-FK (`api.ts:26-41`).
Info-1..8 — pas d'injection SQL, ordre droits→DB correct, 204/audit transactionnel OK, double surface d'export des helpers d'erreur, `estViolationUniciteEmail` détecte tout 23505, doublon de test, fichier `.ts.patch` mort, course select→delete sans verrou.

### Audit 2 — `src/lib/validation.ts` : 0 P1 / 6 P2 / 7 P3 / 8 Info
P2-1 — `dateSchema` ne valide pas le calendrier (`validation.ts:7-9`) : `"2026-02-30"` accepté → INSERT échoue → 500 au lieu de 400 (point d'entrée public API comprise).
P2-2 — Corps JSON invalide → `request.json()` lève avant `validerCorps` → 500 au lieu de 400 `{error}` (`validation.ts:739-751`).
P2-3 — Clés inconnues strippées silencieusement par zod : PATCH avec faute de frappe = 200 sans effet (tous `z.object`, ex. `:44, :146, :276`). `.strict()` recommandé sur les `*MajSchema`.
P2-4 — Schémas `*Maj` incohérents : `evenementMajSchema` non partiel (`:44-52`) vs `diffusionPlateformeMajSchema` partiel (`:61`), et routes qui écrivent `?? null` → écrasement silencieux de valeurs NULL sur PATCH.
P2-5 — `webhookAbonnementSchema.url` accepte `http://` et hôtes privés (`:28`) → SSRF potentiel, à reclasser P1 si le module d'envoi ne mitige pas (module webhooks hors périmètre, non ouvert).
P2-6 — `executionModuleClientSchema.entree: z.unknown()` non borné (`:577-581`) → payload arbitraire vers l'exécution distante, à confirmer côté registre.
P3-1..7 — messages d'erreur agrégés en anglais, champs texte non bornés, formats de date incohérents (`:260, :353`), `mouvementSchema.sens` en texte libre au lieu de `z.enum(["recette","depense"])` (`:149`), `motDePasse` sans `.max()` (`:282-286`), couverture tests 12/68 schémas, titre de test trompeur (slug).
Info-1..8 — convention 400 `{error}` respectée, éviction `editeur` cohérente en 3 couches, zod v4 dépréciations (`.url()`/`.email()`), aucune coercion, import partiel `dryRun:false` assumé, `""` = absent hétérogène, seul `refine` du fichier bon, `champVersion` verrou optimiste OK.

**Total : 0 P1 / 8 P2 / 12 P3 / 16 Info.**

## QA
- Contrôle mémoire avant vague : `wmic` → 4 067 620 Kio (> 2 500 000, vague parallèle autorisée).
- QA CI complet VERT sur branche phase-2-conception-design : `npm.cmd run lint` OK · `npm.cmd test` OK (65 fichiers, 417 tests, 0 échec) · `npx.cmd tsc --noEmit` OK (code 0) · `npm.cmd run build` OK (Next 16.5.3, 115/115 pages). 2 warnings Turbopack préexistants non liés : `src/lib/auth.ts:1` (crypto en Edge Runtime) et `src/app/api/chatter/[id]/pieces-jointes/route.ts:67` (path.join dynamique).
- Aucun code métier modifié : QA sur état inchangé.

## Commit
- Commit 1 (docs session + audits + QA) : 7495f7b. Fichiers : heartbeat, coord-registry.md, coord-log.md, rapport.

## Questions pour COORD1
1. ACK COORD1 absent pour coord-20261230-160428-7k2m : confirmer la prise de session.
2. Fichier de log scindé : `docs/coord-log.md` n'est qu'un pointeur `Voir phase1-coord-log.md` réécrit par un acteur concurrent ; ma ligne CONNECT existe en double (`coord-log.md` + `phase1-coord-log.md:207`). Lequel fait foi ?
3. Registre scindé : `docs/coord-registry.md` (créé selon bootstrap) vs `docs/phase1-coord-registry.md` (verrou T-027). Fusion à prévoir ?
4. La file `coord-tasks.md` indique 6 tâches A_FAIRE alors que 6 locks `Statut: locké` existent : synchroniser la colonne lock.
5. 3 lignes registre `coord-20261230T160000Z-bis31/32/33` annoncent « lock libre à prendre » sur T-031/032/033-bis alors que les locks hdz4/agent4 sont actifs : conflit latent à arbitrer.
6. Recommandations correctives issues des audits : traiter P2-1 `api.ts` (UUID) et P2-1 `validation.ts` (calendrier) en priorité — affectation souhaitée ?
