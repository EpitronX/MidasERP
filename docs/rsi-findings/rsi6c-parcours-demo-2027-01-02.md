> **?? NOTE DE RE-VALIDATION 2027-01-02 (RSI10, agent general, HEAD 8ab6c39f / origin/main)**
> - **D1 ? mojibake g?n?ralis? ? = FAUX POSITIF de lecture PowerShell sur les sources** : scan Node byte-level sur origin (e2e/evenement-billet.spec.ts, src/app/page.tsx, src/app/pilotage/page.tsx, src/app/evenements/page.tsx, src/app/billets/scan/scanner-billets.tsx) ? 0 U+FFFD, 0 C1 controls, 0 double-encodage, UTF-8 round-trip OK ; e2e contient les accents FR corrects (?/?/?, preuves cp U+00E9/U+00E8). Les fichiers source D1 sont propres sur origin (correctif FIX-UI `3478eb36`).
> - Le pr?sent document contient des caract?res U+FFFD **uniquement comme citations** du mojibake observ? ? l'?poque (preuve documentaire), pas comme corruption du fichier.
> - **Autres constats RSI6 revalid?s RSI10** : D2/D3 (not-found/error.tsx) R?SOLUS `3478eb36`, D4 (login try/catch) R?SOLU, D5 (scan cam?ra HTTP) R?SOLU PAR DOCUMENTATION HTTPS/localhost (`cb2d6504` guide-demo + guard navigateur) ? contrainte navigateur r?siduelle, D6 HSTS abaiss? 86400 sans preload R?SOLU `3478eb36`, bloqueurs infra/config (migrator CMD tsx, HOSTNAME, seed-demo target cron, SESSION_SECRET durci, sentinelles env, seed-demo mdp d?terministe DemoDebutante2027! + garde prod, alertmanager statique, k6 double-else) R?SOLUS `3f7b5927`/`fe55d4b8`. Voir `docs/rsi-findings/rsi10-revalidation-demo-2027-01-02.md`.

# RSI 6c — Audit extra-deep : parcours démo utilisateurs de bout en bout

**Date** : 2027-01-02  
**Auteur** : agent `ui-next` (mission RSI EXTRA-DEEP 6c)  
**Mode** : **LECTURE SEULE** sur le code (`src/**`, `next.config.ts`, `e2e/**`, scripts) ; écriture limitée à ce doc + `docs/rsi-recherches/14c-rsi6c-parcours-demo.md`.  
**Règle** : R19 (recherche en ligne, 3 axes) → voir `docs/rsi-recherches/14c-rsi6c-parcours-demo.md`.  
**Référence** : audit granulaire « zéro erreur au déploiement de la démo ».

---

## 1) Périmètre & méthode

Parcours réels inspectés (lecture de code, preuve fichier:ligne) :
- Public : `/` (`src/app/page.tsx`), `/login` (`src/app/login/page.tsx`, `src/app/api/auth/login/route.ts`), vitrine `/vitrine`, `/vitrine/[id]`, `/vitrine/evenements`, `/vitrine/informations` (`src/app/vitrine/**`), pages légales (`confidentialite`, `mentions-legales` présentes), `/repondre/[id]` (présent).
- Admin (post-login) : layout/nav (`src/app/layout.tsx`), dashboard `/` + KPI `/pilotage` (`src/app/pilotage/page.tsx`), événements (`src/app/evenements/page.tsx`), billets/scan (`src/app/billets/scan/page.tsx`, `scanner-billets.tsx`), paiements/dons/cotisations (`src/app/paiements/**`, `src/app/dons/**`, `src/app/cotisations/**`), compta/budget/mouvements/échéances/paramètres-financiers (routes présentes).
- Widget : `/widget` (`src/app/widget/page.tsx`).
- Sécurité/headers : `next.config.ts`.
- Stripe/sans clés : `src/lib/stripe.ts`, `src/app/api/public/billetterie/[evenementId]/checkout/route.ts`, `src/app/api/public/dons/checkout/route.ts`, `src/app/api/cotisations/[id]/paiement/route.ts`, `src/app/api/pages-publiques/[id]/renouveler/route.ts`.
- Démo/seed : `src/db/seed.ts`, `src/db/seed-demo.ts`, `scripts/creer-admin.mjs` (référencé), `src/lib/registre-cache.ts`, `src/lib/vitrine-portfolio.ts`, `src/lib/traduction.ts`.
- Erreurs : `src/app/global-error.tsx` (seul), absence de `not-found.tsx`/`error.tsx` segment.
- e2e : `e2e/connexion.spec.ts`, `e2e/evenement-billet.spec.ts`, `e2e/global-setup.ts`, `playwright.config.ts`.

---

## 2) Synthèse par parcours (score / 100)

| Parcours | Score | Verdict court |
|---|---:|---|
| P1. Visiteur public (vitrine / login / pages publiques) | 62 | Rendu OK sur données vides, mais **mojibake** visible sur la home, pas de 404 FR, login sans gestion d'erreur réseau/état de chargement, pages vitrine = 500 si DB indisponible. |
| P2. Admin démo (login → dashboard/KPIs → événements → billets → …) | 58 | Parcours fonctionnel si DB seedée ; **home = placeholder** (pas un dashboard) + mojibake généralisé (pilotage/événements) ; gardes de rôle présentes. |
| P3. Billets / scan caméra (`/billets/scan`) | 55 | Garde rôle OK, CSP/Permissions-Policy caméra correctement ciblés, mais **caméra inutilisable en HTTP non-localhost** (contexte sécurisé requis) et messages UI en **mojibake**. |
| P4. Paiements / dons / cotisations (Stripe, mode démo SANS clés) | 78 | **Pas de crash** : endpoints renvoient 503/erreur JSON claire quand Stripe non configuré ; UI cotisation affiche l'erreur. Aucun flux paiement réel possible sans clés (attendu). |
| P5. Widget iframe (`/widget`) | 80 | Embeddable (`frame-ancestors *`), pas de XFO DENY sur /widget, rendu vide propre, liens `_blank`. Dépend DB (500 si DB down). |
| P6. Headers sécurité vs démo HTTP/local | 60 | CSP/XFO/Permissions-Policy bien séparés par route, **MAIS** HSTS émis inconditionnellement (risque si jamais servi en HTTPS) et matcher headers ne couvre probablement pas la racine `/`. |
| P7. Comptes démo / seed / prérequis | 72 | `db:seed-demo` crée 5 comptes + données riches ; mot de passe aléatoire affiché une fois si non fourni. Chaîne `db:seed` + `db:seed-demo` (+ `db:creer-admin`) requise et sensible à l'ordre. |
| P8. Erreurs visibles utilisateur (404/500/loading) | 45 | `global-error.tsx` FR existe (root layout) ; **aucun `not-found.tsx` ni `error.tsx` de segment** → 404 Next par défaut (EN), erreurs de page non capturées en FR. |
| **GLOBAL (pondéré parcours démo)** | **64 / 100** | **Démo navigable sur données seedées, mais pas « zéro erreur » : mojibake UI généralisé, pas de pages 404/500 FR, scan caméra KO en HTTP, HSTS/matcher headers à risque.** |

---

## 3) Détail par parcours (preuves)

### P1 — Visiteur public (score 62)
- `/login` (`src/app/login/page.tsx`) : formulaire `email` + `password` avec `required` (l.45-61), message générique `"Identifiants invalides."` (l.31) — **anti-énumération OK** (aligné avec l'API). Pas d'état de chargement, pas de `try/catch` autour de `fetch` (l.24-38) → échec réseau = promesse rejetée non gérée, aucun message affiché, bouton non désactivé.
- API login (`src/app/api/auth/login/route.ts`) : rate-limit (l.47-52), timing-safe via `HASH_FACTICE` (l.16,60-67), erreurs génériques 401/429/400 (l.36,41,49,68) — **bon**. Cookie `secure` uniquement en prod (l.80).
- `/vitrine` (`src/app/vitrine/page.tsx`) : `force-dynamic`, lit DB directement (l.23-33), état vide géré « Aucune actualité pour l'instant. » (l.77). **Aucun try/catch** : DB indisponible → exception → 500.
- `/vitrine/[id]` (`src/app/vitrine/[id]/page.tsx`) : `notFound()` si page absente/expirée (l.30-32) — bon ; contenu rendu via `rendreTexteRiche` (échappement HTML, `src/lib/texte-riche.ts` l.7-20) — **XSS contenu maîtrisé**. Images `img` src validées à l'enregistrement (`urlPhotoValide`).
- `/vitrine/evenements` et `/vitrine/informations` : gated `portfolioActif()` → `notFound()` si non actif (l.22-24 / 21-23). `portfolioActif()` (`src/lib/vitrine-portfolio.ts` + `registre-cache.ts`) : sans `REGISTRE_URL/CLIENT_ID` = indisponible, repli `VITRINE_PORTFOLIO_ACTIVE` seulement en fenêtre bornée (fail-closed, l.168-185/243-251) → **par défaut 404 en démo sans registre** (cohérent, mais la fonctionnalité « portfolio » n'est pas démontrable sans config).
- Home `/` (`src/app/page.tsx` l.6-8) : texte d'accueil **mojibake** (`acc�der aux �v�nements... financi�re` confirmé en bytes UTF-8) — défaut visible immédiat en démo.

### P2 — Admin démo (score 58)
- Garde d'accès : layout (`src/app/layout.tsx`) n'affiche nav/trackers que si session (l.52-72). Pages admin échantillonnées (ex. `src/app/evenements/page.tsx` l.31-38, `src/app/billets/scan/page.tsx` l.16-24, `src/app/pilotage/page.tsx` l.67-79) font une garde rôle serveur + `redirect("/")` — **défense en profondeur correcte**.
- « Dashboard/KPIs » : `/` est un placeholder statique (pas de KPI). Les KPI réels sont `/pilotage` (protégé admin/gestionnaire/pilotage). Écart de parcours (le login redirige vers `/`, pas vers `/pilotage`).
- `/pilotage` : calculs agrégés complets (trésorerie, diffusion, cotisations) mais **mojibake massif** dans les libellés (ex. l.45,81-83,102-140,171-200+ : `�,�`, `A%vAcnements`, `TrAcsorerie`, `PrAcvisionnel`…) — rendu démo très dégradé visuellement.
- Événements/billets/paiements/dons/cotisations : pages CRUD présentes, force-dynamic, gardes rôle ; formulaires admin classiques. Pas de crash intrinsèque identifié à la lecture, mais qualité d'affichage touchée par le mojibake sur plusieurs écrans.

### P3 — Scan billets / caméra (score 55)
- Page (`src/app/billets/scan/page.tsx`) : garde `billets` lecture (l.22-24), accès à `ScannerBillets` (client). Commentaire exact sur le modèle de droits (l.9-15).
- Scanner (`src/app/billets/scan/scanner-billets.tsx`) : `getUserMedia({video:{facingMode:"environment"}})` (l.25-27), arrêt des pistes au démontage (l.113-116), gestion refus caméra (l.39-43), vérif POST `/api/billets/{id}/entree` (l.76-101), anti-relecture 3s (l.68-74), UUID validé (l.64-66).
- **Contexte sécurisé** : `getUserMedia` exige HTTPS ou localhost (contrainte navigateur). Sur une **démo VPS en HTTP**, la caméra sera refusée → message d'erreur (mais ce message est lui-même **mojibake** : « Impossible d'accAcder A� la camAcra… », l.40-42 ; idem « dAcjA� ActAc scannAc », « enregistrAc A� l'entrAce », « VAcrification… », l.91-107,132).
- Permissions-Policy : `camera=(self)` uniquement sur `/billets/scan` (`next.config.ts` l.70) ; `camera=()` ailleurs (l.47,58) — **conforme**.

### P4 — Paiements / dons / cotisations sans clés Stripe (score 78) — CRITIQUE
- `src/lib/stripe.ts` : lazy, `stripeConfigure()` booléen sur `STRIPE_SECRET_KEY` (l.8-10), throw explicite si clé absente au moment d'obtenir le client (l.14-17) — mais les routes vérifient avant.
- Checkout public billetterie (`src/app/api/public/billetterie/[evenementId]/checkout/route.ts`) : vérif UUID + événement + anti-surréservation (l.31-94) PUIS `stripeConfigure()` → **503 JSON** `{"error":"Paiement non configuré (STRIPE_SECRET_KEY absent)"}` (l.97-102). Catch d'erreur Stripe → 500 JSON propre (l.138-144). **Pas de crash**.
- Checkout public don (`src/app/api/public/dons/checkout/route.ts`) : idem, **503** « Paiement non configuré… » (l.37-42), catch 500 (l.77-83). **Pas de crash**.
- Cotisation admin (`src/app/api/cotisations/[id]/paiement/route.ts`) : garde auth/écriture (l.19-20) PUIS `stripeConfigure()` → **500** JSON clair (l.22-27, incohérence de code vs 503, mineure) ; sinon crée session Stripe. **Pas de crash**.
- Renouvellement page publique (`src/app/api/pages-publiques/[id]/renouveler/route.ts`) : si Stripe configuré ET montant défini → checkout (l.34-66) ; **sinon repli en renouvellement gratuit immédiat** (l.68-78) — **fonctionne sans Stripe** (bon pour démo).
- UI cotisation (`src/app/cotisations/[id]/lien-paiement.tsx`) : affiche l'erreur API (`role="alert"`) et désactive le bouton pendant l'appel (l.16-51) — **dégradation propre**.
- **Absence de front public** appelant `/api/public/dons/checkout` ou `/api/public/billetterie/.../checkout` dans `src/app/**` (recherche) : pas de bouton public cassé, mais le flux « achat/don en ligne » n'est pas démontrable bout-en-bout en UI.

### P5 — Widget iframe (score 80)
- `src/app/widget/page.tsx` : `force-dynamic`, aucune auth, lit événements à venir + actus publiées (l.24-48), état vide « Rien de prévu pour l'instant. » (l.100-102), liens actus en `target="_blank" rel="noopener"` (l.88-95) — **bon pour iframe**.
- Headers (`next.config.ts` l.53-62) : `/widget` a CSP avec `frame-ancestors *` (l.28,60) et **n'a PAS `X-Frame-Options: DENY`** (absent du bloc widget, présent ailleurs l.45,68) — **conforme** (XFO ne peut pas exprimer le wildcard, cf. recherche axe 3). `Permissions-Policy` caméra/micro/géo désactivés (l.58) — OK.
- Risque : requêtes DB sans try/catch (l.24,37) → 500 si DB indisponible (dégrade l'embed). Dépend de `pagesPubliques` seedées pour montrer du contenu.

### P6 — Headers sécurité vs démo HTTP/local (score 60)
- HSTS : `max-age=31536000; includeSubDomains; preload` appliqué sur les 3 blocs (`next.config.ts` l.3-6,48,59,71) — **inconditionnel**. En HTTP pur, les navigateurs ignorent HSTS (axe 2) donc **pas bloquant immédiatement** sur une démo HTTP IP ; mais dangereux si l'hôte est un jour servi en HTTPS (verrouillage 1 an, preload). Pour une démo « sans TLS » l'émission est au mieux inutile, au pire toxique en changement d'environnement.
- **Couverture du matcher** : `source: "/:chemin((?!widget|billets/scan).*)"` (l.42) — ce pattern exige un segment ; il **ne matche vraisemblablement pas la racine `/`**. Conséquence : la home `/` peut être servie **sans CSP/XFO/HSTS/Permissions-Policy** (à confirmer en runtime), alors que `/widget` et `/billets/scan` sont couverts. Les routes profondes (`/evenements/...`) sont couvertes.
- CSP par défaut (l.8-19) : `script-src 'self' 'unsafe-inline' 'unsafe-eval'` (lâche mais compatible Next), `connect-src 'self'` (OK pour fetch same-origin API), `img-src 'self' data: blob:` (OK), `frame-ancestors 'none'` (OK). Aucune source CDN externe requise par le code lu → pas de blocage évident de ressource légitime.
- `X-Frame-Options: DENY` absent du bloc `/widget` (correct) mais aussi absent de toute route non matchée par le pattern (ex. `/` si le matcher rate).

### P7 — Comptes démo / prérequis (score 72)
- `db:seed` (`src/db/seed.ts`) : idempotent, insère grille paliers tarifs + compte Brevo « Mutualisé Essentiel » (l.55-83) — données registre, pas les comptes applicatifs.
- `db:seed-demo` (`src/db/seed-demo.ts`) : refuse en prod sauf `DEMO_AUTORISER_PRODUCTION=true` (l.39-43) ; mot de passe = `DEMO_MOT_DE_PASSE` ou **généré aléatoirement fort** puis **affiché une fois** en console (l.45-59,221-223). Crée 5 comptes (admin/gestionnaire/mc/artiste/pilotage) (l.64-94) + données démo (lieu, artiste, événement, contact, billet, adhérent, cotisation, paiement, mouvement) (l.100-220). **Rejouable/idempotent** (upsert/update). Associe `utilisateur.artisteId` (l.126-128).
- `db:creer-admin` (documenté AGENTS.md) : crée l'admin réel (ADMIN_EMAIL/ADMIN_MOT_DE_PASSE, ≥12 chars). Nécessaire pour une démo « propre » sans mot de passe aléatoire inconnu.
- Dépendances : la démo fonctionnelle suppose DB migrée (`db:migrate`) + au moins un admin (`creer-admin` ou `seed-demo` avec mot de passe connu). `seed-demo` sans `DEMO_MOT_DE_PASSE` = mot de passe inconnu après coup (risque opérateur).

### P8 — Erreurs visibles (score 45)
- `src/app/global-error.tsx` : existe, FR (« Une erreur est survenue », « L'équipe MIDAS a été informée »), pas de stack trace, capture Sentry (l.1-35). **Mais** `global-error` ne couvre que l'erreur de layout racine ; il ne remplace pas des `error.tsx` de segment.
- **Aucun `not-found.tsx`** et **aucun `error.tsx`** de segment sous `src/app/**` (constat glob). Donc : 404 → page Next par défaut (anglophone/générique) ; erreur de rendu d'un segment (ex. DB down sur `/vitrine`) → fallback erreur Next par défaut, pas la page FR soignée.
- Aucune page de chargement (`loading.tsx`) trouvée.
- Messages API : cohérents `{ error: string }` en FR (confirmé sur login, checkout, cotisation). Pas d'exposition de stack trace.

---

## 4) Tableau des erreurs potentielles démo

| # | Page / fichier:ligne | Symptôme utilisateur (démo) | Sévérité | Correctif recommandé |
|---|---|---|---|---|
| D1 | `src/app/page.tsx:6-8` (et nombreux écrans : `src/app/pilotage/page.tsx:45,81-200+`, `src/app/evenements/page.tsx:27,55,71-86`, `src/app/billets/scan/scanner-billets.tsx:40-42,91-107,132`) | **Mojibake** : accents français corrompus (« Événements » → `A%vAcnements`/`�v�nements`, `à` → `A�`, `€` → `�,�`). Très visible sur home, pilotage, listes, scanner. | **BLOQUANT** (qualité démo) | Ré-encoder les fichiers en UTF-8 propre (sans double encodage) ; audit global des `.tsx` concernés ; ajouter un contrôle CI (lint/grep de séquences mojibake). |
| D2 | Absence de `src/app/not-found.tsx` (et `src/app/**/not-found.tsx`) | 404 affiche la page Next par défaut (EN, non brandée) au lieu d'un message FR. | **MAJEUR** | Ajouter `src/app/not-found.tsx` FR (« Page introuvable ») + lien retour. |
| D3 | Absence de `src/app/error.tsx` (segments) ; seul `src/app/global-error.tsx:1-35` | Erreur de rendu d'une page (ex. DB indisponible) → écran d'erreur Next par défaut, pas le message FR rassurant ; la global-error ne couvre pas les segments. | **MAJEUR** | Ajouter `src/app/error.tsx` (client) FR avec bouton réessayer ; conserver global-error pour le root layout. |
| D4 | `src/app/login/page.tsx:24-38` | Coupure réseau / serveur down au login → `fetch` rejette sans `try/catch`, aucun message, bouton reste actif (impression de gel). | **MAJEUR** | Encadrer `fetch` en try/catch, afficher « Impossible de contacter le serveur. » + état `enCours`/disabled. |
| D5 | `src/app/billets/scan/scanner-billets.tsx:25-43` + contexte démo HTTP | Sur démo VPS en **HTTP** (non localhost), `getUserMedia` échoue (contexte non sécurisé) → scan caméra inutilisable. | **BLOQUANT** (pour scénario scan en démo HTTP) | Documenter prérequis HTTPS (ou localhost) ; prévoir fallback saisie manuelle de l'ID billet ; message explicite « nécessite HTTPS ». |
| D6 | `next.config.ts:3-6,48,59,71` | HSTS `max-age=31536000; includeSubDomains; preload` envoyé inconditionnellement. Ignoré en HTTP, mais verrouille 1 an si jamais vu en HTTPS sur le même host (piège réutilisation host). | **MAJEUR** (démo HTTP / bascule env) | N'émettre HSTS qu'en prod HTTPS (flag env) ou abaisser/retirer en profil démo HTTP ; ne jamais précharger un host de démo. |
| D7 | `next.config.ts:42` (`source: "/:chemin((?!widget|billets/scan).*)"`) | Le matcher ne matche probablement pas la racine `/` → home sans CSP/XFO/HSTS/Permissions-Policy dédiés (incohérence sécurité). | **MAJEUR** | Ajouter une règle couvrant `/` (ou utiliser `/:path*`/`/((?!widget|billets/scan).*)` selon sémantique Next) et vérifier. |
| D8 | `src/app/page.tsx:1-13` + `src/app/login/page.tsx:36-37` | Login redirige vers `/` (placeholder statique, pas KPI). Le « dashboard KPI » réel est `/pilotage` (rôle restreint) → parcours démo « login → dashboard/KPIs » déroutant. | **MINEUR** | Rediriger post-login selon rôle (ex. `/pilotage` pour admin/gestionnaire/pilotage) ou faire de `/` un vrai tableau de bord. |
| D9 | `src/app/vitrine/page.tsx:23-33`, `src/app/vitrine/[id]/page.tsx:24-28`, `src/app/widget/page.tsx:24-48` | Aucune gestion d'erreur DB : DB down/migration manquante → 500 (page Next par défaut). | **MAJEUR** (démo) | Try/catch avec fallback UI FR (« contenu indisponible ») sur les pages publiques/widget, ou error.tsx segment. |
| D10 | `src/lib/registre-cache.ts:168-185,243-251` + `src/lib/vitrine-portfolio.ts:8-11` | Sans `REGISTRE_URL/CLIENT_ID` (et sans `VITRINE_PORTFOLIO_ACTIVE=true` dans la fenêtre), `portfolioActif()` = false → `/vitrine/evenements` et `/vitrine/informations` en **404**. | **MINEUR** (fonctionnalité option) | Documenter la variable/option pour activer le portfolio en démo ; ou prévoir un mode démo explicite. |
| D11 | `src/app/api/cotisations/[id]/paiement/route.ts:22-27` | Retourne **500** (au lieu de 503) quand Stripe non configuré ; message clair mais code HTTP incohérent avec les endpoints publics. | **MINEUR** | Harmoniser en 503 comme les routes checkout publiques. |
| D12 | `src/app/vitrine/page.tsx` / `/widget` / `/vitrine/[id]` (force-dynamic) | Si DB vide (sans seed-demo/pages) : vitrine vide, widget « Rien de prévu » — pas bloquant mais démo « creuse ». | **MINEUR** | `db:seed-demo` + création d'une page publique publiée pour une démo vitrine convaincante. |
| D13 | `src/db/seed-demo.ts:45-59,221-223` | Si `DEMO_MOT_DE_PASSE` non fourni, mot de passe **aléatoire affiché une seule fois** en console → facile à perdre, connexion démo impossible. | **MAJEUR** (opérationnel démo) | Imposer/fournir `DEMO_MOT_DE_PASSE` dans la procédure de démo ; ou documenter très explicitement la capture. |
| D14 | `next.config.ts:8-19` | CSP avec `'unsafe-inline' 'unsafe-eval'` (fonctionnel mais faible). Non bloquant démo, mais à noter (pas de nonce). | **MINEUR** | Acceptable démo ; durcir en prod (nonce/hash) si exigence sécurité. |
| D15 | `src/app/login/page.tsx:16-18` + `src/lib/openreplay.ts` | Appel `demarrerSuiviAnonyme()` sur `/login` (page sensible) : no-op en pratique (exclusion), mais import client inutile ; OpenReplay/Sentry côté layout dépendent de la config. | **MINEUR** | Inoffensif (best-effort) ; vérifier que l'absence de clés Sentry/OpenReplay ne loggue pas d'erreurs console en démo. |

---

## 5) Verdict « démo sans clés réelles = utilisable oui/non » (CRITIQUE)

**Verdict : OUI, UTILISABLE POUR UNE DÉMO DE PARCOURS (navigation / CRUD / consultation) — NON, PAS UTILISABLE POUR LES FLUX DE PAIEMENT RÉEL NI POUR LE SCAN CAMÉRA EN HTTP.**

| Domaine | Sans clés réelles | Comportement observé | Utilisable en démo ? |
|---|---|---|---|
| Stripe (`STRIPE_SECRET_KEY` absent) | oui | Checkout billetterie/don → **503 JSON clair** ; cotisation (admin) → **500 JSON clair** affiché en UI ; renouvellement page publique → **repli gratuit** (fonctionne). Aucun crash. | **Oui** (gestion admin/affichage erreur) / **Non** pour encaisser un paiement réel |
| DeepL (`DEEPL_API_KEY` absent) | oui | `traductionConfiguree()` false ; la traduction ne s'exécute pas automatiquement (appel explicite). `traduireTexte` throw seulement si appelé sans clé. | **Oui** (dégradation silencieuse si non invoqué) |
| Brevo (email) | oui | Non exercé dans les parcours audités ici ; historique projet : fail-open tracé (P1-B1, mémoire projet). | **Oui avec réserve** (pas de crash attendu, mais envois réels impossibles) |
| Registre (`REGISTRE_URL/CLIENT_ID` absents) | oui | `registre-cache` fail-closed borné + repli env (D13). `portfolioActif()` → false par défaut. | **Oui** (fonctions portfolio simplement masquées) |
| Sentry/OpenReplay non configurés | oui | Best-effort/no-op côté code. | **Oui** |
| Scan caméra en HTTP (sans TLS) | n/a (contrainte navigateur) | `getUserMedia` refusé hors contexte sécurisé. | **Non** en HTTP VPS ; **Oui** en localhost/HTTPS |

**Conditions minimales pour une démo « sans clés réelles » crédible :** DB migrée + `db:seed-demo` avec `DEMO_MOT_DE_PASSE` fixé (ou `db:creer-admin`) + démo servie en **HTTPS** (ou localhost) pour la caméra + accepter que les paiements affichent « non configuré » (message propre) + corriger le mojibake (D1) qui dégrade fortement la perception.

---

## 6) Couverture e2e existante (3 tests) & gaps

### Couverture actuelle (preuves)
- `e2e/connexion.spec.ts` (2 tests) : refus identifiants invalides → alerte « Identifiants invalides. » + reste sur `/login` ; connexion admin valide → heading « MIDAS ERP » visible (home).
- `e2e/evenement-billet.spec.ts` (1 test) : connexion admin → création événement → création billet lié → vérification liste.
- `e2e/global-setup.ts` : migrations autocommit + création admin de test (idempotent) ; base dédiée (`DATABASE_URL` obligatoire). `playwright.config.ts` : chromium, workers 1, webServer `node .next/standalone/server.js`, healthcheck `/api/health`.

### Gaps e2e (non couverts, critiques pour la démo)

| Gap | Parcours démo non couvert | Risque | Priorité reco |
|---|---|---|---|
| G1 | Vitrine publique (`/vitrine`, `/vitrine/[id]`, état vide/données) | Régression rendu public/SEO/échappement | P1 |
| G2 | Widget embarqué (`/widget`) + rendu iframe / headers | Cassement embed client | P1 |
| G3 | Scan billets (`/billets/scan`) — flux caméra impossible en CI headless réel, mais parcours page + erreur permission + saisie manuelle (si ajoutée) testable | Régression contrôle d'entrée | P1 (partiel) |
| G4 | Paiement sans clés Stripe (cotisation → clic « Générer lien » → message erreur propre) | Régression démo sans clés (CRITIQUE) | P1 |
| G5 | Parcours don public / checkout billetterie public (API 503 sans clé) | Régression dégradation gracieuse | P2 |
| G6 | 404 FR / page erreur FR | Régression UX erreurs | P2 |
| G7 | Login : erreur réseau (serveur injoignable) / état loading | Gel UI | P2 |
| G8 | Parcours admin complet (dons, cotisations CRUD, mouvements, pilotage, pages-publiques) | Régression métier large | P2 |
| G9 | Mobile/viewport (scan est « accès mobile ») | UX mobile cassée | P2 |
| G10 | Démo seed-demo (comptes rôles) / autorisations par rôle | Mauvais rôle en démo | P3 |

---

## 7) Scores récapitulatifs

| Parcours | Score /100 |
|---|---:|
| P1 Visiteur public | 62 |
| P2 Admin démo | 58 |
| P3 Scan caméra | 55 |
| P4 Paiements/dons/cotisations sans clés | 78 |
| P5 Widget iframe | 80 |
| P6 Headers sécurité vs démo HTTP | 60 |
| P7 Comptes/seed démo | 72 |
| P8 Erreurs visibles (404/500/loading) | 45 |
| **GLOBAL** | **64 / 100** |

**Top 5 bloquants (fichier:ligne) :**
1. **D1 — Mojibake généralisé (UI FR corrompue)** : `src/app/page.tsx:6-8`, `src/app/pilotage/page.tsx:45,81-200+`, `src/app/evenements/page.tsx:27,55,71-100+`, `src/app/billets/scan/scanner-billets.tsx:40-42,91-107,132` (impact démo immédiat).
2. **D5 — Scan caméra inutilisable en démo HTTP** : `src/app/billets/scan/scanner-billets.tsx:25-43` (getUserMedia exige contexte sécurisé HTTPS/localhost) + contrainte démo VPS sans TLS.
3. **D3 — Pas d'error.tsx de segment (erreurs = page Next par défaut)** : absence `src/app/error.tsx` (seul `src/app/global-error.tsx:1-35` couvre le root layout) → DB down = écran technique/non FR.
4. **D2 — Pas de not-found.tsx (404 EN par défaut)** : absence `src/app/not-found.tsx` → 404 non francisée/non brandée.
5. **D6 — HSTS inconditionnel en contexte démo HTTP** : `next.config.ts:3-6,48,59,71` (max-age 1 an + preload) — verrouillage potentiel si host bascule/visité en HTTPS.

*(D13 — mot de passe seed-demo aléatoire non capturé — est un bloquant opérationnel de démo, classé juste derrière.)*

---

## 8) Recommandations prioritaires (ordre démo)

1. **P0** : corriger le mojibake UTF-8 sur les pages du parcours démo (home, pilotage, événements, scan, layout) (D1).
2. **P0** : ajouter `not-found.tsx` + `error.tsx` FR (D2/D3) pour zéro écran anglais/stack en démo.
3. **P0** : documenter/automatiser le lancement démo (`db:migrate` + `db:seed-demo` avec `DEMO_MOT_DE_PASSE` fixé + `db:creer-admin` si besoin) et le prérequis HTTPS pour la caméra (D13/D5).
4. **P1** : rendre HSTS conditionnel à l'env HTTPS (D6) ; corriger le matcher headers pour couvrir `/` (D7).
5. **P1** : durcir login (try/catch + loading) (D4) et ajouter un fallback « saisie manuelle » au scan (D5).
6. **P2** : étendre e2e sur vitrine/widget/paiement-sans-clés/404 (G1-G6).

*Audit réalisé en lecture seule. Aucune modification de `src/**`, `.github/**`, `package*.json`, `e2e/**`.*