# Rapport d'audit — `src/app/api/erreurs/route.ts` (+ imports directs)

- **Session** : sous-agent COORD1 → VAGUE A, audit 1/2 (lecture seule, GO accordé)
- **Modèle** : `opencode-go/mimo-v2.6-flash`
- **Branche** : `phase-2-conception-design`
- **Date** : 2026-12-30
- **Écritures** : CE FICHIER UNIQUEMENT. Aucune modification de `src/**`, aucun `git commit`, aucun lint/build/test, aucun contact avec le bus (tasks/registry/log/locks).

---

## 0. Contrôle préalable des verrous (OBLIGATOIRE)

| Fichier verrou                                                                                   | Statut                                                                                        | Couvre mon périmètre ?   |
| ------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------- | ------------------------ |
| `docs/lock-t033-erreurs.md` (cible `src/lib/erreurs.ts`)                                         | **libéré** (l.8 « libéré (nettoyé automatiquement…) », l.11 « libéré (clôturé par COORD1…) ») | oui → **libre**          |
| `docs/lock-t037-erreurs.md` (cible `src/lib/erreurs.ts`)                                         | **libéré** (l.7 « libéré (tâche FAIT prouvée — clôture COORD1…) »)                            | oui → **libre**          |
| `docs/lock-audit-c411-suivi-erreurs-client.md` (cible `src/components/suivi-erreurs-client.tsx`) | **`locké`** (l.6) — mode AUDIT P1 LECTURE SEULE                                               | **non** (hors périmètre) |

- Recherche `api/erreurs` dans `docs/lock-*.md` : **0 correspondance** → aucun verrou ne couvre `src/app/api/erreurs/route.ts`.
- Recherche `erreurs` dans `docs/lock-*.md` : seuls `t033`, `t037` (libérés) et `suivi-erreurs-client` (locké, hors périmètre).
- **Décision** : je poursuis. `src/lib/erreurs.ts` est couvrable (verrous libérés).
- ⚠️ **Signal à COORD1** : `src/components/suivi-erreurs-client.tsx` est **locké par `coord-20261230-160431-c411`**. Je l'ai **lu seulement** (import direct de la route, indispensable pour suivre le flux POST), **aucun constat n'est ciblé sur ce fichier**, aucune action proposée dessus — pour ne pas créer un double audit sur la même cible.

---

## 1. FAITS (périmètre audité)

Fichiers lus : `src/app/api/erreurs/route.ts` (61 lignes, 7 imports directs) ; imports directs : `src/lib/autorisation.ts`, `src/lib/validation.ts`, `src/lib/erreurs.ts`, `src/db/schema-metier.ts`, `src/db/index.ts` (via `@/db`) ; référentiels de comparaison : `src/lib/api.ts`, `src/lib/rbac-middleware.ts`, `src/proxy.ts`, `src/lib/limiteur.ts`, `src/lib/limiteur-api-publique.ts`, `src/app/api/public/demandes-amelioration/route.ts`, `src/instrumentation.ts`, `src/app/erreurs/page.tsx`, `src/scripts/purger-donnees-temporaires.ts`.

1. **2 handlers** : `GET` (liste, `route.ts:13-35`) et `POST` (signalement client, `route.ts:41-61`). **Aucun `DELETE`** (le dossier `src/app/api/erreurs/` ne contient que `route.ts`).
2. `verifierDroit` est **la première instruction** des deux handlers (`route.ts:14-15` et `route.ts:42-43`), sur la table `erreursApplication`, droits `lecture` / `ecriture`.
3. La MATRICE (`autorisation.ts:154-161`) ouvre l'écriture aux **6 rôles** et n'accorde `lecture` **qu'à `editeur`** ; `estAutorise` est **deny-by-default** (`autorisation.ts:278` : `MATRICE[table]?.[role]?.includes(droit) ?? false`).
4. Redondance en profondeur : `proxy.ts:84-91` (401 sans session), `rbac-middleware.ts:28` (`/api/erreurs` → `erreursApplication`) + `droitPourMethode` (`rbac-middleware.ts:77-90`), puis le contrôle de la route. Trois barrières indépendantes sur les mêmes droits.
5. `POST` valide via `validerCorps(erreurClientSchema, await request.json())` → 400 `{ error }` (`route.ts:45-48`). `erreurClientSchema` = `message` (1-2000), `pile` (≤10000, nullable), `route` (≤500, nullable) — **aucun champ `utilisateurId`** (`validation.ts:330-334`), l'id est déduit de la session (`route.ts:50,57`), cohérent avec le commentaire anti-usurpation `route.ts:39-40`.
6. `utilisateurId` : `session?.userId ?? null` (`route.ts:57`), jamais lu depuis le corps.
7. Assainissement **à l'écriture** : `enregistrerErreur` applique `assainirMessageErreur` (`erreurs.ts:187`) et **n'écrit `pile` qu'hors production** (`erreurs.ts:181` : `pileAutorisee = !environnementProduction()`).
8. **Aucun `console.*` dans la route** ; journalisation uniquement dans `src/lib/erreurs.ts` (échec d'insert `erreurs.ts:199-202`, journal serveur `erreurs.ts:230-233` sous `masquerSecrets`).
9. **Aucun limiteur de débit** sur cette route (aucun import de `@/lib/limiteur` ni `@/lib/limiteur-api-publique` ; comparaison : `src/proxy.ts` ne fait aucun throttling global).
10. La route sœur « même logique d'ouverture que `/api/erreurs` » — **sa propre citation**, `demandes-amelioration/route.ts:15-16` — applique elle `verifierDebit` (l.21-25, 46-47) **et** `lireCorpsJson` (l.49-55).
11. Aucun test : `src/app/api/erreurs/route.test.ts` **n'existe pas** (20 `route.test.ts` existent ailleurs dans `src/app/api/**`).
12. `erreursApplication` est **absent** de `src/lib/api-publique-scopes.ts` (recherche `erreurs` → 0) : l'API publique Bearer ne peut ni lire ni écrire ces lignes.

---

## 2. CONSTATS CLASSÉS

### P1 — aucun

Les cinq contrôles P1 listés par COORD1 passent :

| Contrôle P1                                                       | Verdict                        | Preuve                                                                                                                                                                 |
| ----------------------------------------------------------------- | ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `verifierDroit` en tête, bonne table/droit                        | **PASS**                       | `route.ts:14-15` (GET/`lecture`), `route.ts:42-43` (POST/`ecriture`) ; MATRICE `autorisation.ts:154-161` ; deny-by-default `autorisation.ts:278`                       |
| Validation zod → 400 `{ error }`                                  | **PASS** (réserve : voir P2-B) | `route.ts:45-48`                                                                                                                                                       |
| Fuite d'informations (stack, SQL, env, chemins) dans les réponses | **PASS** (réserve : P3-A)      | 204 vide (`route.ts:60`) ; GET ne renvoie que des colonnes de la table, `pile=NULL` en production (`erreurs.ts:181`) ; 401/403 sans détail (`autorisation.ts:294,298`) |
| Journalisation sans données personnelles/secrets                  | **PASS**                       | 0 `console.*` dans la route ; `erreurs.ts:199-202` (log serveur seul) ; `erreurs.ts:230-233` filtre `masquerSecrets`                                                   |
| Cohérence `supprimerParId` (204/404/409) si suppression           | **N/A**                        | aucun `DELETE` dans la route → voir P3-B (droit orphelin)                                                                                                              |

### P2 — 2 constats

**P2-A — Aucune limitation de débit sur `POST /api/erreurs` (intégrité du suivi d'erreurs).**

- Ligne exacte : `src/app/api/erreurs/route.ts:41-60` (aucun import de limiteur aux l.1-7), écriture ouverte aux 6 rôles `autorisation.ts:154-159`.
- Corps accepté jusqu'à ~12 Ko/req (`message` 2000 + `pile` 10000, `validation.ts:331-332`), aucune purge dans la route, aucun plafond.
- `GET` ne sert que **500 lignes** (`route.ts:9` `LIMITE_LISTE = 500`, `route.ts:32` `.limit(LIMITE_LISTE)`) triées par horodatage décroissant (`route.ts:31`) : **500 lignes injectées suffisent à faire disparaître les vraies erreurs de la fenêtre affichée** (`src/app/erreurs/page.tsx`, même requête, l.24-39).
- Contraste assumé par le code : la route sœur de même ouverture applique `verifierDebit` **avant toute authentification** (`demandes-amelioration/route.ts:44-47` : « débit plus strict qu'une lecture, le corps est borné avant parse »).
- Pas de P1 car l'attacker doit être **authentifié** et ne touche ni donnée métier ni secret : intégrité du monitoring + stockage, pas confidentialité.

**P2-B — Corps JSON malformé → 500 + ligne `type=serveur` auto-capturée, au lieu du 400 `{ error }` attendu.**

- Ligne exacte : `src/app/api/erreurs/route.ts:45` — `validerCorps(erreurClientSchema, await request.json())` : `request.json()` est évaluée **avant** toute protection ; un corps vide/non-JSON lève, la route n'a **aucun `try/catch`**, `validerCorps` n'est jamais atteint.
- Conséquence : réponse 500 générique en production (pas de fuite Next.js en prod), **mais** `onRequestError` (`instrumentation.ts:36-43`) capture l'exception → `enregistrerErreurServeur` → **une ligne `type=serveur` supplémentaire en base + un event Sentry**. Chaque POST malformé produit donc du bruit dans la file qu'il sert justement à surveiller : auto-amplification, cumulable avec P2-A.
- Écart à la convention annoncée (« Valider le corps … → 400 `{ error }` », AGENTS.md) et à la route sœur qui utilise `lireCorpsJson` → `{ error }` 400 (`demandes-amelioration/route.ts:49-55`).
- Nuance : **10+ autres routes du dépôt partagent ce pattern** (`validerCorps(schema, await request.json())` : `adherents`, `billets`, `artistes`, `contacts`, `dons`, `paiements`, `echanges`…) → déviation **de codebase**, pas propre à cette route. Classé P2 ici car cette route est précisément le canal de remontée d'erreurs.

### P3 — 6 constats

**P3-A — Aucun ré-assainissement à la lecture sur `GET /api/erreurs`.**

- Lignes exactes : `src/app/api/erreurs/route.ts:21-22` (`message`, `pile` renvoyés bruts), `route.ts:34` `NextResponse.json(liste)`.
- `assainirMessageErreur` n'est appliqué qu'à l'**écriture** (`erreurs.ts:187`) et la décision pile/production est prise à l'instant de l'insertion (`erreurs.ts:181`) — **pas à la lecture**. Une ligne écrite avant T-033/T-037, ou une base peuplée en `NODE_ENV != production` puis promue en production, restitue pile/SQL/chemins aux lecteurs.
- Atténuations : lecteur unique = rôle `editeur` (`autorisation.ts:160`, + garde `page.tsx:20-22`), lignes récentes déjà assainies à l'insertion.
- Correctif type : `assainirMessageErreur(message)` + `pile = environnementProduction() ? null : pile` côté lecture (décision centralisée dans `src/lib/erreurs.ts`, verrou libéré).

**P3-B — Droit `suppression` orphelin dans la MATRICE.**

- Ligne exacte : `src/lib/autorisation.ts:160` — `editeur: ["lecture", "ecriture", "suppression"]`, alors qu'**aucun handler `DELETE`** n'existe (`src/app/api/erreurs/` = `route.ts` seul). `rbac-middleware.ts:85-86` mapperait un `DELETE` → `suppression`, Next répondrait 405.
- La purge réelle est un script cron : `src/scripts/purger-donnees-temporaires.ts:172-180` (rétention `RETENTION_LOGS_HEURES`).
- Donc : la convention `supprimerParId` → 204/404/409 (`src/lib/api.ts:17-40`) **n'est pas applicable** (pas de suppression dans la route) ; en revanche un droit de la MATRICE est mort. Défaut sûr (deny-by-default), d'où P3.

**P3-C — Aucun test unitaire de route.**

- `src/app/api/erreurs/route.test.ts` absent (inventaire `src/app/api/**/route.test.ts` = 20 fichiers, aucun « erreurs »). Les invariants P1 (401/403 par rôle, 400 sur schéma invalide, 204, `utilisateurId` déduit de la session et non du corps) ne sont pas régressionnés. `src/lib/erreurs.test.ts` existe (périmètre T-033) mais ne couvre pas la route.

**P3-D — `POST` renvoie 204 sans corps.**

- Ligne exacte : `src/app/api/erreurs/route.ts:60` `return new NextResponse(null, { status: 204 });`.
- Convention création comparée : `demandes-amelioration/route.ts:119-122` → **201 `{ id, statut }`**. Probablement volontaire (client best-effort `catch(() => {})`, `suivi-erreurs-client.tsx:20`) : un corps ignoré ne sert à rien. À trancher par COORD1 (cosmétique).

**P3-E — Deux champs non assainis à l'écriture, exposés par le GET.**

- Lignes exactes : `erreurClientSchema` accepte `route` (texte libre ≤500) et `pile` (`validation.ts:332-333`) ; `enregistrerErreur` ne traite que `message` — `route: parametres.route?.slice(0, LONGUEUR_MAX_ROUTE)` **sans `masquerSecrets`** (`erreurs.ts:191`), `pile` stockée telle quelle hors prod (`erreurs.ts:188-190`).
- Risque réel faible : le client officiel n'envoie que `window.location.pathname` (pas de query string → pas de jeton, `suivi-erreurs-client.tsx:17`), et l'émetteur ne fait qu'injecter **ses propres** chaînes (auto-injection). Mais l'API est ouverte aux 6 rôles : n'importe quel authentifié peut écrire `route = "…?token=…"`, visible ensuite par `editeur` (auto-pollution de l'outil de triage).
- Par ailleurs `utilisateurEmail` (PII) est exposé par le GET (`route.ts:27`) — **justifié** (triage, lecteur `editeur` seul, identique dans `page.tsx:34`), à conserver tel quel.

**P3-F — `methode` jamais renseignée pour les erreurs client.**

- Lignes exactes : `route.ts:52-58` appelle `enregistrerErreur` sans `methode` (le schéma ne propose pas ce champ) → colonne `NULL` pour tout le type `client`, alors que la colonne existe (`schema-metier.ts:652`) et que la page l'affiche (`page.tsx:67`). Aucune écriture erronée : juste une colonne inutilisée sur ce canal.

---

## 3. PREUVES (citations)

**A — Contrôle d'autorisation en tête + MATRICE + deny-by-default**

```ts
// src/app/api/erreurs/route.ts:14-15
const refus = verifierDroit(request, "erreursApplication", "lecture");
if (refus) return refus;
// src/app/api/erreurs/route.ts:42-43
const refus = verifierDroit(request, "erreursApplication", "ecriture");
if (refus) return refus;
```

```ts
// src/lib/autorisation.ts:154-161
erreursApplication: {
  administrateur: ["ecriture"],
  gestionnaire: ["ecriture"],
  mc: ["ecriture"],
  artiste: ["ecriture"],
  pilotage: ["ecriture"],
  editeur: ["lecture", "ecriture", "suppression"],
},
// src/lib/autorisation.ts:278
return MATRICE[table]?.[role]?.includes(droit) ?? false;
```

**B — Validation → 400 + anti-usurpation de l'utilisateur**

```ts
// src/app/api/erreurs/route.ts:45-48, 50, 57
const validation = validerCorps(erreurClientSchema, await request.json());
if (!validation.succes) {
  return NextResponse.json({ error: validation.erreur }, { status: 400 });
}
const session = obtenirSession(request);
// …
utilisateurId: session?.userId ?? null,
```

```ts
// src/lib/validation.ts:330-334 — aucun champ utilisateurId
export const erreurClientSchema = z.object({
  message: z.string().trim().min(1).max(2000),
  pile: z.string().trim().max(10000).nullable().optional(),
  route: z.string().trim().max(500).nullable().optional(),
});
```

**C — Masquage à l'écriture (T-033/T-037), aucun à la lecture**

```ts
// src/lib/erreurs.ts:181, 187-190, 191
const pileAutorisee = !environnementProduction();
await db.insert(erreursApplication).values({
  type: parametres.type,
  message: assainirMessageErreur(parametres.message),
  pile: pileAutorisee ? (parametres.pile?.slice(0, LONGUEUR_MAX_PILE) ?? null) : null,
  route: parametres.route?.slice(0, LONGUEUR_MAX_ROUTE) ?? null,   // ← pas assaini
  ...
```

```ts
// src/app/api/erreurs/route.ts:21-22, 34 — lecture brute
message: erreursApplication.message,
pile: erreursApplication.pile,
...
return NextResponse.json(liste);
```

**D — P2-A : ouverture identique, mais limiteur absent ici / présent chez la route sœur**

```ts
// src/app/api/public/demandes-amelioration/route.ts:15-16 (commentaire du dépôt)
// Canal de demandes de mise à jour / amélioration (D5) : même logique
// d'ouverture que /api/erreurs, mais accessible aussi à toute clé API publique…
// src/…/demandes-amelioration/route.ts:44-47
const debit = verifierDebit(request, "public:demandes-amelioration:ecriture");
if (debit) return debit;
```

```ts
// src/app/api/erreurs/route.ts:1-7 — imports complets, 0 limiteur
import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { erreursApplication, utilisateurs } from "@/db/schema-metier";
import { obtenirSession, verifierDroit } from "@/lib/autorisation";
import { erreurClientSchema, validerCorps } from "@/lib/validation";
import { enregistrerErreur } from "@/lib/erreurs";
```

```ts
// src/app/api/erreurs/route.ts:9, 31-32 — fenêtre de 500 lignes
const LIMITE_LISTE = 500;
.orderBy(desc(erreursApplication.horodatage))
.limit(LIMITE_LISTE);
```

**E — P2-B : parse non protégé + capture serveur du même échec**

```ts
// src/app/api/erreurs/route.ts:45 — throw si JSON invalide/absent
const validation = validerCorps(erreurClientSchema, await request.json());
```

```ts
// src/instrumentation.ts:36, 39-41 — l'exception devient une ligne en base + Sentry
export const onRequestError: Instrumentation.onRequestError = async (
  erreur,
  requete,
  contexte,
) => {
  await Promise.allSettled([
    enregistrerErreurServeur(erreur, requete),
    Promise.resolve(captureRequestError(erreur, requete, contexte)),
  ]);
};
```

```ts
// src/app/api/public/demandes-amelioration/route.ts:49-55 — variante conforme
const lecture = await lireCorpsJson(request);
if (!lecture.ok) {
  return NextResponse.json(
    { error: lecture.message },
    { status: lecture.statut },
  );
}
```

**F — P3-B : droit de suppression sans route**

```ts
// src/lib/autorisation.ts:160
editeur: ["lecture", "ecriture", "suppression"],
// purge réelle : src/scripts/purger-donnees-temporaires.ts:178-180
.delete(erreursApplication)
.where(lt(erreursApplication.horodatage, seuil(RETENTION_LOGS_HEURES)))
.returning({ id: erreursApplication.id });
```

**G — Défenses redondantes (aucune faille)**

```ts
// src/proxy.ts:84-86, 96-99 — 401 sans session + RBAC avant la route
if (!session) { if (pathname.startsWith("/api/")) return NextResponse.json({ error: "Non authentifié" }, { status: 401 }); … }
if (pathname.startsWith("/api/")) { const refusRbac = verifierRbacCentralise(request, session.role); if (refusRbac) return refusRbac; }
// src/lib/rbac-middleware.ts:28
{ prefix: "/api/erreurs", table: "erreursApplication" },
```

---

## 4. AUCUN COMMIT

- Aucune écriture hors `docs/coord-audit-erreurs-route.md`.
- Aucune commande `npm` / `npx` (lint, test, build, tsc) exécutée — lecture seule, conformément à l'interdit.
- Aucun `git add` / `git commit` / `git push`. Aucune modification du bus (tasks/registry/log/locks), aucun verrou posé ni libéré.
- `src/**` intact (contrôle `git status` en début de session : rien de nouveau lié à ce périmètre).

---

## 5. RISQUES

| #         | Risque                                                                                                                                                                                                          | Gravité résiduelle                                     | Exploitabilité                                            |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ | --------------------------------------------------------- |
| R1 (P2-A) | Un utilisateur authentifié **quelconque** (6 rôles) noie la file : les 500 lignes servies par `GET` et par `/erreurs` ne contiennent plus les vraies erreurs ; gonflement de `erreurs_application` (≈12 Ko/req) | Intégrité du suivi d'erreurs + stockage                | Triviale (requêtes répétées, pas de limite)               |
| R2 (P2-B) | Corps malformé → 500 + ligne `type=serveur` + event Sentry : bruit et faux positifs dans l'outil de monitoring, cumulable avec R1                                                                               | Disponibilité/qualité du monitoring                    | Triviale (un POST vide)                                   |
| R3 (P3-A) | Lignes legacy ou base dev→prod : pile/SQL/chemins lisibles via `GET /api/erreurs`                                                                                                                               | Faible — lecteur = `editeur` (équipe MIDAS) uniquement | Nécessite un compte `editeur` + un historique non assaini |
| R4 (P3-E) | Auto-pollution du triage (`route` texte libre non masqué) ; PII `utilisateurEmail` exposée à `editeur` (attendu)                                                                                                | Faible                                                 | Authentifié, sans gain réel                               |
| R5 (P3-B) | Droit `suppression` mort dans la MATRICE : confusion futur(e) auditeur/développeur, ou ajouter un `DELETE` sans passer par `supprimerParId`                                                                     | Aucune faille actuelle (deny-by-default)               | —                                                         |
| R6 (P3-C) | Aucun test de route : une régression future de la MATRICE ou du 400 passerait silencieusement                                                                                                                   | Couverture                                             | —                                                         |

**Ce que je n'ai PAS trouvé (utile pour la synthèse)** : aucun `error.stack` ni détail SQL dans une réponse de route, aucune variable d'environnement ni chemin interne retourné, aucun `console.log` de PII/secret dans la route, aucune voie d'API publique (`erreursApplication` absent des scopes), aucun moyen d'usurper `utilisateurId` (champ absent du schéma), 3 barrières d'autorisation cohérentes entre elles.

---

## 6. PROCHAINE ACTION — GO correctif nécessaire ?

**Oui, GO correctif ciblé P2 — aucun P1, rien ne justifie un arrêt de vague ni une urgence de sécurité.**

1. **GO P2-B** (le plus simple, ~15 min) : remplacer `await request.json()` par une lecture protégée (`lireCorpsJson` de `src/lib/limiteur-api-publique.ts:283`, déjà utilisé par la route sœur en contexte session, ou équivalent `try/catch` → 400 `{ error: "Corps JSON invalide" }`).
2. **GO P2-A** (~30 min) : ajouter un limiteur de débit sur `POST /api/erreurs` — `estLimite`/`enregistrerEchec` (`src/lib/limiteur.ts:23,28`, modèle login/documents) **ou** `verifierDebit` (`src/lib/limiteur-api-publique.ts:167`, modèle de la route sœur). Décision d'API à prendre par COORD1.
3. **À planifier P3** (non bloquant) : P3-A (ré-assainissement à la lecture, **touche `src/lib/erreurs.ts` → verrou obligatoire**), P3-C (test de route), P3-B (nettoyage MATRICE ou ouverture d'un `DELETE` via `supprimerParId`), P3-D (204 vs 201), P3-E/F (cosmétique).
4. **Aucun commit de mon fait** ; toute correction part sous lock de tâche, validation `lint → test → tsc/build` (R6) puis commit séquentiel COORD1.

---

## 7. QUESTIONS POUR COORD1

1. **Q1 — Verrou pour P2-A/P2-B ?** Souhaites-tu que j'ouvre un lock de correction sur `src/app/api/erreurs/route.ts` (et lequel des deux limiters pour P2-A : `limiteur.ts` modèle session vs `limiteur-api-publique.ts` modèle route sœur ?), ou laisses-tu la correction à une autre vague ?
2. **Q2 — Conflit de périmètre ?** `src/components/suivi-erreurs-client.tsx` est **`locké` par `coord-20261230-160431-c411`** (audit P1 lecture seule). Je l'ai lu uniquement comme import aval de la route ; **aucun constat n'est ciblé dessus**. Confirme que cela suffit et que je n'ai pas à le traiter.
3. **Q3 — P3-A : `src/lib/erreurs.ts` est couvrable** (verrous `t033`/`t037` libérés) mais relève normalement d'une autre tâche. Faut-il l'intégrer au GO correctif (ré-assainissement à la lecture) ou le laisser à la synthèse P1 ?
4. **Q4 — Convention 204 vs 201** sur `POST /api/erreurs` (P3-D) : faut-il harmoniser avec `demandes-amelioration` (201 `{ id }`) ou verrouiller le 204 comme choix délibéré ?
5. **Q5 — Portée P2-B** : le même pattern `validerCorps(schema, await request.json())` est présent dans **10+ routes** du dépôt. Veux-tu un constat transversal dans la synthèse (audit 2/2 ?), ou reste-t-on centré sur ce périmètre ?
