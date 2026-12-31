# Rapport d'audit T-048h — P1 lecture seule — `src/app/api/public/demandes-amelioration/route.ts`

- **Tâche** : T-048h — P1-C16 (scope + plafond sur la route)
- **Mode** : AUDIT P1 LECTURE SEULE — aucun fichier modifié, aucune commande git/npm
- **Lock** : `docs/lock-t048h-audit-d37d292e.md` (créé `2026-12-30T18:22:52Z`)
- **Fichier cible** : `src/app/api/public/demandes-amelioration/route.ts` (123 lignes)
- **Contexte lu** : `src/lib/api-publique-scopes.ts`, `src/lib/jeton-api-publique.ts`, `src/lib/validation.ts`, `src/lib/limiteur.ts` (LOCK T-024, non touché), `src/lib/limiteur-api-publique.ts`, `src/lib/autorisation.ts`, `src/lib/notification-feedback.ts`, `src/app/api/public/v1/demandes-amelioration/route.ts`, `src/db/schema-metier.ts`

---

## 1. Recouvrement T-048e : **OUI**

La route est **déjà couverte par T-048e** (rate-limit 11 routes `/api/public/*`, owner `efje`, commit `5ba1d86`, QA vert — `docs/coord-coord-20261230-144137-efje-report.md:91-98`) :

- `route.ts:21-25` — GET : `verifierDebit(request, "public:demandes-amelioration:lecture", { maxRequetes: 360, fenetreMs: 60_000 })` → 429 + `retry-after` au dépassement.
- `route.ts:46-47` — POST : `verifierDebit(request, "public:demandes-amelioration:ecriture")` en **première instruction**, avant lecture du corps et avant toute auth (`limiteur-api-publique.ts:156-166`).
- En-tête `Authorization` > 4096 o → 431 (`limiteur-api-publique.ts:172-178`).
- Corps JSON borné à 64 Ko avant parse, y compris chunked (`limiteur-api-publique.ts:230-296`), via `lireCorpsJson` appelé `route.ts:49`.
- Module dédié `src/lib/limiteur-api-publique.ts` (T-048e) : indépendant de `src/lib/limiteur.ts` (LOCK T-024) — vérifié, aucun import croisé.

**Constat de recouvrement** : le volet « plafond » de P1-C16 est **livré par T-048e** ; T-048h ne doit pas re-câbler le limiteur sur cette route. Conformément à la consigne, la suite se limite aux écarts résiduels constatés hors périmètre livré.

---

## 2. Constats classés

### P1 — 0

Aucun. L'authentification, la validation et le plafond sont en place et le corps est borné avant parse.

### P2 — 1

| #    | Constat                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Fichier:ligne                                                                                                      |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| P2-1 | **Plafond d'écriture effectif = 120/min, pas 30/min** : le POST appelle `verifierDebit` sans 3ᵉ argument → défaut `DEFAUT_LECTURE` (120/min), alors que le commentaire annonce « débit plus strict qu'une lecture » et que `DEFAUT_ECRITURE` (30/min) existe mais **n'est jamais utilisé nulle part dans le projet** (grep : seule définition). Même modèle sur les POST `evenements`, `billets` (systémique). Le spam d'insertion DB + email admin reste donc 4× plus ouvert que prévu. **Rattachable à T-048e (owner efje) : ne pas corriger ici, signaler à l'owner.** | `src/app/api/public/demandes-amelioration/route.ts:44-47` + `src/lib/limiteur-api-publique.ts:33-36,68-71,167-171` |

### P3 — 5

| #    | Constat                                                                                                                                                                                                                                                                                                                                                                                                                                            | Fichier:ligne                                                                                          |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| P3-1 | **Aucun test de route** : ni test de dépassement de plafond (429), ni test d'auth/jeton sur cette route — critère QA de T-048h (« test dépassement plafond = refus ») non couvert. Seul le lib est testé (`src/lib/limiteur-api-publique.test.ts`) ; seul `contacts/route.test.ts` a un test de route.                                                                                                                                             | `src/app/api/public/demandes-amelioration/route.ts` (absence de `route.test.ts` colocé)                |
| P3-2 | **Scope volontairement absent** : tout jeton Bearer valide, quel que soit son scope (ex. `lieux:lecture` minimal), peut écrire ici (`estAutoriseParScope` n'est pas appelé). **Décision documentée et délibérée** (D5 : « une demande n'est pas liée à une table précise », commentaires en 3 endroits) — classé P3 et non P1 : résiduel = vecteur de spam de la boîte email admin via `notifierNouveauFeedback`, borné par le plafond 120/min/IP. | `src/app/api/public/demandes-amelioration/route.ts:15-19,74-83` + `src/lib/autorisation.ts:236-240`    |
| P3-3 | **GET sans session → 403 au lieu de 401** : logique inline équivalente à `verifierDroit` mais qui renvoie `403 "Non autorisé"` là où la convention (`autorisation.ts:293-295`) renvoie `401 "Non authentifié"`. Écart cosmétique de convention, pas de fuite.                                                                                                                                                                                      | `src/app/api/public/demandes-amelioration/route.ts:27-33`                                              |
| P3-4 | **GET non paginé** : `select().from(...).orderBy(desc(...))` sans `limit` → réponse potentiellement non bornée (croissance linéaire du tableau). Interne (rôle `editeur` uniquement), donc impact faible.                                                                                                                                                                                                                                          | `src/app/api/public/demandes-amelioration/route.ts:35-40`                                              |
| P3-5 | **Appel HTTP Brevo `await` dans le chemin de requête sans timeout** : `notifierNouveauFeedback` est _best-effort_ côté exceptions (`notification-feedback.ts:55-80`) mais bloque la réponse 201 le temps du `fetch` externe (défaut Node sans borne explicite). Ralenti l'attaquant autant que la victime, borné par le plafond — mais un endpoint lent peut accumuler des connexions.                                                             | `src/app/api/public/demandes-amelioration/route.ts:111-117` + `src/lib/notification-feedback.ts:61-74` |

### INFO — 4

| #      | Constat                                                                                                                                                                                                                                                                             | Fichier:ligne                                                               |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| INFO-1 | **Recouvrement T-048e = OUI** (voir §1) : plafond + 429 + 431 + bornage corps livrés sur cette route (commit `5ba1d86`).                                                                                                                                                            | `route.ts:21,46`                                                            |
| INFO-2 | **clientId local vérifié** : `obtenirJetonApiPublique` compare `jeton.clientId !== process.env.CLIENT_ID` → rejet si CLIENT_ID absent (fail-closed) ; signature Ed25519 + expiration + révocation `jti` (T-023) vérifiées en amont.                                                 | `src/lib/autorisation.ts:320-330` + `src/lib/jeton-api-publique.ts:272-292` |
| INFO-3 | **Jumeau v1** : `POST /api/public/v1/demandes-amelioration` existe avec clé de débit distincte (`public:v1:...`) → un même client peut cumuler les deux quotas (2×120/min) sur le même actif (insert + email). Comportement documenté, à garder en tête si le plafond est resserré. | `src/app/api/public/v1/demandes-amelioration/route.ts:16-20`                |
| INFO-4 | **Limiteur en mémoire par processus** : compteurs perdus au redémarrage, non partagés entre instances derrière un répartiteur — limite connue et documentée du module (même modèle que `limiteur.ts`). Pas de journalisation de l'IP (contrainte respectée, aucun `console.*`).     | `src/lib/limiteur-api-publique.ts:7-16,50`                                  |

---

## 3. Réponse à P1-C16 (scope + plafond)

| Volet                            | Verdict                           | Détail                                                                                                                                                                                                                |
| -------------------------------- | --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Plafond / quota**              | ✅ Couvert                        | 429 + `retry-after` présent, appelé en 1ʳᵉ ligne avant auth et parse (T-048e). Réserve P2-1 : seuil d'écriture effectif 120/min au lieu de 30/min (défaut `DEFAUT_LECTURE`, `DEFAUT_ECRITURE` inutilisé).             |
| **Scope**                        | ⚠️ Absent **par conception** (D5) | Documenté en 3 endroits, cohérent avec la MATRICE (`ecriture` ouvert à tous les rôles authentifiés). Classé P3-2 : vérifier que le produit confirme ce choix ; sinon ajouter un scope dédié côté T-048e/future tâche. |
| **Auth Bearer + clientId local** | ✅                                | `clientId === CLIENT_ID`, fail-closed si variable absente.                                                                                                                                                            |
| **Validation du corps**          | ✅                                | `demandeAmeliorationSchema` (zod) via `validerCorps` → 400 ; dates/champs bornés (titre 200, description 5000, page 300) ; corps 64 Ko max avant parse.                                                               |
| **Fuite d'informations**         | ✅                                | Erreurs génériques ; 429 ne révèle pas la clé/IP ; GET interne `editeur` seul ; réponse POST = `id` + `statut` uniquement.                                                                                            |
| **Abus / DoS**                   | ✅ résiduel                       | Rate-limit + bornage suffisants ; réserves P3-5 (await Brevo) et P3-4 (GET non paginé), tous deux bornés/internes.                                                                                                    |

---

## 4. Verdict

**P1-C16 : couvert** — la route bénéficie du plafond T-048e (recouvrement **OUI**) et l'absence de scope est une décision produit documentée (D5), pas une faille ouverte. **0 P1, 1 P2, 5 P3, 4 INFO.**

## 5. Recommandations (aucune exécutée — lecture seule)

1. **P2-1 → owner T-048e (efje)** : faire passer les POST `/api/public/*` sur `DEFAUT_ECRITURE` (30/min) ou corriger le commentaire `route.ts:44-45` si 120/min est le choix voulu ; cohérence avec `evenements`/`billets`.
2. **P3-1 → QA T-048h** : ajouter un test de route 429 sur cette route (critère QA de la tâche), en s'appuyant sur le pattern de `contacts/route.test.ts`.
3. **P3-2 → produit/COORD1** : confirmer le « quel que soit son scope » (D5) ; si refusé, scope dédié `demandesAmelioration:ecriture` dans `api-publique-scopes.ts` (liste fermée).
4. **P3-3/4/5** : non bloquants, à regrouper dans une future passe de confort si le périmètre l'autorise.
5. **Ne pas modifier `src/lib/limiteur.ts`** (LOCK T-024) ni recâbler le limiteur de cette route (déjà livré par T-048e).
