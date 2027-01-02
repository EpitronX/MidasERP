# RSI 14-F1 — Audit CODE fichier-à-fichier (passe 1/3 « RSI TRIPLE granularité fine »)

- **Date** : 2027-01-02
- **Mission** : RSI 14-F1 — audit CODE à granularité FICHIER-À-FICHIER (passe 1/3)
- **Modèle / agent** : `opencode/iceman-free` (lecture seule, aucune modification de code)
- **Base de validation (figée)** : `origin/main` @ `5aa0193e0eac72f974629088ed23e96bb401548a` (fetch initial 2027-01-02 ; HEAD attendu ≥ 5aa0193e ✅). Les pushes docs RSI postérieurs sont ignorés.
- **Périmètre lecture** : `git ls-files src` = **667 fichiers** (657 .ts/.tsx, 136 fichiers de test colocalisés, 172 routes API `route.ts` / 267 handlers détectés). Lecture via `git show origin/main:<fichier>` (jamais le working tree).
- **Périmètre écriture (respecté)** : uniquement ce rapport + `docs/rsi-recherches/28-rsi14f1-code.md`.

## Méthode (OBSERVE automatisé + relecture ciblée)

1. **Inventaire exhaustif** : `git ls-files src` (667 fichiers).
2. **Scan automatisé par fichier (Node, sur blobs `origin/main`)** : byte-scan encodage (U+FFFD EF BF BD, séquences mojibake `Ã[\u0080-\u00BF\u00C0-\u00FF]`, `â€…`, `Â` suspect, `Å“/Å’/Å½/Å¾`, motif brut `c3 83 c2 a9`) ; détection `TODO/FIXME/HACK/XXX` ; `console.log` hors tests ; couleurs codées en dur (hex/rgb/hsl) hors `tailwind.config`/`globals.css`/`tokens` ; conventions API (présence `verifierDroit`/`validerCorps`/`supprimerParId`/retour `refus`/forme erreurs, par handler). Script temporaire `C:\Users\hj\AppData\Local\Temp\opencode\rsi14f1-scan.js` (non committé).
3. **Relecture ciblée** des suspects (git show) : fichier encodage flaggé, routes API signalées par l'heuristique, échantillon fichiers morts/imports.
4. **Limite / transparence** : le scan API est heuristique (détecte les handlers `export async function METHOD` ; les handlers délégués à une fonction interne sont comptés « missing early » par le script alors qu'ils peuvent être protégés). Les faux positifs d'encodage console cp1252 ont été écartés (verdict par bytes/codepoints).

## 1) OBSERVE — Encodage (byte-level)

| Fichier | Verdict | Preuve (bytes/codepoints) | Impact | Priorité |
|---|---|---|---|---|
| `src/lib/limiteur-api-publique.test.ts` | **CORROMPU (réel, data loss)** | 4 caractères U+FFFD (`EF BF BD`) dans le blob origin/main (positions ~16448, 16934, 17851, 17928). Contexte : `Requ�te` (Requête), `s�crialis�` (sérialisé), `annonc� au-del�` (annoncé au-delà), `l'en-t�te` (l'en-tête). Confirmé par inspection hex du blob, pas un faux positif console. | Commentaires de test illisibles (pas de rupture runtime/tests, mais corruption de source trackée). | **P2** |
| **666 autres fichiers `src/**`** | **PROPRE** (sur les motifs scannés) | Aucun U+FFFD, aucun `Ã` mojibake, aucun `â€`/`â€™/â€œ/â€¦`, aucun `Å“/Å’/Å½/Å¾`, aucune séquence brute `c383c2a9`/`c383c2` détectée. `lone Â` suspect : 0. | — | — |

**Note méthode (confirmée)** : les TODO affichés corrompus en console PowerShell (ex. `cr├⌐er`, `d├¿s d├⌐p├┤t`) sont des **faux positifs de rendu cp1252** ; les bytes `origin/main` sont UTF-8 propres (vérifié sur `src/app/api/abonnements/[id]/route.ts`, `src/app/layout.tsx`, `src/lib/locks-exemption.ts`).

## 2) OBSERVE — Conventions API (172 routes, 267 handlers)

### 2.1 Synthèse

- 122/172 fichiers route contiennent `verifierDroit(` ; 117/172 contiennent `validerCorps(`. Les 50 restants sont majoritairement des cas **dérogatoires justifiés** (voir 2.2) ou des handlers délégués.
- Le pattern `return refus` (variable nommée `refus`) est présent dans la quasi-totalité des routes utilisant `verifierDroit` directement ; 3 fichiers utilisaient un nom de variable différent (`refusCommandes`/`refusLignes`/`refusCommande`) → **faux positif du scan**, le refus est bien retourné (vérifié : `src/app/api/store/modules/[slug]/commandes/route.ts`, `src/app/api/store/panier/commander/route.ts`).
- 1 faux positif encodage-like dans le scan API : `public/demandes-amelioration/route.ts` contient le mot `verifierDroit` en commentaire mais applique une auth mixte session/jeton manuelle (dérogation documentée, volontaire).

### 2.2 Dérogations / patterns non-standard (à classer, pas des P0 par défaut)

| Fichier (exemples) | Constat | Classification | Priorité |
|---|---|---|---|
| `src/app/api/auth/login/route.ts`, `src/app/api/auth/logout/route.ts` | Pas de `verifierDroit` (endpoint auth public/pré-session). `login` valide le corps ; `logout` sans corps. | Dérogation légitime (auth). | P3 (documenter le contrat) |
| `src/app/api/health/route.ts` | GET public, aucun secret, pas d'auth. | Dérogation légitime (healthcheck). | — |
| `src/app/api/stripe/webhook/route.ts`, `src/app/api/webhooks/universign/route.ts`, `src/app/api/webhooks/dispatch/route.ts` | Pas de `verifierDroit` session ; sécurité par signature/HMAC/secret. Corps non `validerCorps` standard (webhook payload). | Dérogation légitime (webhook signé). | P2 (vérifier systématiquement signature + idempotence + journal) |
| `src/app/api/public/**/route.ts` (18 handlers listés par le scan) | Utilisent `verifierDroitApiPublique` / débit / auth jeton (pas `verifierDroit` session). | Dérogation légitime (API publique, convention dédiée). | — |
| `src/app/api/moi/documents/route.ts`, `moi/evenements`, `moi/paiements` | Accès scopé artiste (`obtenirSession` + rôle + `artiste_id` propre), pas de droit table-wide. | **Conforme AGENTS.md** (règle artiste). | — |
| `src/app/api/documents/[id]/fichier/route.ts`, `src/app/api/chatter/pieces-jointes/[id]/fichier/route.ts` | Auth session + contrôle d'accès scopé (pas `verifierDroit` table-wide générique). | Dérogation justifiée (téléchargement fichier, contrôle par ressource). | P3 (harmoniser doc/guard) |
| `src/app/api/sav/tickets/route.ts` (+ autres SAV) | Double canal S2S (clé interne `x-cle-interne`) / session RBAC selon présence `clientId`. | Dérogation justifiée (D13 registre↔client). | — |
| `src/app/api/push/abonnement/route.ts`, `push/preferences` | Session requise, schéma zod ; pas `verifierDroit` table-wide. | Dérogation à confirmer (droit implicite « utilisateur connecté sur sa propre ressource »). | P3 |
| `src/app/api/utilisateurs/mentionnables/route.ts` | Session requise, expose uniquement id+nom actifs (hors matrice utilisateurs sensible). | Dérogation documentée en code. | — |
| `src/app/api/chatter/route.ts` (GET/POST) | Protection via helper `lireEtVerifierEntite` (vérifie le droit sur la table de l'entité). | Pattern délégué (OK fonctionnel), non littéral « verifierDroit en 1ère ligne du handler ». | P3 (convention) |
| `src/app/api/cles-api/[id]/route.ts` PATCH/DELETE | `verifierDroit` + clé interne + révocation ; handler délégué `gererRevocation`. | OK fonctionnel ; DELETE sans `supprimerParId` car révocation soft (pas suppression). | — |

### 2.3 Points à corriger (backlog proposé, 1 fichier/agent)

| Fichier:ligne | Constat | Priorité | Correctif proposé (1 ligne) |
|---|---|---:|---|
| `src/app/api/abonnements/[id]/route.ts:116` | `console.log` en route API (données prorata abonnement/id) — bruit/log sensible en prod. | P2 | Remplacer par `console.info` structuré minimal sans montant/id sensible, ou retirer (logger central si présent). |
| `src/app/api/abonnements/[id]/route.ts:115` | `TODO` « créer une écriture comptable / facture d'avoir ou de complément » (dette fonctionnelle connue). | P2 | Tracer en backlog produit/compta (issue) et lier l'id ; garder le TODO ou le remplacer par référence ticket. |
| `src/lib/limiteur-api-publique.test.ts:~472,487,513,515` | 4 U+FFFD (mojibake irrécupérable dans les commentaires). | P2 | Réécrire les 4 commentaires en UTF-8 propre (« Requête POST… sérialisé… annoncé au-delà… l'en-tête… »). |
| Routes DELETE sans `supprimerParId` (7) : `cles-api/[id]`, `communaute/contributions/[id]`, `configuration-initiale/taux-tva/[id]`, `connecteurs-prospection/[canal]`, `documents/[id]`, `push/abonnement`, `utilisateurs/[id]` | Suppression/révocation custom (soft delete, clé composée, ressource utilisateur). | P3 | Confirmer pour chaque route : 204/404/409 cohérents + garde d'accès ; factoriser seulement si sémantique identique. |
| Routes écriture sans `validerCorps` (19, ex. `billets/[id]/annuler`, `contacts/import`, `releves-bancaires/import`, `pages-publiques/upload`, `stripe/webhook`) | Actions sans corps JSON ou multipart/webhook/signature. | P3 | Pour celles avec corps JSON, passer à `validerCorps` ; pour multipart/webhook, documenter explicitement la validation alternative. |
| Handlers délégués (chatter, cles-api, etc.) | `verifierDroit` non détectable en tête du handler exporté (mais présent). | P3 | Convention : soit garder délégation + commentaire normatif, soit wrapper fin `export async function PATCH(){...verifierDroit...; return gerer...}`. |

## 3) OBSERVE — UI / hardcoded colors (résidus)

Scan : **26 fichiers / 120 occurrences** (hex/rgb/hsl hors tokens/tailwind/globals). Les vagues V-MAQ ont éliminé le gros ; résidus concentrés :

| Fichier | Nb | Constat | Priorité | Correctif proposé |
|---|---:|---|---:|---|
| `src/app/vitrine/landing.module.css` | 25 | Palette landing branding codée en dur. | P3 | Acceptable si branding vitrine figé ; sinon mapper vers tokens CSS. |
| `src/app/pilotage/graphiques.tsx` | 13 | Palette chart + couleurs axe/texte hardcodées (`#257de0`…). | P2 | Extraire vers constantes/tokens thème chart (réutilisable, cohérent dark/light). |
| `src/components/banniere-consentement-suivi.tsx` | 9 | Gris/bordures/rgba hardcodés. | P2 | Remplacer par tokens existants (couleurs texte/bordure/overlay). |
| `src/lib/badge-habitue.ts` | 7 | Couleurs badges fidélité hardcodées. | P3 | Centraliser dans palette/tokens métier (avec contraste vérifié). |
| `src/app/**/loading.tsx` (10 fichiers × 3-4) | 34 | Skeletons `#f3f4f6`/etc. dupliqués. | P3 | Factoriser un composant Skeleton/token (duplication). |
| `src/app/layout.tsx:11` | 1 | `themeColor: "#1F2937"`. | P3 | Aligner sur token couleur primaire (meta PWA). |
| `src/app/api/store/commandes/[id]/paiement/route.ts` | (2 faux positifs regex `#332`) | Pas une couleur ; numéro d'arbitrage en commentaire. | — | Aucune action. |
| `data-openreplay-obscured/hidden` | 1 fichier détecté (`isTest` context non pertinent) | Présence confirmée dans le code scanné (signal). | P3 | Vérifier sur les champs sensibles formulaires (mot de passe/token) lors de la passe UI. |

## 4) OBSERVE — Hygiène

### 4.1 TODO / FIXME / HACK / XXX (inventaire complet)

| Fichier:ligne | Marqueur | Texte (origin/main) | Priorité |
|---|---:|---|---:|
| `src/app/api/abonnements/[id]/route.ts:115` | TODO | `créer une écriture comptable / facture d'avoir ou de complément` | P2 |
| `src/app/layout.tsx:33` | TODO | Remplacer par `/brand/logo-midas-vert.png` dès dépôt du binaire `public/brand/` (branding V4.5-B). | P3 |
| `src/app/login/page.tsx:69` | TODO | Remplacer par `<img /brand/logo-midas-vert.png>` dès dépôt du binaire `public/brand/` (branding V4.5-B). | P3 |
| `src/app/vitrine/page.tsx:400` | TODO | Remplacer par `<img /brand/logo-midas-vert.png>` dès dépôt du binaire `public/brand/` (branding V4.5-B). | P3 |
| `src/lib/locks-exemption.ts:115` | TODO (faux positif mot) | JSDoc `@returns \`T-XXX\`...` (le motif `XXX` est un placeholder de doc, pas une tâche). | P3 (ignorable / reformuler) |

**Total : 5 occurrences (4 TODO réels + 1 faux positif documentaire).**

### 4.2 `console.log` (hors tests)

- **77 occurrences** dans 12 fichiers (hors tests). Répartition : scripts/CLI et db/seed majoritaires (attendu pour scripts d'admin/cron : `ack-monitor.ts` 9, `renouveler-abonnements.ts` 11, `purger-donnees-temporaires.ts` 8, `reset-quotas-sav.ts` 6, `fermer-tickets-sav-expirer.ts` 7, `traduire-vitrine.ts` 4, `traduire-interface.ts` 3, `initialiser-plateformes-diffusion.ts` 2, `dispatcher-webhooks.ts` 1, `seed.ts` 5, `creer-administrateur.ts` 2, `creer-editeur.ts` 2, `promouvoir-moderateur-communaute.ts` 1, `seed-demo.ts` 13, `jetons-registre.ts` 2).
- **À traiter en priorité** : `src/app/api/abonnements/[id]/route.ts:116` (console.log en route API runtime, P2). Les autres sont des scripts/seed (P3, acceptable mais pourrait migrer vers logger structuré).

### 4.3 Imports inutilisés / dead code (échantillon)

- **Candidats dead code (aucun import `@/lib/...` trouvé sous `src`)** : `src/lib/sepa.ts` (générateur SEPA pain.001/008, aucune référence) ; `src/lib/devises.ts` (requêtes `tauxChange`, mais `conversion-devises.ts` est le module utilisé/testé ; aucun import de `devises.ts`). **P3** — confirmer par graphe Knip (imports dynamiques/usage hors src) avant suppression.
- **Libs sans test (21)** : `audit.ts`, `chatter-stockage.ts`, `chatter-tables.ts`, `chiffrement.ts`, `cles-api-registre.ts`, `devises.ts`, `documents-stockage.ts`, `email-prospection.ts`, `ged-activation.ts`, `i18n-interface.ts`, `ia/journal.ts`, `ia/mcp-client.ts`, `ia/ollama-client.ts`, `ia/parametres.ts`, `ia/requetes.ts`, `idempotence.ts`, `modeles-questionnaires.ts`, `modules-capacites.ts`, `push.ts`, `sepa.ts`, `stripe.ts`. Priorité tests P2 pour sensibles (`chiffrement.ts`, `idempotence.ts`, `cles-api-registre.ts`) ; P3 pour infra/clients (`stripe.ts`, `push.ts`, `ia/*`).

## 5) ANALYZE — Patterns / clusters

- **Pattern A (positif)** : convention `verifierDroit` + `validerCorps` très majoritaire sur les routes CRUD ; dérogations généralement commentées (webhook, public, S2S, moi/artiste).
- **Pattern B (convention non uniforme, P3)** : deux styles de garde — (1) `verifierDroit` en tête de handler, (2) handler délégué/helper (`chatter`, `cles-api/[id]`, `sav/*`). Fonctionnellement OK, mais rend l'audit automatique moins fiable ; documenter le style accepté.
- **Pattern C (duplication UI, P3)** : couleurs skeleton répétées sur 10 `loading.tsx` + résidus hardcodés charts/badges/bannière.
- **Pattern D (hygène, P2)** : 1 `console.log` en route API + 1 fichier test avec 4 U+FFFD réels (seule corruption encodage du périmètre src).
- **Pattern E (dette dormante, P3)** : 2 libs potentiellement mortes (`sepa.ts`, `devises.ts`) et 21 libs sans test (dont crypto/idempotence).

## 6) Score /100 (indicatif, audit statique)

| Sous-score | Note | Justification |
|---|---:|---|
| Conventions API (auth/validation/erreurs) | 23/25 | `verifierDroit`/`validerCorps` largement appliqués ; dérogations mostly justifiées ; quelques zones à harmoniser (DELETE custom, validerCorps manquant sur actions multipart/webhook). |
| Conventions UI/tokens | 14/20 | Résidus hardcodés limités (26 fichiers/120 occ.) mais concentrés (charts, bannière consentement, skeletons dupliqués). |
| Encodage | 18/20 | 666/667 propres sur motifs scannés ; 1 fichier avec 4 U+FFFD réels (data loss commentaires test). |
| Hygiène (TODO/FIXME/console.log) | 14/15 | 4 TODO réels (dont 3 branding non bloquants) ; 77 console.log majoritairement scripts/seed, 1 en route API. |
| Tests (couverture libs) | 14/15 | 93 tests lib pour 113 libs ; libs récentes nommées couvertes ; 21 libs sans test dont quelques sensibles. |
| Dead code / duplication | 4/5 | 2 candidats dead libs (à confirmer Knip), duplication skeleton/colors. |
| **TOTAL** | **87/100** | Bon niveau global ; pas de P0. Correctifs P2 petits et localisés. |

## 7) VERIFY — vérifications effectuées

- Inventaire exhaustif `src` : 667 fichiers (commande `git ls-files src`).
- Scan automatisé 667/667 blobs `origin/main` (0 erreur de lecture). Résultats JSON temp : `C:\Users\hj\AppData\Local\Temp\opencode\rsi14f1-scan.json`.
- Encodage suspect re-vérifié au niveau bytes (hex) sur `src/lib/limiteur-api-publique.test.ts` → U+FFFD réel confirmé.
- Faux positif console cp1252 confirmé (TODO lisibles en UTF-8 dans blob, affichage corrompu en console).
- Spot-check manuel (git show) : `public/demandes-amelioration/route.ts`, `store/modules/[slug]/commandes/route.ts`, `store/panier/commander/route.ts`, `cles-api/[id]/route.ts`, `chatter/route.ts`, `moi/documents/route.ts`, `documents/[id]/fichier/route.ts`, `utilisateurs/mentionnables/route.ts`, `chatter/pieces-jointes/[id]/fichier/route.ts`, `push/abonnement/route.ts`, `sav/tickets/route.ts`.
- Dead-code candidats vérifiés par `git grep` : `sepa.ts` et `devises.ts` sans import `@/lib/sepa` / `@/lib/devises`.

## 8) Backlog proposé (priorisé, 1 fichier/agent)

1. **P2** `src/lib/limiteur-api-publique.test.ts` — restaurer 4 commentaires UTF-8 (U+FFFD → texte). 
2. **P2** `src/app/api/abonnements/[id]/route.ts` — retirer/structurer `console.log` prorata ; tracer TODO compta en backlog.
3. **P2** `src/components/banniere-consentement-suivi.tsx` + `src/app/pilotage/graphiques.tsx` — remplacer couleurs hardcodées par tokens/palette chart.
4. **P3** factoriser skeleton/loading colors (10 fichiers) vers composant/token partagé.
5. **P3** `src/lib/chiffrement.ts`, `src/lib/idempotence.ts`, `src/lib/cles-api-registre.ts` — ajouter tests unitaires.
6. **P3** confirmer puis supprimer ou câbler `src/lib/sepa.ts` et `src/lib/devises.ts` (dead-code candidats via Knip).
7. **P3** normaliser la convention « handler délégué » (doc + garde visible) pour auditabilité.

## 9) ETA / anomalies (E7)

- **ETA déclaré (mission)** : `[45,80]` min.
- **Temps réel** : ~25-35 min (scan automatisé 667 fichiers + relectures ciblées + rédaction). **Écart** : sous la borne basse (scan scripté efficace ; pas de blocage).
- **Anomalies** : (a) scan API heuristique a produit des faux positifs sur handlers délégués / noms de variable `refus*` / match commentaire `verifierDroit` — corrigés par relecture ciblée ; (b) PowerShell redirection a produit un JSON UTF-16LE (contourné) ; (c) rendu console cp1252 a simulé de la corruption sur des TODO UTF-8 propres (faux positifs écartés, conforme avertissement mission). Aucune dégradation >10 min, aucun correctif code appliqué.
