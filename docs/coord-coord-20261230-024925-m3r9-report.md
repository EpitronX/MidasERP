# Rapport coord-20261230-024925-m3r9

## Contexte

- **Enregistrement effectué** : lock `docs/lock-audit-m3r9-registre-cache-ts.md` créé en amont (owner=coord-20261230-024925-m3r9, début=2026-12-30T02:54:33+01:00, périmètre=`src/lib/registre-cache.ts`, statut initialement `EN_COURS`, puis `LIBÉRÉ (audit terminé)` à la clôture).
- **Bootstrap doc absent** : aucun document de bootstrap/repli n'a été trouvé ni fourni avec la mission ; l'audit part donc des seules instructions du thread.
- **ACK COORD1 absent** : aucun accusé de réception de COORD1 n'a été reçu pour cette mission → mission non validée explicitement (cf. « Questions pour COORD1 »).
- **File `docs/coord-tasks.md` sans tâche `A_FAIRE`** : lecture de la file (lignes 13-36) — toutes les tâches sont `FAIT`, `BLOQUE` ou `BLOQUÉ` ; aucune tâche ouverte ne couvre `src/lib/registre-cache.ts`. Conformément à la règle « Audits lecture seule autorisés » (`docs/coord-tasks.md:9`) et au précédent établi par T-021 (repli, `docs/coord-tasks.md:35`), cet audit est mené **en repli P1 lecture seule**, hors file, sans GO COORD1 et sans aucune modification de code.
- **Méthode** : lecture seule stricte — lecture intégrale de `src/lib/registre-cache.ts` (55 lignes), de ses deux consommateurs directs (`src/lib/vitrine-portfolio.ts`, `src/lib/ged-activation.ts`), de `src/lib/modules-client.ts` (référence de comparaison D13), du test indirect `src/lib/vitrine-portfolio.test.ts` et de la file `docs/coord-tasks.md`. Recherches `grep` ciblées sur les symboles du module. **Aucune zone interdite ouverte** (contacts/RGPD, prospection, support, vitrine-informations, webhooks : aucun fichier de ces domaines lu ; seuls des chemins de ces zones sont apparus en sortie de grep, sans lecture). Aucun fichier source modifié, aucun commit, aucune commande npm.

## Audit P1 — src/lib/registre-cache.ts

Fichier cible : `src/lib/registre-cache.ts` (55 lignes) — fabrique `creerVerificateurRegistre(extraire, repliEnvVar)` : cache mémoire 5 min (`DUREE_CACHE_MS`, l.13), interrogation `GET {REGISTRE_URL}/api/licence/verifier?clientId=...` (l.28-31), repli D13 sur dernière valeur connue puis variable d'environnement (l.53).

### P1 (critique)

**P1-1 — Fail-open non borné : un droit payant révoqué reste actif indéfiniment, et tout refus/erreur est avalé.**
- Preuves : `src/lib/registre-cache.ts:32` (`if (!reponse.ok) return undefined;` — tout non-2xx, **y compris un 403/404 de refus explicite du registre**, est traité comme « indisponible »), `:34` (`extraire` qui renvoie `undefined` — ex. `src/lib/ged-activation.ts:15` si le champ `palier` est absent d'un `200` — est également traité comme « indisponible »), `:46-51` (seul un résultat non-`undefined` met à jour le cache ; un échec ne met **ni** `dernierResultat` **ni** `dernierAppel` à jour), `:53` (`return dernierResultat ?? process.env[repliEnvVar] === "true";` — aucune borne d'âge sur `dernierResultat`).
- Mécanisme : après un `true` obtenu du registre, chaque échec suivant (timeout l.30, réseau l.35-37, HTTP non-OK l.32, corps sans le champ attendu l.34) renvoie l'ancien `true` **sans limite de fraîcheur ni journalisation**. La révocation d'une option payante (`portfolio_vitrine`, palier GED) ne peut donc jamais se propager tant que le registre est injoignable, répond en erreur, ou omet le champ — y compris si le registre répond explicitement 403. Aucun TTL de grâce, aucun plafond de staleness, aucun signalement.
- Portée : les 12 appelants (`portfolioActif` : `src/lib/vitrine-portfolio.ts:8` ; `gedActive` : `src/lib/ged-activation.ts:13` — routes `/api/documents/*`, pages `documents`, `mes-documents`, `vitrine`, `parametres-vitrine`, etc., identifiés par grep sans ouverture).
- Recommandation (sous GO COORD1) : distinguer « refus » (dernière réponse non-2xx → déni) de « panne » (aucune réponse → repli), borner la staleness (TTL de grâce ex. 24 h puis repli `false`), et journaliser l'échec de façon échantillonnée.

### P2 (important)

**P2-1 — Réponse du registre non validée et transport non authentifié : un registre falsifié active des options payantes.**
- Preuves : `src/lib/registre-cache.ts:28-34` — `extraire(await reponse.json())` sans aucun garde de type ni schéma zod ; `src/lib/vitrine-portfolio.ts:9` `(corps as { options?: string[] }).options?.includes(...)` : si `options` est une **chaîne**, `String.prototype.includes` fait une correspondance par sous-chaîne (ex. `"non_portfolio_vitrine_actif".includes("portfolio_vitrine")` → `true`). Transport : pas d'en-tête d'authentification ni de signature (contrairement à `src/lib/modules-client.ts:66-74` qui exige `X-REGISTRE-SECRET`), et `REGISTRE_URL` accepte le protocole `http` (`src/lib/env.ts:21` regex `^https?://`) → un attaquant sur le chemin (MITM) ou un registre compromis peut servir `{"options":["portfolio_vitrine"]}` / `{"palier":"pro"}` et débloquer des fonctionnalités payantes.
- Recommandation : validation zod du corps, normalisation du type `options` (tableau de chaînes uniquement), et exiger `https` + réutiliser le mécanisme de secret déjà présent pour les appels module.

**P2-2 — Concurrence et invalidation : pas de single-flight ni de backoff → stampede et latence amplifiée en cas de panne.**
- Preuves : `src/lib/registre-cache.ts:40-46` — aucun verrou d'appel en vol : à expiration du TTL, `N` requêtes concurrentes (pages/routes appelantes) déclenchent `N` fetchs simultanés vers le registre ; `:47-51` — en cas d'échec, `dernierAppel` n'est **pas** mis à jour, donc le prochain appel retente immédiatement, sans backoff ni cache négatif : pendant une panne, **chaque** appelant paie le timeout `AbortSignal.timeout(3000)` (`:30`), soit jusqu'à 3 s par page/route touchée. Race secondaire : deux appels en vol peuvent écrire `dernierResultat` dans un ordre arbitraire (le plus lent écrase le plus frais).
- Recommandation : promesse unique partagée (single-flight), petit cache négatif/backoff sur échec, timestamp d'appel mis à jour aussi en cas d'échec pour espacer les nouvelles tentatives.

### P3 (mineur)

**P3-1 — Repli d'environnement lu hors schéma, comparaison stricte, paramètre non typé.**
- `src/lib/registre-cache.ts:17` (`repliEnvVar: string` — une faute de frappe côté appelant compile sans erreur) et `:53` (`process.env[repliEnvVar] === "true"` — `"TRUE"`, `"1"`, `"true "` → `false` silencieusement) ; `src/lib/ged-activation.ts:16` `MODULE_GED_ACTIF` est absent de `schemaEnv` (`src/lib/env.ts:40` ne déclare que `VITRINE_PORTFOLIO_ACTIVE`), d'`.env.example` et de `docker-compose.prod.yml:31` (greps confirmés).

**P3-2 — Cache non re-clé sur `CLIENT_ID`.**
- `src/lib/registre-cache.ts:19-20,42` : l'état (`dernierResultat`, `dernierAppel`) appartient à la fermeture, pas à l'identité. Un changement de `CLIENT_ID` à chaud (rotation sans redémarrage) sert la valeur de l'ancien client jusqu'au TTL — ou indéfiniment si le registre est injoignable (cf. P1-1).

**P3-3 — Pas de `cache: "no-store"` explicite sur le fetch.**
- `src/lib/registre-cache.ts:28-31` : le fetch ne précise pas de politique de cache ; le module dépend du comportement par défaut de Next.js (pages `vitrine` potentiellement rendues statiquement), ce qui peut superposer une couche de cache non contrôlée à celle, déjà présente, du module.

**P3-4 — URL construite sans normalisation.**
- `src/lib/registre-cache.ts:29` : si `REGISTRE_URL` se termine par `/`, la cible devient `{base}//api/licence/verifier` (double slash) ; aucun contrôle de forme côté module (la validation `env.ts` porte sur le schéma, pas sur le suffixe).

**P3-5 — Échecs totalement silencieux, zéro observabilité.**
- `src/lib/registre-cache.ts:35-37` : le `catch` vide avale timeout, erreur réseau, JSON invalide et exceptions d'`extraire` sans aucune trace (D13 exige le repli silencieux, mais l'absence totale de log rend une panne du registre indétectable côté conteneur client).

**P3-6 — Aucun test unitaire dédié.**
- Aucun `src/lib/registre-cache.test.ts` (glob sans résultat) ; couverture uniquement indirecte via `src/lib/vitrine-portfolio.test.ts` (qui fait `vi.resetModules()` à chaque test, l.4) : non couverts — concurrence/stampede, staleness au-delà du TTL, changement de `CLIENT_ID` à chaud, repli `MODULE_GED_ACTIF`, type confusion JSON.

### INFO

- **INFO-1 — D13 respecté sur les variables optionnelles** : `REGISTRE_URL` ou `CLIENT_ID` absents → `return undefined` (`src/lib/registre-cache.ts:25`) puis repli env, **jamais d'exception** ; l'intégralité de l'appel réseau est dans un `try/catch` (`:27-37`) couvrant `fetch`, `json()` et `extraire` → aucune erreur non interceptée ne peut s'échapper de `verifier()`.
- **INFO-2 — Défauts cohérents et fail-closed côté env** : variable de repli absente ou vide → `false` (`:53`) ; la sentinelle `undefined` (`:19`, `:42`, `:47`) distingue correctement « pas encore de valeur » de `false` caché — un `false` du registre est bien mis en cache et servi.
- **INFO-3 — Entrée encodée et timeout borné** : `encodeURIComponent(clientId)` (`:29`) neutralise l'injection de paramètre de requête ; `AbortSignal.timeout(3000)` (`:30`) borne la durée d'appel.
- **INFO-4 — Pas de fuite inter-clients dans le déploiement cible** : l'état du cache est local au process, et l'architecture (un conteneur + Postgres dédié par client, AGENTS.md) empêche tout croisement de `dernierResultat` entre clients ; le risque P3-2 ne se matérialise que sur un redéploiement d'identité dans un même process.

## Synthèse

| Sévérité | Nombre | Références |
|---|---|---|
| **P1** | **1** | P1-1 (fail-open non borné, refus 403/404 et champ absent avalés, staleness illimitée) |
| **P2** | **2** | P2-1 (réponse non validée + transport non authentifié/http), P2-2 (stampede sans single-flight ni backoff) |
| **P3** | **6** | P3-1 (repli env hors schéma / comparaison stricte), P3-2 (cache non re-clé sur CLIENT_ID), P3-3 (pas de `no-store`), P3-4 (URL non normalisée), P3-5 (zéro journalisation), P3-6 (tests dédiés absents) |
| **INFO** | **4** | INFO-1 (D13 conforme, aucune exception), INFO-2 (défauts fail-closed cohérents), INFO-3 (encodage + timeout), INFO-4 (pas de fuite inter-clients) |
| **Total** | **13** | |

Convergence notable : les constats P1-1/P2-1/P2-2/P3-1 recoupent indépendamment les audits préexistants `docs/coord-coord-20261229-235032-RIAT-report.md` et `docs/coord-coord-20261229-235429-jRke-2-report.md` sur le même fichier (repli fail-open, fetch non authentifié, `MODULE_GED_ACTIF`) — audit refait à blanc ici à partir du code, sans reprise de leurs conclusions.

## Questions pour COORD1

**Q1 — Mission non validée : aucun ACK COORD1 reçu, file sans tâche `A_FAIRE`.**
- *Contexte factuel* : la mission m'a été assignée sans accusé de réception de COORD1 ; `docs/coord-tasks.md` (lignes 13-36) ne contient aucune tâche `A_FAIRE` couvrant `src/lib/registre-cache.ts` (les audits voisins T-020/T-021 sont `FAIT` au nom de coord-20261230-014900-w4n7). Un lock a été posé et l'audit P1 lecture seule a été mené en repli, sur le fondement de la règle `docs/coord-tasks.md:9` (« Audits lecture seule autorisés ») et du précédent T-021.
- *Options* : (a) valider rétroactivement l'audit et conserver le rapport comme source ; (b) annuler/ignorer le rapport au profit d'un audit planifié par la file ; (c) ouvrir une tâche formelle `A_FAIRE` dédiée pour un éventuel audit redondant.
- *Recommandation* : option (a) — le rapport est lecture seule, sans impact code, et converge avec les audits RIAT/jRke-2 ; éventuellement le référencer comme tâche `FAIT` rétroactive.
- *Impact* : aucune modification de code ni de config ; seule la traçabilité dans la file et les locks en dépendent.

**Q2 — Confirmation du repli sur l'audit P1 lecture seule (périmètre et limites).**
- *Contexte factuel* : périmètre tenu à `src/lib/registre-cache.ts` + lectures contextuelles (`vitrine-portfolio.ts`, `ged-activation.ts`, `modules-client.ts`, test indirect, file de tâches) ; zones interdites non ouvertes ; aucun GO pour un lot de correctifs.
- *Options* : (a) confirmer le repli et clore ; (b) demander un ré-audit élargi (ex. inclure `env.ts` pour `MODULE_GED_ACTIF`) ; (c) émettre GO pour un lot de correctifs P1-1/P2-1/P2-2 + tests dédiés (repris de la demande ouverte dans `docs/coord-coord-20261229-235429-jRke-2-report.md`, section « Questions pour COORD1 »).
- *Recommandation* : (a) maintenant ; (c) en lot distinct ultérieur, **après** GO explicite — toute correction reste interdite tant que ce GO n'est pas émis.
- *Impact* : sans GO, le fail-open P1-1 demeure en production (révocation payante non propageable pendant une panne du registre) ; chaque délai accru prolonge ce risque.

**Q3 — Traitement des audits redondants du même fichier.**
- *Contexte factuel* : au moins trois rapports existent sur `registre-cache.ts` (RIAT, jRke-2, 2983) auxquels s'ajoute celui-ci.
- *Options* : (a) fusionner en une source consolidée ; (b) clore sans fusion en les citant en convergence ; (c) désigner un audit de référence.
- *Recommandation* : (b) — le présent rapport cite la convergence, sans réécriture des rapports existants.
- *Impact* : évite les doublons de tâches dans la file.

## Audit P1 — src/lib/modules-client.ts

**Périmètre** : lecture seule de `src/lib/modules-client.ts` (89 lignes), de ses deux appelants (`src/app/modules-actifs/page.tsx`, `src/app/api/modules-actifs/[slug]/executer/route.ts`, `src/app/modules-actifs/module-actif.tsx`), du test `src/lib/modules-client.test.ts` et des référentiels `src/lib/env.ts` (lignes 21, 27, 35-36). Zones interdites (contacts/RGPD, prospection/, support/, vitrine-informations/, webhooks/) non ouvertes. Aucune modification de fichier source, aucun commit, aucune commande npm. Repli mené faute de tâche `A_FAIRE` dans `docs/coord-tasks.md` et d'ACK COORD1.

### P1 (critique)

**P1-1 — Secret S2S `X-REGISTRE-SECRET` transporté sur un canal non contrôlé (`http://` accepté, redirections non bornées, secret hors schéma d'env)**
- *Constat* : `executerModuleDistant` lit `REGISTRE_URL` en clair depuis `process.env` (`src/lib/modules-client.ts:58`), sans passer par `lireEnv()`/`schemaEnv`, et embarque le secret partagé dans l'en-tête `X-REGISTRE-SECRET` (`:73`) avec `CLIENT_ID` en clair dans l'en-tête (`:72`) et dans le corps JSON (`:75`).
- *Preuves* : `src/lib/env.ts:21` `urlHttp = …regex(/^https?:\/\//)` autorise `http://` ; `env.ts:35` `REGISTRE_URL: urlHttp` ; `env.ts:27` `z.looseObject` et **`REGISTRE_SECRET` absent du schéma** (donc jamais validé : ni format, ni longueur) ; `.env.example:87` `REGISTRE_SECRET=votre_secret_partagé_conteneur_registre` (placeholder truthy, publiquement connu) ; grep `REGISTRE_SECRET` sur `*.yml|*.yaml|*.sh|*.example` : **0 occurrence hors `.env.example`** (absent de `docker-compose.yml`, `docker-compose.prod.yml`, `scripts/provisionner-client.sh`) ; aucun `redirect` ni `cache` sur les deux `fetch` (`modules-client.ts:37-40` et `:66-78`) → 3xx suivi par défaut (jusqu'à 20 sauts) vers un hôte non allowlisté.
- *Impact* : sur un lien en clair, le secret S2S — celui-là même que la route registre `src/app/api/store/modules/[slug]/executer/route.ts:26,33` exige en clair (`!==`, non `timingSafeEqual`) — est interceptable, ce qui donne la capacité de forger des appels `executer`/`activer` sur le registre central ; le `clientId` transite également en clair. Une redirection 3xx peut détourner le même en-tête vers un hôte tiers.
- *Recoupements* : jRke P1-3 ; `docs/coord-coord-20261230-005219-77u4-report.md:173` ; `docs/coord--report.md:413` (« En profiter pour corriger le même défaut d'en-tête sur `src/lib/modules-client.ts` (P1 RIAT) »).
- *Correctif* : exiger `https://` hors `development`/`test`, valider `REGISTRE_URL` + ajouter `REGISTRE_SECRET: texte` à `schemaEnv`, `redirect: "error"`, `cache: "no-store"`, `.env.example:87` sans valeur truthy — **chantier atomique** (voir Q4), jamais un patch isolé de ce fichier.

### P2 (important)

**P2-1 — Réponse `modules` non validée : la page promis « jamais cassée » peut planter**
- *Constat* : `listerModulesSouscritsDistant` fait `const modules = await reponse.json(); return { disponible: true, modules }` (`modules-client.ts:46-47`) sans `Array.isArray`, sans zod, sans contrôle des types des éléments.
- *Preuves* : le consommateur fait `resultat.modules.map(...)` (`src/app/modules-actifs/page.tsx:34`) puis lit `module_.slug`, `module_.nom`, `module_.description`, `module_.categorie` (`module-actif.tsx:45,67-69`) ; un registre (ou un MITM, cf. P1-1) renvoyant `{}`, `null` ou un objet provoque `resultat.modules.map is not a function` → 500 côté Server Component, alors que le contrat écrit par le fichier est explicitement « jamais une erreur qui casserait la page » (`modules-client.ts:26-28`).
- *Impact* : violation du critère D13/robustesse ; déni de service de la page `Modules actifs` par une réponse non conforme.

**P2-2 — Texte d'erreur distant relaqué tel quel jusqu'à l'utilisateur**
- *Constat* : `raison: corps?.error ?? "erreur_inconnue"` (`modules-client.ts:82`) renvoie une chaîne libre venue du registre ; la route la sert en `503 { error }` (`route.ts:38-40`) et le client l'affiche presque telle quelle : `` `Ce module n'a pas pu être lancé : ${brut}` `` (`module-actif.tsx:17-19`).
- *Impact* : divulgation de messages d'erreur internes du registre (configuration, DB, sandbox) à tout utilisateur connecté ; `raison: string` n'est pas une énumération fermée → le type `ResultatExecutionModuleClient` ne protège pas le consommateur ; aucun journal côté serveur pour le diagnostic (contrairement aux reco des audits voisins).

**P2-3 — Tous les statuts HTTP sont aplanis en `erreur_inconnue` : une rupture S2S est indétectable**
- *Constat* : `if (!reponse.ok) return { disponible: false, raison: "erreur_inconnue" }` (`modules-client.ts:42-44`), quel que soit le code (401, 403, 404, 500).
- *Impact* : un 401/403 du registre — précisément le symptôme attendu si le garde `x-registre-secret` est activé sans que le secret soit injecté dans les conteneurs (chaîne non câblée, P1-1) — devient un message générique « Réessayez dans quelques instants » (`page.tsx:24`) : impossible de distinguer une panne d'une rupture d'authentification S2S. Recoupe le diagnostic `m7q9-report.md:95` (503 générique masquant un 401 S2S).

**P2-4 — Corps de réponse non borné en taille (timeout qui ne borne que le temps)**
- *Constat* : `reponse.json()` sans contrôle de `Content-Length` ni stream compté, aux deux endroits (`modules-client.ts:46` et `:80`), sous `AbortSignal.timeout(5000)` (`:39`, `:76`).
- *Impact* : un registre (ou un MITM, P1-1) peut envoyer un JSON géant reçu en moins de 5 s → pic d'allocations/OOM sur le conteneur client. Recoupe `docs/coord--report.md:162` (P2-2 RIAT).

**P2-5 — Aucune preuve d'appelant sur la liste des modules : modèle de confiance S2S incohérent dans le même fichier**
- *Constat* : `listerModulesSouscritsDistant` n'envoie que `?clientId=` en clair (`modules-client.ts:37-39`), **sans aucun en-tête secret**, alors que `executerModuleDistant`,8 lignes plus bas, en envoie un (`:72-73`).
- *Impact* : l'isolation inter-clients est déléguée entièrement à la route registre `mes-abonnements` (hors périmètre) : tout appelant connaissant `REGISTRE_URL` peut théoriquement lister les abonnements d'un autre `clientId` si cette route ne lie pas l'appelant ; asymétrie de sécurité entre deux fonctions du même module. Recoupe `r3x9-report.md:62`.

**P2-6 — `executerModuleDistant` est inopérante en déploiement réel (fail-closed silencieux)**
- *Constat* : la garde `if (!urlRegistre || !clientId || !registreSecret) return { disponible: false, raison: "non_configure" }` (`modules-client.ts:61-63`) exige `REGISTRE_SECRET`, qui n'est injecté **nulle part** (grep compose/provisionning : 0 occurrence, cf. P1-1) alors que `docker-compose.prod.yml:32-33` injecte bien `REGISTRE_URL` et `CLIENT_ID`.
- *Impact* : sur tout conteneur client prod, « Lancer ce module » renvoie systématiquement « Le store de modules n'est pas disponible pour votre structure. » (`page.tsx:22-23`) : fonctionnalité morte mais dégradation propre (D13 respectée, aucun throw). Le correctif n'est pas « retirer le secret » mais câbler la variable (Q4).

### P3 (mineur)

**P3-1 — `REGISTRE_URL` non normalisée (slash final)** : concaténation brute `` `${urlRegistre}/api/store/modules/mes-abonnements…` `` (`modules-client.ts:38`) et `` `${urlRegistre}/api/store/modules/${…}/executer` `` (`:67`) ; si l'env finit par `/` (acceptée par `urlHttp`), l'URL devient `…//api/…` → 404 proxy → repli silencieux `erreur_inconnue`/`registre_injoignable`. Recoupe jRke P3-3.

**P3-2 — Options de `fetch` non contractuelles** : ni `cache: "no-store"`, ni `redirect: "error"`, ni `headers` d'origine/explicitation sur les deux appels (`modules-client.ts:37-40`, `:66-78`). Effet aujourd'hui nul (Next 16 sert `no-store` par défaut) mais non écrit, et le défaut `redirect: "follow"` fait partie de P1-1.

**P3-3 — `slug` jamais validé ni encodé côté client** : le paramètre de route est lu brut (`route.ts:25`) sans zod ni longueur ; `encodeURIComponent` protège l'URL sortante (`modules-client.ts:67`), mais l'appel navigateur concatène le slug reçu du registre **sans encodage** : `` fetch(`/api/modules-actifs/${module_.slug}/executer`) `` (`module-actif.tsx:45`) → un slug contenant `../`, `?` ou `#` (possible si P2-1, slug non validé) détourne la requête vers un autre chemin du même hôte.

**P3-4 — Corps 200 malformé : succès vide ou code de raison mensonger** : `const corps = await reponse.json().catch(() => null)` puis `corps.sortie` (`modules-client.ts:80-85`) — si le 200 n'est pas du JSON valide, `corps` est `null`, le `TypeError` est avalé par le `catch` (`:86-88`) et l'on renvoie `registre_injoignable` alors que le registre a répondu ; si le JSON est valide mais sans `sortie`, on renvoie `{ disponible: true, sortie: undefined }` → la route répond `{}` (`route.ts:42`) et le client affiche un résultat vide sans erreur (`module-actif.tsx:57`).

**P3-5 — Aucun test pour `executerModuleDistant`** : `src/lib/modules-client.test.ts` ne couvre que `listerModulesSouscritsDistant` (4 cas : non configuré, succès, HTTP en erreur, exception réseau) ; toute la branche `:53-89` (secret, POST, `corps.error`, `corps.sortie`) est sans couverture dédiée. Recoupe la méthode des audits voisins (tests dédiés = P3).

### INFO

- **INFO-1 — D13 conforme sur variables optionnelles absentes** : `REGISTRE_URL`/`CLIENT_ID` absents → `return { disponible: false, raison: "non_configure" }` sans throw (`modules-client.ts:32-34`), idem avec `REGISTRE_SECRET` (`:61-63`) ; lecture **paresseuse à chaque appel** (aucun import de `env.ts`, aucun `lireEnv()` au démarrage) → le module se charge sans `.env` et les tests stubent l'env (`modules-client.test.ts:14-20`, `23-24`).
- **INFO-2 — Encodage correct des éléments d'URL sortants** : `encodeURIComponent(clientId)` (`:38`) et `encodeURIComponent(moduleSlug)` (`:67`) → pas d'injection de query ni de traversal de chemin dans les requêtes émises (le `/` est encodé).
- **INFO-3 — Bornage temporel présent** : `AbortSignal.timeout(5000)` sur les deux appels (`:39`, `:76`) ; échec réseau/timeout avalé en `registre_injoignable` (`:48-50`, `:86-88`), jamais d'exception propagée à l'appelant.
- **INFO-4 — Aucune fuite d'identifiants ni XSS** : ni `REGISTRE_URL`, ni `CLIENT_ID`, ni `REGISTRE_SECRET` ne sont journalisés ou retournés ; échappement React intégral côté client (`module-actif.tsx:67-69,102` : `{module_.nom}`, `<pre>{sortie}</pre>`, aucun `dangerouslySetInnerHTML`) → une sortie de sandbox malveillante reste texte.
- **INFO-5 — Lecture brute de `process.env` (pas de `schemaEnv`)** : choix assumé de paresseur/testabilité, mais conséquence indirecte : `verifierEnvAuDemarrage()` ne voit jamais `REGISTRE_URL`/`CLIENT_ID`/`REGISTRE_SECRET` pour ce canal (d'où l'absence de tout diagnostic de configuration au démarrage) — déjà couvert par P1-1.

## Synthèse modules-client

| Sévérité | Nombre | Références |
|---|---|---|
| **P1** | **1** | P1-1 (secret S2S sur transport `http://`/redirection non bornée, secret hors `schemaEnv`, non câblé en compose) |
| **P2** | **6** | P2-1 (réponse `modules` non validée → crash de page), P2-2 (relais de `corps?.error` à l'utilisateur), P2-3 (statuts HTTP aplanis en `erreur_inconnue`), P2-4 (corps non borné), P2-5 (aucune preuve d'appelant sur `mes-abonnements`), P2-6 (`executer` inopérante en prod, fail-closed silencieux) |
| **P3** | **5** | P3-1 (URL non normalisée), P3-2 (`no-store`/`redirect` non écrits), P3-3 (slug ni validé ni encodé côté client), P3-4 (200 malformé → `{}` ou raison mensongère), P3-5 (zéro test `executerModuleDistant`) |
| **INFO** | **5** | INFO-1 (D13 conforme, lecture paresseuse), INFO-2 (encodage correct), INFO-3 (timeout 5 s), INFO-4 (aucune fuite/XSS), INFO-5 (`process.env` brut, hors `schemaEnv`) |
| **Total** | **17** | |

Convergence : P1-1 / P2-3 / P2-5 recoupent indépendamment `docs/coord-coord-20261229-235429-jRke-report.md` (P1-3), `docs/coord-coord-20261230-005219-77u4-report.md:173` et `docs/coord-coord-20261230-014651-r3x9-report.md:62` ; P2-1/P3-3 sont **nouveaux** (contrat de non-crash de la page et slug navigateur non encodé, non signalés dans les audits cités).

## Questions pour COORD1

**Q4 — Intégration de `modules-client.ts` au chantier atomique `REGISTRE_SECRET` (nouveau point issu du présent audit).**
- *Contexte factuel* : `src/lib/modules-client.ts:73` est, avec la route registre `executer`, l'un des rares sites qui **utilisent réellement** `REGISTRE_SECRET`, mais la variable n'existe que dans `.env.example:87` (grep `*.yml|*.sh` : 0 occurrence) et est absente de `schemaEnv` (`env.ts:27-42`). Double conséquence simultanée : (i) en production, `executerModuleDistant` tombe toujours sur `non_configure` (`:61-63`) → fonction « Lancer ce module » morte (P2-6) ; (ii) dès que la variable sera injectée sans `https://`/`redirect` imposés, le secret partagera un transport en clair (P1-1). Le chantier atomique « `licence/verifier` + câblage `REGISTRE_SECRET` » est déjà demandé par jRke P1-3 et `coord--report.md:413`, sans que `modules-client.ts` y soit explicitement rattaché dans la file.
- *Options* : (a) rattacher `modules-client.ts` (header + `schemaEnv` + compose + `provisionner-client.sh` + `.env.example` + `https://`/`redirect:"error"`) au **même** GO atomique, en un seul lot ; (b) ouvrir une tâche `A_FAIRE` distincte postérieure au chantier licence ; (c) statu quo (laisser la feature en `non_configure`).
- *Recommandation* : (a) — même variable, même route registre, même risque de régression silencieuse ; un patch partiel reproduit exactement l'écriture de jRke P1-3 (« un correctif route seul casse silencieusement »).
- *Impact* : sans GO, soit fonctionnalité morte en prod (P2-6, fail-closed), soit exposition du secret sur lien en clair (P1-1) le jour de l'injection ; aucun impact avant GO, le fichier restant en lecture seule.

**Q5 — Technicien Ollama local injoignable (ECONNREFUSED) : à diagnostiquer.**
- *Contexte factuel* : le sous-agent technique « Ollama local » (`qwen2.5-coder:14b-instruct-q3_K_M`), prévu pour les tâches techniques locales gratuites, a échoué avec `ECONNREFUSED` lors de l'assignation de cette mission ; le remplaçant (ce sous-agent) a donc dû être utilisé. Cause non encore identifiée : serveur Ollama non démarré (`ollama serve`), port local fermé/proxy, ou modèle non chargé en mémoire (`ollama list` / `ollama pull`).
- *Options* : (a) diagnostiquer localement (démarrage du service Ollama, vérification du port, chargement du modèle, test `ollama run`) ; (b) abandonner le canal local et s'appuyer uniquement sur les modèles cloud ; (c) ne rien faire et réessayer au prochain cycle.
- *Recommandation* : (a) — le canal local est gratuit et hors quota cloud ; un diagnostic de 5 minutes (service + modèle) rétablit probablement la capacité, avec (b) en repli immédiat en attendant.
- *Impact* : sans diagnostic, perte durable d'un exécuteur local gratuit (ralentissement des tâches techniques et dépendance accrue au quota cloud) ; aucun impact sur le code ni sur les audits en cours.

**Q6 — `@architect` en limite d'usage gratuite : repli sur `opencode-go/mimo-v2.6-flash`.**
- *Contexte factuel* : l'agent `@architect` (planification technique et refactoring transversal) a atteint sa limite d'usage gratuite et n'a plus répondu (le technicien Ollama local étant par ailleurs injoignable, cf. Q5) ; la présente mission d'audit P1 lecture seule a été confiée à un sous-agent de remplacement fonctionnant sur le modèle `opencode-go/mimo-v2.6-flash`, qui l'a exécutée avec succès.
- *Options* : (a) maintenir le repli `opencode-go/mimo-v2.6-flash` pour les tâches d'architecture jusqu'au rétablissement du quota `@architect` ; (b) suspendre les tâches d'architecture en attendant le rétablissement ; (c) répartir les tâches d'architecture entre les autres agents disponibles (`db-api`, `ui-next`…).
- *Recommandation* : (a) — la continuité de la file est préservée, le modèle de remplacement a livré l'audit demandé, et le coût du quota `@architect` reste maîtrisé ; réévaluer au prochain cycle.
- *Impact* : les livrables d'architecture avancent avec un modèle de remplacement (qualité de planification potentiellement différente mais ici non bloquante) ; aucun impact code — mission menée en lecture seule.
