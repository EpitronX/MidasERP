# Audit 4/8 — Export FEC (`src/lib/export-fec.ts` + route d'appel)

- **Vague** : COORD1 → VAGUE A, audit 4/8, lecture seule, GO accordé.
- **Branche** : `phase-2-conception-design` (vérifiée via `git branch --show-current`).
- **Date** : 2026-12-30.
- **Périmètre** : `src/lib/export-fec.ts` (283 lignes), route la plus directe `src/app/api/export-fec/route.ts` (63 lignes), + UI `src/app/export-fec/*` et contrôles transverses (autorisation, RBAC, validation, CSV).
- **Écriture** : ce fichier uniquement. Aucune modification de `src/**`, aucun commit, aucun lint/test/build.

## Contrôles préalables

| Contrôle                                      | Résultat                                                                            |
| --------------------------------------------- | ----------------------------------------------------------------------------------- |
| Mémoire R2 (`wmic OS get FreePhysicalMemory`) | `FreePhysicalMemory=8886872` KB ≈ 8,5 Go > 1 300 000 KB → **GO**                    |
| `glob src/lib/export-fec.ts`                  | existe                                                                              |
| `glob src/app/api/**/fec/**`                  | aucun dossier `fec` ; la route d'appel réelle est `src/app/api/export-fec/route.ts` |
| Locks `docs/lock-*.md` sur le périmètre       | **aucun lock actif** : grep `export-fec                                             | fec`dans`docs/lock-*.md`ne renvoie qu'une seule ligne,`docs/lock-audit-3ouu-mouvements-route.md:16`, qui écarte explicitement le périmètre (« 0 périmètre actif sur ces fichiers »). Aucun lock ne cite `export-fec.ts`ni`/api/export-fec`. → poursuite |

## FAITS (constats conformes, preuves)

1. **Droits d'accès : corrects, en triple couche, deny-by-default.**
   - `src/app/api/export-fec/route.ts:15` → `verifierDroit(request, "mouvements", "lecture")`, refus retourné tel quel (`route.ts:16`) → 401 sans session / 403 rôle (`src/lib/autorisation.ts:286-302`).
   - MATRICE `src/lib/autorisation.ts:59-63` : `mouvements` = administrateur, gestionnaire, pilotage **uniquement** ; `estAutorise` (`autorisation.ts:277-279`) renvoie `false` par défaut.
   - Filet redondant : `src/lib/rbac-middleware.ts:30` (`/api/export-fec` → table `mouvements`) appelé par `src/proxy.ts:96-99` ; proxy 401/redirect sans session (`proxy.ts:84-91`).
   - Aucune voie API publique : aucun `mouvements` dans `src/lib/api-publique-scopes.ts` (grep 0 match).
   - UI : entrée de nav filtrée par rôle `mouvements` (`src/components/barre-navigation.tsx:18`).
2. **Format FEC** : 18 champs exacts (`export-fec.ts:59-78`), séparateur tabulation choisi et documenté (`:80`, commentaire `:17-19`), lignes CRLF (`:259`), dates `AAAA-MM-JJ` → `AAAAMMJJ` (`:103-105`), montants en valeur absolue, virgule décimale, 2 décimales, pas de millier (`:111-125`), en-tête conforme en première ligne (`:152-154`), séparateur/retours ligne neutralisés dans chaque champ (`champFec`, `:127-130`).
3. **Intégrité comptable** : chaque mouvement exporté produit exactement 2 lignes débit/crédit de même montant (`:200-241`) ; totaux accumulés en **entiers de centimes**, jamais en flottant (`:247-249`, `:274-283`) → `equilibre` par addition entière (`:265`) ; aucune donnée devinée : mouvement sans compte, sens non reconnu ou montant nul est exclu et listé en `lacunes` (`:162-190`) ; numéros d'écriture contigus `000001…N` dans le fichier (`:192-193`).
4. **Aucune fuite de PII/secret/chemin** dans la sortie : libellés comptables saisis + SIREN d'env (`:255-256`) ; l'aperçu JSON ne renvoie que comptages, totaux, lacunes et `sirenConfigure` (`route.ts:42-54`). Aucun chemin interne, aucun secret.
5. **Tests unitaires** : `src/lib/export-fec.test.ts` (11 tests : équilibre, lacunes, sens, sens de débit/crédit, format montant, nom de fichier) — pattern repo respecté.
6. **Validation des paramètres → 400 `{ error }`** présente (`route.ts:24-29`), format maison (voir P2-1 pour l'écart à la convention zod).
7. **Aucun scope API publique ni webhook** n'appelle `genererFec` : seul import externe est `normaliserSens` (`src/lib/previsionnel-tresorerie.ts:8`).

## Constats

### P1 — aucun

Aucun P1 : pas d'export pour un rôle non autorisé, pas de fuite de secret/PII, pas de contournement de session.

### P2

- **P2-1 — Validation de période incomplète (pas de zod, pas d'ordre, pas de date réelle) → 500 au lieu de 400.**
  - Ligne exacte : `src/app/api/export-fec/route.ts:23-29` (regex `^\d{4}-\d{2}-\d{2}$` faite main, hors `src/lib/validation.ts`).
  - Écarts : (a) convention AGENTS « valider avec un schéma zod de `src/lib/validation.ts` → 400 `{ error }` » non appliquée (le repo n'a pas de schéma zod de query, mais la route n'utilise aucun schéma partagé) ; (b) aucun contrôle `debut <= fin` → `debut > fin` = fichier d'en-tête seule avec `equilibre: true` (faux « équilibré ») ; (c) aucune validité calendrier réelle : `debut=2026-13-45` passe la regex puis est passé à Postgres sur la colonne `date` (`route.ts:34`) → erreur Postgres 22007 → **500** non interceptée (pas de try/catch dans la route).
  - Nuance : `dateSchema` (`validation.ts:7-9`) est lui aussi regex-only, donc un simple zod ne suffirait pas — il faut un `.refine` date réelle.

- **P2-2 — Drapeau `equilibre` toujours vrai par construction + téléchargement possible d'un FEC incomplet via l'API directe.**
  - Lignes exactes : `src/lib/export-fec.ts:247-249` (chaque mouvement ajoute le même montant des deux côtés) et `:265` (`equilibre: totalDebitCentimes === totalCreditCentimes`) → infailliblement `true` dès qu'aucun montant n'est invalide ; la branche UI « écart : ne pas exporter en l'état » (`src/app/export-fec/export-fec-form.tsx:96-99`) est donc **mortte**.
  - Ligne exacte : `src/app/api/export-fec/route.ts:56-61` renvoie le fichier sans condition sur `resultat.lacunes` → un appel direct (`curl` avec cookie) télécharge un FEC **excluant silencieusement** les mouvements incomplets ; le seul avertissement est UI, après aperçu (`export-fec-form.tsx:108-143`).
  - Risque : remise à l'expert-comptable d'un FEC incomplet/non équilibré par rapport aux livres, sans signal serveur. La conformité A47 A-1 exige l'exhaustivité des écritures de l'exercice.

- **P2-3 — `EcritureNum` réinitialisée à chaque export : doublons si deux exports partiés d'un même exercice sont fusionnés.**
  - Lignes exactes : `src/lib/export-fec.ts:158` (`let numero = 0;`) et `:192-193` (`String(numero).padStart(6, "0")`).
  - La norme impose un numéro d'écriture unique **par journal et par exercice**. Ici la numérotation ne dépend que du contenu du fichier exporté : exports janv.–juin puis juil.–déc. → deux fois `000001…`. Aucun contrôle, aucun avertissement, ni dans la lib ni dans la route. Le commentaire d'en-tête (`:1-19`) documente le séparateur mais pas cette limite.

### P3

- **P3-1 — Pas d'anti formula-injection (écart avec les conventions CSV du dépôt).**
  - Ligne exacte : `src/lib/export-fec.ts:127-130` (`champFec` ne filtre que `\t\r\n`).
  - `src/lib/csv.ts:63,90-92` neutralise systématiquement `= + - @` en tête de champ (« P1-1 » dans ce fichier). Ici `PieceRef` (justificatif), `EcritureLib`, `CompteLib`, `JournalLib` sont du texte libre : une valeur `=WEBSERVICE("http://…")` serait exécutée à l'ouverture du `.txt` dans Excel. Arbitrage délicat : préfixer une apostrophe casserait le format fiscal strict → plutôt signaler l'usage dans l'UI/la doc que modifier le champ.

- **P3-2 — `ASSOCIATION_SIREN` jamais injecté en déploiement Docker.**
  - Lignes exactes : présent dans `.env.example:239-240`, **absent** de `docker-compose.prod.yml` (environnement `app`, lignes 15-54) et de `scripts/provisionner-client.sh` (grep 0 match) → en production Docker le nom de fichier sera `SIRENINCONNUFEC….txt` (`export-fec.ts:255-256`). L'API délivre quand même le fichier (`route.ts:56`) ; seul l'UI prévient (`export-fec-form.tsx:100-106`). Conforme à la règle de « dégradation silencieuse », mais c'est un coût de conformité fiscale.

- **P3-3 — Nom de fichier non échappé dans l'en-tête `Content-Disposition`.**
  - Ligne exacte : `src/app/api/export-fec/route.ts:60` — `filename="${resultat.nomFichier}"` où le SIREN vient de l'env sans validation (format 9 chiffres non vérifié) : un `"` dans `ASSOCIATION_SIREN` casse l'en-tête. Env maîtrisée par l'admin → risque résiduel faible.

- **P3-4 — Troncature (pas arrondi) à 2 décimales, montant non borné à 2 décimales à la saisie.**
  - Lignes exactes : `src/lib/export-fec.ts:120` (`(decimalBrut + "00").slice(0, 2)` = troncature) + `src/lib/validation.ts:150` (`montant: z.number()` sans `multipleOf(0.01)` ni raffinement) → saisi `100.999` → exporté `100,99` (un centime perdu, et le commentaire `export-fec.ts:107-110` prétend ne jamais introduire d'arrondi non présent dans la donnée). Aucun flottant non borné ailleurs : totaux en entiers (`:274-283`) ✓.

- **P3-5 — Chargement complet en mémoire, sans streaming ni plafond de période, et sans index sur la date.**
  - Lignes exactes : `src/app/api/export-fec/route.ts:31-35` (select sans `LIMIT`, sans borne de durée de période) ; `src/lib/export-fec.ts:152` + `:259` (tableau de lignes **puis** string complète → ~2× la taille du fichier en RAM) ; aucun `index(` dans `src/db/schema-metier.ts` → séquence complète sur `mouvements.date` à chaque export. Volume actuel d'association modeste → risque de timeout/fuite mémoire faible aujourd'hui, mais aucun garde-fou (période de 10 ans acceptée).

- **P3-6 — Champs multi-devises toujours vides alors que la table porte `devise`/`tauxApplique` (latent).**
  - Lignes exactes : `src/lib/export-fec.ts:216-217` (`Montantdevise: ""`, `Idevise: ""`) vs `src/db/schema-metier.ts:300-302`. Aujourd'hui sans risque : les routes `src/app/api/mouvements/route.ts:31` et `[id]/route.ts:40` n'écrivent jamais `devise` (défaut `EUR`, `mouvementSchema` n'a pas de champ devise) → tout est en EUR. Dès qu'un mouvement non-EUR sera saisi, l'export publierait un montant en devise d'origine sans conversion ni indication.

- **P3-7 — Détails de conformité mineurs** : `ValidDate` = date d'écriture (`export-fec.ts:215`) au lieu d'une date de validation distincte ; tri intra-jour par `id` uuid (`:146-149`, ordre non chronologique le même jour) ; `debut > fin` → fichier vide « équilibré » (cf. P2-1) ; aucun test sur les paramètres de la route (tests lib uniquement — conforme au pattern repo « unitaires uniquement », simplement à noter).

## PREUVES (relevé ligne par ligne)

- `route.ts:15-16` : `verifierDroit(request, "mouvements", "lecture")` + `if (refus) return refus`.
- `route.ts:23-29` : regex date faite main → `{ error: "Paramètres debut et fin requis (AAAA-MM-JJ)" }` 400 ; pas de `debut <= fin`, pas de zod.
- `route.ts:31-40` : `db.select().from(mouvements).where(and(gte(date, debut), lte(date, fin)))` sans limite → `genererFec(liste, { siren: process.env.ASSOCIATION_SIREN, dateCloture: fin })`.
- `route.ts:56-61` : `new NextResponse(resultat.contenu)` (tout en mémoire), `Content-Type: text/plain; charset=utf-8`, `Content-Disposition` non échappé.
- `export-fec.ts:59-78` : 18 entêtes FEC ; `:80` séparateur `"\t"` ; `:111-125` `montantAbsoluFec` (rejet `0`/non numérique, troncature à 2 déc.) ; `:127-130` `champFec` ; `:161-250` boucle d'écriture (lacunes puis 2 lignes) ; `:255-256` nom `SIREN + "FEC" + dateCloture + ".txt"` ; `:265` `equilibre` ; `:274-283` conversion centimes entières.
- `autorisation.ts:59-63` : MATRICE `mouvements` ; `:277-279` `estAutorise` ; `:286-302` `verifierDroit` (401/403).
- `rbac-middleware.ts:30` + `proxy.ts:84-99` : 401 sans session, 403 RBAC redondant.
- `csv.ts:63,90-101` : conventions CSV repo (anti-formule, RFC 4180, CRLF) — comparaison utilisée pour P3-1.
- `schema-metier.ts:276-306` : colonnes `mouvements` (aucun index sur `date`, `devise` défaut `EUR`).
- `.env.example:239-240` vs `docker-compose.prod.yml:15-54` : `ASSOCIATION_SIREN` non déclaré côté compose.
- Locks : `docs/lock-audit-3ouu-mouvements-route.md:16` seule occurrence, qui exclut explicitement `export-fec` du périmètre verrouillé.

## AUCUN COMMIT

Aucun `git commit`, aucune modification de `src/**`, aucun lint/test/build exécuté (interdits respectés). Seul `docs/coord-audit-export-fec.md` a été créé. Le `git status` de la branche contient des modifications d'autres agents (reports/docs), non touchées par cet audit.

## RISQUES (synthèse)

1. **Conformité fiscale** : FEC incomplet téléchargeable sans refus serveur (P2-2), numérotation non unique sur l'exercice si exports partiés (P2-3), nom de fichier sans SIREN en déploiement Docker (P3-2).
2. **Robustesse** : 500 sur date regex-valide mais calendrier-invalide, export vide « équilibré » si `debut > fin` (P2-1).
3. **Sécurité résiduelle** : injection de formule à l'ouverture du fichier dans un tableur (P3-1), en-tête `Content-Disposition` non échappé (P3-3). Accès : aucun risque identifié (triple contrôle conforme).
4. **Performance** : sans index ni borne de période, séquence + double bufferisation en mémoire (P3-5) — faible aux volumes actuels.

## PROCHAINE ACTION

Soumettre à COORD1 l'arbitrage des 3 P2 (P2-1 validation zod+ordre+date réelle, P2-2 refus de téléchargement tant que `lacunes > 0` + réparer le drapeau `equilibre`, P2-3 numérotation par exercice ou documentation « export annuel unique ») et le classement P3-1/P3-2 ; aucune correction ne sera appliquée sans GO (audit lecture seule terminé).

## QUESTIONS POUR COORD1

1. **P2-1** : faut-il imposer un schéma zod partagé (query `debut`/`fin` avec `.refine` date réelle + `debut <= fin` + plafond de durée) → 400 `{ error }`, ou la regex maison suffit-elle au regard des autres routes du repo (qui valident aussi leurs query params à la main) ?
2. **P2-2** : la route GET doit-elle refuser le téléchargement (409/422 `{ error }`) tant que `lacunes.length > 0`, en forçant l'aperçu ? Ou conserver le laissez-passer UI actuel ?
3. **P2-3** : persister un compteur d'écritures par exercice (migration DB) ou documenter/imposer « un export FEC = l'exercice complet » ?
4. **Droits** : la MATRICE donne `lecture` sur `mouvements` à `pilotage` (lecture seule KPI) → ce rôle peut donc déclencher l'export FEC complet. Conforme à la matrice, mais : faut-il restreindre l'export FEC à `administrateur`/`gestionnaire` (droit `ecriture` ou table dédiée) ?
5. **P3-1** : arbitrage anti formula-injection vs conformité FEC — préfixe `'` (casse le format) ou simple avertissement UI/documentaire ?
