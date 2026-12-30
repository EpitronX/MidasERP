# Audit P1 (lecture seule) — `src/app/utilisateurs/page.tsx` (confirmation / expansion)

- **Agent** : subagent reconnaissance (lecture seule) — aucune modification de code source, aucun npm/test, aucun commit. Seul fichier écrit : ce rapport.
- **Branche** : `phase-2-conception-design`.
- **Contrôle mémoire (R2)** : `wmic OS get FreePhysicalMemory /Value` → **`FreePhysicalMemory=8272632`** (≈ 7,9 Go libres).
- **Date** : 2026-12-30.

---

## Périmètre

**Audité (lecture seule)** :

- `src/app/utilisateurs/page.tsx` (51 lignes, lu intégralement) — cible principale.
- `src/app/utilisateurs/[id]/page.tsx`, `src/app/utilisateurs/nouveau/page.tsx` (pages sœurs du même dossier, même périmètre « layout/page »).
- Vérification d'absence : aucun `src/app/utilisateurs/layout.tsx` (glob 0 résultat) → aucune garde de niveau répertoire.

**Contexte consulté (lecture seule)** : `src/components/barre-navigation.tsx`, `src/lib/autorisation.ts` (MATRICE `utilisateurs`), `src/proxy.ts`, `src/app/layout.tsx`, `src/app/pilotage/page.tsx` (pattern de référence), `docs/coord-audit-ff3b-barre-navigation.md`, `docs/coord-audit-pages-rsc-20261230.md`.

**Non touché** : contacts, documents, prospection, support, webhooks, vitrine, finance lot25, `src/lib/auth.ts`, store/panier/commander ; aucune écriture hors ce fichier.

---

## Verdict : **P1 CONFIRMÉ** (le second audit ne l'a même pas couvert ; sa variante « visiteur anonyme » est, elle, **infirmée**)

### Q3 — Existe-t-il une vérification de rôle/session en tête du Server Component ? **NON.**

- `src/app/utilisateurs/page.tsx:1-4` : imports = `Link` (next/link), `ne` (drizzle-orm), `db`, `utilisateurs` (schema-metier). **Aucun import** de `cookies`, `verifierJetonSession`, `verifierDroit`, `redirect`, `estAutorise`.
- `page.tsx:6` : `export const dynamic = "force-dynamic"` — seule directive d'export.
- `page.tsx:8-19` : le handler `UtilisateursPage()` commence **directement** par `await db.select(...)` (ligne 9). Ni `cookies()`, ni session, ni `redirect`, ni `notFound()` d'amont — **zéro ligne de garde** avant la requête.
- Aucun `layout.tsx` dans `src/app/utilisateurs/` → aucun garde de repli au niveau du segment.
- `src/app/layout.tsx:45,50` : le layout lit bien la session, mais **uniquement** pour conditionner l'affichage de la barre (`{session && <BarreNavigation …/>}`) ; il rend `children` sans contrôle de rôle (et le proxy, cf. infra, garantit déjà la session).

### Quelles données sont rendues ? **PII de l'annuaire interne complet.**

Sélection (`page.tsx:10-15`) : `id`, **`nom`**, **`email`**, **`role`**, **`actif`** — sur **tous** les comptes sauf `editeur` (`page.tsx:19`, `where(ne(utilisateurs.role, "editeur"))`).
Rendu (`page.tsx:35-46`) : `nom` en lien (`:39`), `email` (`:42`, marqué `data-openreplay-hidden` — masquage *session-replay* uniquement, **pas** un contrôle d'accès), `role` (`:43`), `actif` Oui/Non (`:44`).
→ Annuire nominatif e-mail + rôle + statut actif de **tous** les utilisateurs du conteneur.

### Que dit exactement la MATRICE `utilisateurs` ?

`src/lib/autorisation.ts:117-121` :

```ts
// Gestion des comptes : réservée à l'administrateur, données sensibles
// (mot de passe, rôle).
utilisateurs: {
  administrateur: ["lecture", "ecriture", "suppression"],
},
```

**`administrateur` seul** pour les trois droits ; le commentaire du code lui-même qualifie ces données de « sensibles ».

### `src/proxy.ts` protège-t-il la page ? **Session uniquement, jamais le rôle.**

- `proxy.ts:70-91` : tout chemin hors `CHEMINS_PUBLICS` (`:8-63`, `/utilisateurs` n'y figure pas) exige un jeton `session` valide → **visiteur anonyme = redirect `/login`** (`:88-90`). La page n'est donc **pas** accessible sans connexion.
- `proxy.ts:96-99` : le filet RBAC centralisé (`verifierRbacCentralise`) ne s'applique qu'aux chemins **`/api/*`** — jamais aux pages HTML.
- Donc la seule barrière réelle sur `/utilisateurs` est « session valide », ce qui correspond exactement à ce qu'affirme l'audit ff3b (`proxy.ts:84-91`).

### Un `gestionnaire` / `mc` / `artiste` / `pilotage` / `editeur` saisit l'URL → obtient-il la page ? **OUI, pour les 5 rôles.**

Chaîne de preuves : session valide (proxy `:84-91`) → pas de garde de rôle dans le handler (`page.tsx:8-19`) → requête DB sans scoping (`src/db/index.ts` = proxy Drizzle simple) → rendu `nom + email + role + actif`. Seule défense : le lien est **masqué** dans la nav pour ces rôles (`barre-navigation.tsx:38` section `utilisateurs`, filtrée par `estAutorise(role, "utilisateurs", "lecture")` aux lignes `:138-140`) — masquage visuel, contournable en tapant `/utilisateurs`. Même `artiste` (nav réduite `:127-131`) y accède, et même `editeur` (compte MIDAS, dont les lignes sont exclues du tableau par `:19` mais qui peut consulter celles des autres).

### Confrontation aux 2 audits existants

| Audit | Affirmation | Statut |
|---|---|---|
| `docs/coord-audit-ff3b-barre-navigation.md` P1-1 (l.26-44) | « tout rôle connecté ouvre `/utilisateurs` par URL et reçoit la table nom + e-mail + rôle + actif » (`page.tsx:9-45`) | **CONFIRMÉ**. Seule imprécision : le rendu s'étend en réalité jusqu'à `page.tsx:48` (fichier = 51 lignes), pas `:45` — dérive de numérotation sans effet sur le fond. |
| Idem, l.35-37 | « sur les 4 pages qui vérifient réellement un rôle : `pilotage/page.tsx:72-77`, `parametres-financiers/page.tsx:15-19`, `erreurs/page.tsx:19-21`, `retours-utilisateurs/page.tsx:19-21` » | **CONFIRMÉ** (re-vérifié : `pilotage:63-77`, `parametres-financiers:11-19`, `erreurs:16-21`, `retours-utilisateurs:16-21`). Les 6 autres hits `verifierJetonSession` de `src/app/**/page.tsx` sont du *scoping perso* (`mes-evenements`, `mes-documents`, `mes-paiements`) ou un cookie distinct `session_communaute` (`communaute/*`) — pas des gardes de rôle sur le cookie `session`. |
| `docs/coord-audit-pages-rsc-20261230.md` (l.7) | « 16 pages auditées — 9 P1 — 0 garde serveur sur les 16 » | **NON CONTREDIT, mais hors sujet ici** : les 16 pages = `releves-bancaires` (1) + `paiements` (3) + `lieux` (3) + `echeances` (3) + `financements` (3) + `consentements` (3). **`/utilisateurs` n'en fait pas partie** → ce fichier n'est compté nulle part dans son décompte. |
| Idem, constat transverse n°2 (l.12) | « aucun garde-fou global : ni `src/middleware.ts` (absent) … les pages sont lisibles **par tout visiteur anonyme** » | **INFIRMÉ pour ce fichier** (et méthodologiquement fragile en général) : en Next **16.5.3** le middleware s'appelle **`src/proxy.ts`** (preuve : `docs/coord-20261229-153000-q7z2-report.md:35` — « le middleware applicatif Next 16 est `src/proxy.ts` (pas `src/middleware.ts`, inexistant) »). `proxy.ts:84-91` redirige tout anonyme vers `/login`. L'anomalie réelle est plus étroite mais bien réelle : **tout rôle connecté non-admin** lit la page. |

**Décompte réel pour ce fichier :** `src/app/utilisateurs/page.tsx` = **1 P1** (0 garde, PII rendue). Ses sœurs : `[id]/page.tsx` = **1 P1** supplémentaire, `nouveau/page.tsx` = **1 P2** (formulaire, écriture bloquée côté API).

---

## Constats

### P1

**P1-1 — `/utilisateurs` (liste) : aucune garde serveur, annuaire PII rendu à tout rôle connecté.**
`src/app/utilisateurs/page.tsx:1-4, 8-19, 35-46` · `src/lib/autorisation.ts:117-121` · `src/proxy.ts:84-99` · `src/components/barre-navigation.tsx:38,138-140`

- Handler sans `cookies()` / `verifierJetonSession` / `verifierDroit` / `redirect` : `db.select()` en ligne 9.
- Rendu : `nom` (`:39`), `email` (`:42`), `role` (`:43`), `actif` (`:44`) pour tous les comptes sauf `editeur` (`:19`).
- MATRICE `utilisateurs` = `administrateur` seul (`autorisation.ts:119-121`, commentaire « données sensibles ») → exposition pour `gestionnaire`, `mc`, `artiste`, `pilotage`, `editeur`, qui sont **tous** exclus de ce droit.
- Le proxy ne garantit que la session (`proxy.ts:84-91`) ; le RBAC central ne couvre que `/api/*` (`:96-99`) ; la nav masque le lien (`barre-navigation.tsx:138-140`) mais l'URL directe est ouverte.
- Gravité : violation de la promesse « contrôle d'autorisation serveur fait foi » + fuite RGPD (e-mail nominatifs) ; alignée sur la qualification « P1 » retenue par les deux audits.

**P1-2 — `/utilisateurs/[id]` : idem, plus `artisteId` transmis au formulaire client.**
`src/app/utilisateurs/[id]/page.tsx:16-32, 36-37`

- Même absence totale de garde ; `select` `id, nom, email, role, actif, artisteId` (`:18-23`) sur la ligne filtrée `eq(id) AND ne(role,"editeur")` (`:27`).
- `notFound()` (`:30-32`) ne protège que les ids inexistants : **le 404 n'est jamais atteint par un rôle non autorisé, il voit la donnée** (même raisonnement que l'audit rsc sur `paiements/[id]`).
- L'objet complet est passé au composant client `UtilisateurForm` (`:37`) → PII + lien artiste exposés dans le payload RSC.
- Un `mc`, un `artiste` ou un `pilotage` qui saisit `/utilisateurs/<uuid>` obtient la fiche.

### P2

**P2-1 — `/utilisateurs/nouveau` : formulaire ouvert à tout rôle (écriture réelle bloquée côté API).**
`src/app/utilisateurs/nouveau/page.tsx:1, 6, 21-31`

- Page `"use client"` : aucune donnée serveur affichée, donc pas de fuite PII. En revanche elle est rendue pour tout rôle connecté et expose la liste des rôles assignables (`:6`).
- La création échoue proprement : `POST /api/utilisateurs` passe par `verifierDroit(request, "utilisateurs", "ecriture")` (MATRICE admin seul) → 401/403. Degré comparable aux P2 « formulaire sans garde (écriture bloquée côté API) » de l'audit rsc.
- Impact : confusion/UX + surface d'énumération ; pas d'écriture.

### P3

**P3-1 — Pas d'en-tête `Cache-Control: no-store` sur une page PII.**
`src/app/utilisateurs/page.tsx:6` (uniquement `force-dynamic`), `src/app/utilisateurs/[id]/page.tsx:7`

- Même constat transverse n°4 de l'audit rsc : `force-dynamic` évite le cache Next par défaut, mais aucun en-tête explicite n'est posé sur des données personnelles. Risque faible, correctif trivial une fois la garde posée.

### Info

**Info-1 — Le middleware Next 16 est `src/proxy.ts`, pas `src/middleware.ts`.**
`src/proxy.ts` (présent, `config.matcher:104-106`) · `src/middleware.ts` absent · `next@16.5.3` (`package.json:45`) · `docs/coord-20261229-153000-q7z2-report.md:35`.
→ Corrige le constat transverse n°2 de l'audit rsc : un garde-fou **global de session** existe et couvre `/utilisateurs` ; il ne garantit juste pas le **rôle**.

**Info-2 — Seule barrière de visibilité = lien de nav masqué.**
`src/components/barre-navigation.tsx:38` (section `utilisateurs`) filtrée par `estAutorise(role, "utilisateurs", "lecture")` (`:138-140`), reçu de `src/app/layout.tsx:45,50`. C'est exactement le pattern « lien masqué, URL directe ouverte ».

**Info-3 — Le filtre `ne(role, "editeur")` n'est pas une garde d'accès.**
`page.tsx:18-19` et `[id]/page.tsx:26-27` : il exclut les comptes MIDAS **des lignes affichées**, pas des requêtes ; un utilisateur au rôle `editeur` peut consulter la liste complète des autres comptes.

**Info-4 — Aucun `layout.tsx` dans `src/app/utilisateurs/`** (glob 0) → impossible de poser la garde au niveau du segment ; elle doit aller dans chaque `page.tsx` (ou dans un helper commun).

**Info-5 — `data-openreplay-hidden` sur l'e-mail** (`page.tsx:42`) : masquage anti-replay OpenReplay, sans effet sur l'autorisation (le DOM contient tout de même l'e-mail ; `nom`, `role`, `actif` ne sont même pas masqués).

**Info-6 — Cohérence des décomptes** : 4 pages vérifient un rôle sur le cookie `session` (ff3b) / 10 hits `verifierJetonSession` dont 6 hors gardes de rôle (rsc) / **0 garde sur les 16 pages de l'audit rsc** — les trois chiffres sont exacts ; `/utilisateurs` n'est compté que par ff3b, qui le qualifie à juste titre de P1.

---

## Correctif minimal proposé (texte seulement — aucun code appliqué)

Ajouter en **première ligne** du handler de `src/app/utilisateurs/page.tsx`, **avant** tout `db.select`, le même patron que `src/app/pilotage/page.tsx:63-77` :

1. `const magasinCookies = await cookies();`
2. `const session = verifierJetonSession(magasinCookies.get("session")?.value ?? "");`
3. `if (!session || session.role !== "administrateur") { redirect("/"); }` — liste de rôles alignée sur `MATRICE.utilisateurs` (`autorisation.ts:119-121`, qui ne contient que `administrateur`), avec un commentaire de défense en profondeur identique à celui de `pilotage/page.tsx:69-71` (« barre déjà filtrée par MATRICE, mais on vérifie l'accès direct à l'URL »).
4. Reproduire strictement la même garde en tête de `src/app/utilisateurs/[id]/page.tsx` (avant le `select` de la ligne 16), et éventuellement en tête du rendu de `nouveau/page.tsx` (qui est un client component : soit le passer en Server Component avec garde, soit accepter le P2 documenté).
5. Aucune donnée requêtée avant la garde ; idéal : extraire un helper partagé `verifierAccesPage(roles: Role[])` (corps copié sur `pilotage/page.tsx:63-77`) pour éviter d'écrire 4 fois la même liste littérale (cf. P2-2 de l'audit ff3b sur la duplication des listes de rôles).
6. Optionnel, aligné sur P3-1 : poser `Cache-Control: no-store` une fois la garde en place.

---

## Recommandations

1. **Traiter `/utilisateurs` en tête de la file du chantier « pages sans garde »** : MATRICE la plus étroite du projet (1 rôle) et PII nominative → meilleur rapport impact/correction.
2. **Corriger la méconnaissance du mécanisme dans l'audit rsc** : documenter que le middleware Next 16 est `src/proxy.ts` (et non `src/middleware.ts`) pour ne pas re-lancer des constats « aucun garde-fou global / lisible en anonyme » sur des pages qui sont en réalité protégées par la session (le vrai trou est le **rôle**).
3. **Étendre le filet RBAC du proxy aux pages HTML** (déjà ouverte en `docs/conflits.md:371`) ou, à défaut, systématiser `verifierAccesPage()` en tête des handlers : c'est la seule façon de tenir la promesse « le contrôle d'autorisation serveur fait foi » au-delà des routes `/api/*`.
4. **Geler la décision par un test unitaire** : `estAutorise("gestionnaire", "utilisateurs", "lecture") === false` + test du helper de page avec un rôle non-admin → `redirect`, afin qu'une évolution future de la MATRICE ne rouvre pas la page en silence.
5. **Aligner les décomptes des audits** : ajouter `/utilisateurs` (+ ses 2 pages sœurs) au périmètre du suivi des 16 pages rsc, sinon ce P1 confirmé reste absent du tableau de bord global (9 P1 actuels).

---

**2 P1 / 1 P2 / 1 P3 / 6 Info**
