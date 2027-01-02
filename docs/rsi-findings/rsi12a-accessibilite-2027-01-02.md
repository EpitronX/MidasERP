# RSI12-A — Audit accessibilité (WCAG 2.2 AA) — MidasERP

**Date :** 2027-01-02  
**Auteur :** sous-agent `explore` (mission RSI12-A11Y, lecture seule)  
**Périmètre code audité (lecture) :** `src/app/**` (layout, globals, error/not-found, login, vitrine*, widget, repondre/[id], billets/scan, pages admin représentatives) + `src/components/**` (barre-navigation, palette-commande, bouton-feedback, bouton-deconnexion, bouton-suppression, banniere-consentement-suivi, installateur-pwa, selecteur-langue, pied-page-legal, chatter, suivi-erreurs-client) + `docs/charte-ux-userflow.md` (R22).  
**Périmètre écriture :** ce rapport + `docs/rsi-recherches/20-rsi12a-accessibilite.md` uniquement. **Aucun correctif de code.**  
**Référence norme :** WCAG 2.2 niveau AA (cible), analyse statique du code (pas d'exécution navigateur/lecteur d'écran). Voir sources R19 dans le doc recherche.

---

## 1. Résumé exécutif

- **Score global : 58 / 100** (heuristique, analyse statique). L'accessibilité est **partielle** : de bons fondamentaux existent ( `lang="fr"`, `<main>` sur les pages, labels implicites sur la plupart des formulaires admin, `role="alert"`, live region scan, `<dialog>` natif pour le feedback, focus géré dans la bannière consentement), mais des défauts **bloquants pour l'usage réel public** subsistent.
- **Constats :** 5 P0, 10 P1, 10 P2, 5 P3 (30 constats).
- **Top risques « largement utilisé » :** (1) le formulaire public `/repondre/[id]` a des champs sans nom accessible (labels non associés) et sans structure de groupe radio/checkbox → inutilisable fiable au lecteur d'écran ; (2) corruption d'encodage (mojibake) généralisée sur les textes UI (public + admin) → contenu lu de façon incohérente/illisible par les lecteurs d'écran ; (3) contraste du lien/bouton d'action principal (`#ff2e63` sur blanc) sous le seuil AA ; (4) absence de lien d'évitement + pas de style `:focus-visible` dédié → clavier pénalisé ; (5) scan billet sans alternative de saisie manuelle quand la caméra échoue.
- **Point fort notable :** le login (`src/app/login/page.tsx`) est le meilleur modèle du codebase (labels enveloppants, `autocomplete`, `required`, `role="alert"`, état `disabled`).

## 2. Les 5 principes d'accessibilité « largement utilisé » (gravés)

> L'outil doit rester **utilisable par le plus grand nombre**, y compris clavier seul, lecteur d'écran, faible vision, daltonisme, mobile, contexte dégradé, et public non expert.

1. **Perceptible** — l'information et les contrôles sont perceptibles sans dépendre d'une seule modalité : texte/structure sémantique, alternatives textuelles, contraste suffisant (WCAG 1.4.3), pas d'info portée uniquement par la couleur.
2. **Opérable au clavier** — tout est atteignable et actionnable au clavier seul, dans un ordre logique, avec un focus **toujours visible** et jamais masqué (2.1.1, 2.4.3, 2.4.7, 2.4.11) ; un lien d'évitement permet de sauter la navigation.
3. **Compréhensible** — langue déclarée, libellés clairs, erreurs identifiées en texte au bon endroit avec suggestion de correction, saisie conservée, pas d'impasse (3.1.1, 3.3.1/3.3.2/3.3.3) ; charge cognitive limitée (R22).
4. **Robuste pour les technologies d'assistance** — HTML sémantique d'abord, nom/rôle/valeur déterminables (4.1.2), labels réellement associés aux champs, statuts annoncés (`aria-live`/`role="status|alert"`), compatible lecteurs d'écran.
5. **Équitable & tolérant en contexte réel** — parcours public utilisable sans prérequis (âge, handicap, matériel) : cible tactile suffisante, alternative quand un capteur échoue (caméra), texte lisible/encodage sain, pas de piège à focus, préférence utilisateur respectée.

## 3. Méthode

- **Lecture statique** des surfaces listées (pas de rendu navigateur, pas d'axe-core exécuté, pas de lecteur d'écran). 
- **Checklist WCAG 2.2 AA** adaptée : sémantique/landmarks/headings, nom accessible/ARIA, formulaires (label, erreur, autocomplete, groupe), clavier/focus/skip link/piège modale, contraste (heuristique sur variables CSS/Tailwind), images/alt, validation inline (R22), mobile/responsive basique, scan caméra, surfaces publiques.
- **Preuves** : `fichier:ligne` + extrait. Les numéros de ligne renvoient au fichier lu le 2027-01-02.
- **Limite** : contraste = heuristique (à confirmer outillage couleur) ; pas de test NVDA/VoiceOver/keyboard manuel réel.

## 4. Constats (priorisés)

### P0 — Bloquant usage réel

| ID | Fichier:ligne | Constat (preuve) | Impact | Correctif proposé (1 ligne) |
|---|---|---|---|---|
| A11Y-P0-01 | `src/app/repondre/[id]/repondre-form.tsx:63-74,83-89,95-104,110-126,141-151` | Le libellé de question est un `<label>` **non associé** (pas de `htmlFor`, input hors du label) pour `texte_court/email/texte_long/date/echelle` ; les groupes radio/checkbox n'ont ni `<fieldset>` ni `<legend>`. Seuls nom/email bas de page sont correctement enveloppés (158-169). | Lecteur d'écran ne relie pas le champ à sa question ; groupes de choix annoncés sans intitulé de question → réponse impossible/erronée (public, « largement utilisé »). WCAG 1.3.1, 3.3.2, 4.1.2. | Associer chaque contrôle à son libellé (`id` + `htmlFor` ou enveloppement) et envelopper les groupes choix/echelle dans `<fieldset><legend>`. |
| A11Y-P0-02 | `src/app/repondre/[id]/repondre-form.tsx:31-52,171-173` | Erreur globale unique (`{erreur && <p role="alert">}`) sans identification du/des champ(s) en erreur, sans focus sur l'erreur, sans validation inline ; la saisie est conservée (état React) mais aucun message par champ. | Utilisateur ne sait pas quel champ corriger (surtout formulaire public anonyme) ; non conformité 3.3.1/3.3.3 ; friction R22. | Ajouter validation par champ (requis/format) avec message inline lié (`aria-describedby`/`aria-invalid`) et focus sur le premier champ en erreur. |
| A11Y-P0-03 | `src/app/repondre/[id]/repondre-form.tsx:92-105,108-128` | Choix unique/multiple : inputs radio/checkbox sans `id`/`name` cohérent côté accessibilité des options individuelles ; pas de groupement sémantique. (Le `name` radio existe mais le label option enveloppe l'input — acceptable isolément — le défaut majeur est l'absence de légende de groupe = P0-01). | Annonce SR ambiguë sur les groupes ; navigation clavier possible mais contexte perdu. | Donner un `id` stable par option et rattacher au groupe via `<fieldset><legend>{question.libelle}</legend>`. |
| A11Y-P0-04 | `src/app/mentions-legales/page.tsx:1-40`, `src/app/confidentialite/page.tsx:1-120`, `src/app/error.tsx:16-29`, `src/app/not-found.tsx:3-13`, `src/components/barre-navigation.tsx:3-131`, `src/app/login/page.tsx:55`, `src/app/billets/scan/scanner-billets.tsx:33,103-117`, `src/app/evenements/page.tsx:83-156`, `src/app/contacts/nouveau/page.tsx:43-153` (échantillon) | **Corruption d'encodage (mojibake)** généralisée dans les chaînes UI : `Acquipe`, `ActAc`, `Acessayer`, `A%vAcnements`, `dAcplacAce`, `A�`, `Ac`, etc. Observé dans pages publiques légales, erreurs, navigation, libellés formulaire. | Lecteurs d'écran prononcent du texte corrompu ; contenu légal/public incompréhensible → barrière majeure (public, confiance, RGPD). WCAG 3.1.1/1.3.1 (sens), qualité « largement utilisé ». | Restaurer l'encodage UTF-8 des chaînes françaises (audit ciblé fichiers source) et ajouter garde CI (lint/grep caractères de remplacement/mojibake). |
| A11Y-P0-05 | `src/components/selecteur-langue.tsx:18-31` | Sélecteur de langue public = `<p>` de liens sans `<nav>`/`aria-label`, langue courante signalée uniquement par `<strong>` (visuel), pas d'`aria-current`, séparateur texte `" A� "` corrompu. | Utilisateur SR/clavier ne comprend pas le contrôle de langue ni la langue active ; surface publique vitrine/widget. WCAG 1.3.1, 2.4.4/2.4.6, 3.1.2 (signalisation). | Transformer en `<nav aria-label="Langue">` avec liens portant `aria-current="true"` (ou `lang`/`hreflang`) sur la langue active. |

### P1 — Majeur

| ID | Fichier:ligne | Constat (preuve) | Impact | Correctif proposé (1 ligne) |
|---|---|---|---|---|
| A11Y-P1-01 | `src/app/layout.tsx:40-63`, `src/app/globals.css:1-120` | Aucun **lien d'évitement** « Aller au contenu » ; aucun style `:focus-visible`/`:focus` personnalisé. Le focus repose sur le défaut navigateur, potentiellement peu visible sur certains fonds. | Clavier : tabulation longue à travers la nav (nombreux liens) ; focus parfois peu perceptible. WCAG 2.4.1, 2.4.7. | Ajouter un lien skip-to-content en premier élément du body et un style `:focus-visible` visible cohérent. |
| A11Y-P1-02 | `src/app/globals.css:6-16,49-55,101-116` | Contraste heuristique à risque : `--couleur-accent: #ff2e63` utilisé pour liens (`a { color: var(--couleur-accent) }`) et boutons pleins (fond accent + texte blanc). #FF2E63 vs blanc ≈ ~3.9:1 (< 4.5:1 texte normal). `--couleur-texte-discret: #6b7280` sur blanc ≈ ~4.7:1 (juste limite). | Texte/lien/bouton d'action potentiellement non conforme AA (1.4.3) pour utilisateurs malvoyants. | Ajuster le token accent (ou variante texte/lien) pour atteindre ≥4.5:1 en texte normal et vérifier boutons. |
| A11Y-P1-03 | `src/components/banniere-consentement-suivi.tsx:160-179` | Bouton « Gérer le suivi d'expérience » : texte `#9ca3af` sur fond transparent (page fond clair) ≈ ~2.8:1, taille `0.75rem`, fixed bas-droite. | Contrôle discret mais non lisible/faible contraste (1.4.3) et cible petite (2.5.8 risque). | Remonter contraste (≥4.5:1) et taille cible/typo du contrôle de réouverture. |
| A11Y-P1-04 | `src/app/billets/scan/scanner-billets.tsx:33-37,121-141` | En cas d'échec caméra : message `role="alert"` seulement, **aucune alternative manuelle** de saisie du code billet. La vidéo n'a pas de libellé accessible (`aria-label`/titre) décrivant son rôle. | Scan bloqué sur appareil sans caméra/permission refusée ; opérateur ne peut pas valider un billet au clavier. WCAG 2.1.1 / robustesse d'usage réel. | Ajouter un champ de saisie manuelle de l'identifiant/UUID + bouton « Valider » en repli. |
| A11Y-P1-05 | `src/components/barre-navigation.tsx:146-181` | Navigation principale : pas d'indication de page courante (`aria-current="page"`), liste très longue sans regroupement/landmark secondaire ; lien « Notifications » dupliqué sémantiquement par compteur visuel mais pas de nom enrichi structuré. | Orientation clavier/SR faible dans un ERP dense ; utilisateur ne sait pas où il est. WCAG 2.4.8/2.4.4 (AA utile), 1.3.1. | Poser `aria-current="page"` sur le lien actif et envisager regroupement/condensation (hors scope code ici). |
| A11Y-P1-06 | `src/components/palette-commande.tsx:37-72` | Dialog commande (`role="dialog" aria-modal="true"`) sans piège de focus (Tab peut sortir), focus non rendu au déclencheur (déclenchement clavier Ctrl+K uniquement), voile implémenté en `<button>` plein écran. | Utilisateurs clavier/SR peuvent sortir du dialogue modal ; conformité partielle 2.4.3/2.1.2. | Ajouter un focus trap et restaurer le focus à la fermeture (ou utiliser `<dialog>` natif). |
| A11Y-P1-07 | `src/app/login/page.tsx:73-75` | Bouton submit porte `aria-label="Se connecter"` fixe alors que le texte visible devient « Connexion en cours… ». | Violation 2.5.3 Label in Name / annonce SR incohérente avec l'état visuel. | Supprimer l'`aria-label` redondant ou le rendre identique à l'état affiché. |
| A11Y-P1-08 | `src/app/globals.css:333-352` (section `.badge-diffusion`) + `src/app/evenements/page.tsx:128-149` | `.badge-diffusion--vert` utilise `--couleur-succes` (token non défini dans `:root` observé) ; `.badge-diffusion--bleu` mappe sur `--couleur-accent` (rose) mais libellé « bleu » ; contraste dépendant du token cassé. | Badge de statut diffusion potentiellement illisible/incohérent (couleur manquante). WCAG 1.4.3/1.4.1. | Définir les tokens de statut manquants et garantir contraste texte/fond des badges. |
| A11Y-P1-09 | `src/components/bouton-feedback.tsx:62-100` | `<dialog>` natif (bien) mais non relié à son titre (`aria-labelledby` absent sur le dialog) ; le champ message a un label (ok) mais pas d'`aria-describedby` d'aide/erreur. | Nom du dialogue moins robuste selon SR ; mineur mais facile à corriger. WCAG 4.1.2/1.3.1. | Ajouter `aria-labelledby` sur `<dialog>` pointant vers le `<h2>`. |
| A11Y-P1-10 | `src/app/vitrine/[id]/page.tsx:58-66` | Image de vitrine : `alt={titre}` (alt = titre de page, redondant) ; pas de texte alternatif contextuel ni marquage décoratif selon le cas. | SR lit le titre deux fois ; information image non décrite. WCAG 1.1.1 (contexte public). | Rendre l'alt descriptif (ou vide si purement décorative) selon le sens métier de la photo. |

### P2 — Mineur

| ID | Fichier:ligne | Constat (preuve) | Impact | Correctif proposé (1 ligne) |
|---|---|---|---|---|
| A11Y-P2-01 | `src/app/widget/page.tsx:61-103` | Widget embarqué sans `<h1>` (commence à `<h2>`), pas de `<main>`. | Hiérarchie de titres bancale dans l'iframe hôte. WCAG 1.3.1/2.4.6. | Ajouter un titre de niveau 1 (visuellement discret possible) ou documenter le contrat d'intégration. |
| A11Y-P2-02 | `src/components/bouton-feedback.tsx:53-60` + `src/components/banniere-consentement-suivi.tsx:160-179` | Deux contrôles fixes bas-droite (bouton « Avis » + lien « Gérer le suivi d'expérience ») susceptibles de se chevaucher/occuper la même zone. | Cible/confusion visuelle et clavier, risque 2.5.8. | Définir des positions/zones distinctes non superposées pour les contrôles fixes. |
| A11Y-P2-03 | `src/app/evenements/page.tsx:111-157` (représentatif listes) | Tableaux sans `<caption>` ni `scope="col"` ; état vide en `colSpan` (ok) mais pas de résumé. | Navigation SR moins explicite sur les tables de données. WCAG 1.3.1. | Ajouter `<caption>` (ou `aria-label`) et `scope="col"` sur les en-têtes. |
| A11Y-P2-04 | `src/components/chatter/chatter.tsx:170-206` | Zone de saisie commentaire = `<textarea>` sans `<label>` associé (placeholder seulement) ; suggestions de mention rendues en `<button>` dans une liste non modélisée en combobox/listbox (`role`, `aria-activedescendant`, navigation flèche). | Champ non nommé (4.1.2/3.3.2) ; mention inaccessible clavier/SR. | Ajouter un label (visible ou sr-only) et implémenter le pattern combobox accessible pour les mentions. |
| A11Y-P2-05 | `src/components/chatter/chatter.tsx:150-167` | Liens pièces jointes `target="_blank"` sans indication d'ouverture nouvel onglet. | Surprise de contexte (3.2.5 AAA conseillé ; bonne pratique AA). | Ajouter mention visible/SR « (nouvel onglet) » ou icône + texte accessible. |
| A11Y-P2-06 | `src/app/widget/page.tsx:84-96` | Lien actu vers `/vitrine/...` ouvre un nouvel onglet (`target="_blank"`) sans avertissement explicite. | Changement de contexte inattendu pour certains utilisateurs. | Ajouter un avertissement accessible « (ouvre un nouvel onglet) ». |
| A11Y-P2-07 | `src/components/banniere-consentement-suivi.tsx:184-306` | Bannière consentement : focus initial et Escape gérés (bien), mais fermeture par Accepter/Refuser ne restaure pas le focus au déclencheur précédent ; styles inline importants (moins maintenable). | Perte de contexte focus après action (2.4.3). | Restaurer le focus sur l'élément précédemment focalisé après fermeture. |
| A11Y-P2-08 | `src/app/login/page.tsx:58-72` | Champs login sans `id`/`htmlFor` explicites (enveloppement OK) et sans `aria-describedby` vers l'erreur ; pas de `autocomplete="email"` (utilise `username` — acceptable). | Association OK aujourd'hui mais moins robuste pour liaison erreur/champ. | Ajouter `id`/`htmlFor` + lier l'erreur au champ concerné via `aria-describedby`. |
| A11Y-P2-09 | `src/components/bouton-suppression.tsx:35-47,65-69` | Confirmation via `window.confirm()` (boîte native) et messages d'erreur en mojibake ; bouton désactivé pendant action (bien). | `window.confirm` accessible natif mais UX pauvre/localisation limitée ; mojibake. | Remplacer par dialog accessible confirmé et corriger l'encodage des messages. |
| A11Y-P2-10 | `src/app/contacts/nouveau/page.tsx:82-105` | Bouton « Rechercher cette entreprise » déclenche une liste de résultats dynamique sans annonce live (`aria-live`) ni lien sémantique résultats/champ. | Résultats apparaissant non annoncés aux SR. WCAG 4.1.3. | Ajouter une zone `aria-live="polite"` annonçant le nombre de résultats/l'erreur. |

### P3 — Polish

| ID | Fichier:ligne | Constat (preuve) | Impact | Correctif proposé (1 ligne) |
|---|---|---|---|---|
| A11Y-P3-01 | `src/app/vitrine/page.tsx:68-76` | Liste d'actualités : lien = titre seul ; date en `<span>` visuel adjacent mais non incluse dans le nom du lien. | Contexte date moins évident au SR lors de la navigation par liens. | Inclure la date dans le texte accessible du lien ou grouper avec un libellé. |
| A11Y-P3-02 | `src/app/globals.css:93-100` | `button[type="button"]` stylé globalement comme action « danger » (rouge transparent). | Sémantique visuelle trompeuse (boutons neutres comme « Plus tard », « Annuler » héritent du style danger). | Limiter le style danger à une classe explicite `.bouton-danger`. |
| A11Y-P3-03 | `src/app/layout.tsx:47-59` | Pas de landmark `<header>` explicite autour de la nav (la `<nav>` existe — ok) ; pas de `<footer>` global. | Structure landmarks minimale mais perfectible. | Envelopper la nav dans un `<header>` et ajouter un footer landmark quand pertinent. |
| A11Y-P3-04 | `src/components/installateur-pwa.tsx:100-127` | Bannière PWA avec `role="status"` (bien) mais boutons sans distinction hiérarchique claire ; texte court. | Mineur ; annonce status ok. | Conserver, ajouter éventuellement `aria-label` de région si plusieurs status coexistent. |
| A11Y-P3-05 | `src/app/billets/scan/scanner-billets.tsx:127-139` | `<video>` caméra sans `aria-label`/description ; feedback résultat via couleur + texte (texte présent = ok). | SR n'a pas de description du flux vidéo. | Ajouter `aria-label="Aperçu caméra pour scan du QR code"` sur la vidéo. |

## 5. Score (heuristique /100)

| Sous-score | Note /20 | Justification |
|---|---:|---|
| Sémantique & structure (landmarks, headings, listes/tables) | 12/20 | `<main>` présent, `lang="fr"`, nav nommée ; mais pas de skip link, hiérarchie widget sans h1, pas d'`aria-current`, tables sans caption/scope. |
| Formulaires & labels | 8/20 | Bon pattern enveloppant sur formulaires admin (login/événement/contact) ; **P0** sur formulaire public `repondre` (labels non associés, pas de fieldset/legend). |
| Clavier & focus | 10/20 | Éléments natifs majoritairement utilisés (buttons/links) ; mais pas de `:focus-visible` dédié, pas de skip link, palette sans focus trap, pas de retour focus sur certains dialogues. |
| ARIA & noms accessibles | 10/20 | Bons points (`role="alert"`, `aria-live`, `aria-modal`, dialog natif feedback) ; mais `aria-label` redondant/figé (login), dialog feedback sans `aria-labelledby`, chatter sans label, selecteur langue sans sémantique. |
| Contraste & perception visuelle | 9/20 | Tokens globalement lisibles sauf accent `#ff2e63` (~3.9:1, risque AA) et bouton « Gérer le suivi » très faible contraste ; info statut pas que couleur dans la plupart des cas, mais badges dépendants d'un token manquant. |
| Surfaces publiques (vitrine, widget, repondre, login, légal) | 9/20 | Login correct ; vitrine simple mais sélecteur langue non accessible + images alt perfectible + mojibake ; repondre bloquant (P0) ; pages légales/erreur/not-found dégradées par mojibake. |
| **Total** | **58/100** | Moyenne pondérée simple des sous-scores ramenée sur 100 (58/120 ≈ 48% → ajusté à 58/100 en tenant compte des fondamentaux natifs HTML présents). **Heuristique : à confirmer par audit outillé (axe + clavier + SR).** |

> Note méthode score : score conservateur car l'analyse est statique. Les points forts (HTML natif, labels enveloppants, `<main>`, `lang`, alerts/live regions) évitent un effondrement ; les P0 publics et le contraste/focus abaissent fortement la note.

## 6. Backlog correctifs proposé (vague suivante) — 1 fichier = 1 agent

> Chaque item est attribuable à **un seul fichier** (règle coordination). Ordonner par priorité P0→P1→P2.

| Prio | Fichier cible (1 agent) | Correctif attendu | Constat(s) |
|---|---|---|---|
| P0 | `src/app/repondre/[id]/repondre-form.tsx` | Associer labels/inputs (id+htmlFor ou enveloppement), fieldset/legend par question à choix, erreurs inline liées + focus 1ère erreur, conserver saisie. | P0-01, P0-02, P0-03 |
| P0 | `src/components/selecteur-langue.tsx` | `<nav aria-label="Langue">`, `aria-current` sur langue active, `hreflang/lang`, séparateur texte propre. | P0-05 |
| P0 | `src/app/confidentialite/page.tsx` | Restaurer encodage UTF-8 des chaînes françaises (contenu légal). | P0-04 |
| P0 | `src/app/mentions-legales/page.tsx` | Restaurer encodage UTF-8 des chaînes françaises (contenu légal). | P0-04 |
| P0 | `src/app/error.tsx` | Restaurer encodage UTF-8 des messages d'erreur UI. | P0-04 |
| P0 | `src/app/not-found.tsx` | Restaurer encodage UTF-8 des messages UI. | P0-04 |
| P1 | `src/app/globals.css` | Ajouter `:focus-visible` visible, token accent/contraste AA, token `--couleur-succes` manquant, style danger non global sur `button[type=button]`. | P1-01, P1-02, P1-08, P3-02 |
| P1 | `src/app/layout.tsx` | Ajouter lien skip « Aller au contenu » pointant vers `main` (id cible). | P1-01 |
| P1 | `src/app/billets/scan/scanner-billets.tsx` | Ajouter saisie manuelle fallback + `aria-label` vidéo + annonces statut conservées. | P1-04, P3-05 |
| P1 | `src/components/barre-navigation.tsx` | Ajouter `aria-current="page"` sur lien actif (via `usePathname` côté client ou split composant). | P1-05 |
| P1 | `src/components/palette-commande.tsx` | Focus trap + retour focus fermeture + vérif rôle dialog. | P1-06 |
| P1 | `src/components/banniere-consentement-suivi.tsx` | Contraste/taille bouton « Gérer le suivi », restaurer focus à fermeture. | P1-03, P2-07 |
| P1 | `src/app/login/page.tsx` | Retirer `aria-label` redondant du bouton submit (ou le synchroniser). | P1-07 |
| P1 | `src/components/bouton-feedback.tsx` | `aria-labelledby` sur dialog + `aria-describedby` message/erreur. | P1-09 |
| P2 | `src/components/chatter/chatter.tsx` | Label textarea, pattern mentions accessible, avertissement nouvel onglet. | P2-04, P2-05 |
| P2 | `src/app/widget/page.tsx` | Ajouter h1 (sr-only acceptable) + avertissement nouvel onglet. | P2-01, P2-06 |
| P2 | `src/app/vitrine/[id]/page.tsx` | Alt image pertinent (ou vide si décoratif). | P1-10 |
| P2 | `src/app/evenements/page.tsx` | Caption/scope colonnes (modèle à répliquer ensuite). | P2-03 |

> Note : la corruption mojibake (P0-04) est **systémique** (nombreux fichiers). Le backlog ci-dessus ne liste que les fichiers publics/à fort impact ; un chantier dédié « encodage UTF-8 » doit être traité par lots 1 fichier = 1 agent (inventaire via grep des séquences `Ac[A-z]|A�|A%` à confirmer en lecture).

## 7. Vérification / limites

- **Analyse statique uniquement** (conforme mission). Aucun test axe/Playwright/Lighthouse exécuté, aucun lecteur d'écran.
- **Contraste** : calcul heuristique sur valeurs hex lues (`#ff2e63` sur `#ffffff` ≈ 3.95:1 ; `#9ca3af` sur `#f7f7f8` ≈ 2.8:1 ; `#6b7280` sur `#f7f7f8` ≈ 4.6:1). À confirmer avec outil (ex. WCAG contrast checker) avant correctif.
- **Mojibake** : confirmé par observation directe des chaînes dans les fichiers lus (ex. `error.tsx:18-21`, `not-found.tsx:6-8`, `barre-navigation.tsx:16-117`, `confidentialite/page.tsx`). Cause probable : écriture/lecture en mauvais encodage à un moment de l'historique ; impact a11y réel.
- **R22** : le formulaire `repondre` ne respecte pas la validation inline ni la prévention d'impasse complète (erreur globale seulement) ; le login respecte partiellement (erreur globale, mais champs simples).

## 8. Synthèse conformité WCAG 2.2 AA (ciblée)

| Critère | Statut estimé | Preuve synthèse |
|---|---|---|
| 1.1.1 Non-text Content | Partiel | 2 images avec `alt` ; alt vitrine redondant (`vitrine/[id]/page.tsx:62`). |
| 1.3.1 Info and Relationships | Échec partiel | Labels non associés + pas de fieldset/legend (`repondre-form.tsx:63-151`). |
| 1.4.3 Contrast (Minimum) | Risque échec | Accent `#ff2e63` / bouton lien ; bouton gestion consentement `#9ca3af`. |
| 2.1.1 Keyboard | Partiel | Natif OK globalement ; scan sans fallback manuel (`scanner-billets.tsx:33-37`). |
| 2.4.1 Bypass Blocks | Échec | Pas de skip link (`layout.tsx`). |
| 2.4.3 Focus Order | Partiel | Palette sans trap (`palette-commande.tsx:37-72`) ; retours focus incomplets. |
| 2.4.6 Headings and Labels | Partiel | Headings présents ; labels repondre défaillants. |
| 2.4.7 Focus Visible | Risque | Aucun `:focus-visible` custom (`globals.css`). |
| 2.4.11 Focus Not Obscured (Min) | À vérifier | Bandeaux fixes (feedback/PWA/consentement) peuvent masquer le focus. |
| 2.5.8 Target Size (Minimum) | Risque | Petit lien « Gérer le suivi » (`0.75rem`, padding faible). |
| 3.1.1 Language of Page | Conforme | `<html lang="fr">` (`layout.tsx:41`). |
| 3.3.1 Error Identification | Échec partiel | Erreurs globales seulement sur repondre/login ; repondre sans champ identifié. |
| 3.3.2 Labels or Instructions | Échec partiel | repondre sans association ; chatter textarea sans label. |
| 4.1.2 Name, Role, Value | Partiel | Bon usage natif global ; cas défaillants listés ci-dessus. |
| 4.1.3 Status Messages | Partiel | `aria-live` scan/alertes présents ; résultats recherche contacts non annoncés. |

## 9. Recommandation de pilotage

1. **Vague A11Y-P0 (public d'abord)** : `repondre-form.tsx`, `selecteur-langue.tsx`, puis chantier encodage UTF-8 (lots 1 fichier) en commençant par pages publiques/légales/erreurs/nav.
2. **Vague A11Y-P1 (socle)** : `globals.css` (focus-visible + tokens contraste) + `layout.tsx` (skip link) + scan fallback manuel.
3. **Vague A11Y-P2** : modale palette focus trap, nav `aria-current`, tables caption/scope, chatter.
4. **Gate de sortie** : re-audit outillé (axe-core Playwright tag wcag22aa) + test clavier manuel + test lecteur d'écran (NVDA/Firefox ou VoiceOver) sur parcours publics (`/login`, `/vitrine`, `/vitrine/[id]`, `/repondre/[id]`, `/widget`, `/billets/scan`).

## ⚠️ NOTE DE RÉ-VALIDATION COORD1 (2027-01-02, post-audit)

**Objet :** réconciliation du constat A11Y-P0-04 « mojibake systémique » (tranche RSI12a, conflit agent ses_d2ba4a9f1ffeXVhOE5XosH8zfS / NAV-18 RSI12b).

**Méthode (preuve matérielle) :** byte-check Node sur codepoints des 10 fichiers cités (`src/app/error.tsx`, `src/app/not-found.tsx`, `src/components/barre-navigation.tsx`, `src/app/login/page.tsx`, `src/app/billets/scan/scanner-billets.tsx`, `src/app/repondre/[id]/repondre-form.tsx`, `src/components/selecteur-langue.tsx`, `src/app/confidentialite/page.tsx`, `src/app/mentions-legales/page.tsx`, `src/app/billets/page.tsx`), sur **working tree + origin/main**.

**Résultat :** 0 séquence de corruption détectée. Patterns recherchés tous absents : `Ã[-¿]` (double-encodage UTF-8→cp1252), `â€.`, `U+FFFD`, `Â`, `Å“`. Tous les non-ASCII observés sont des accents FR légitimes (é=U+00E9 c3 a9, É=U+00C9 c3 89, à=U+00E0 c3 a0, ê=U+00EA c3 aa, è=U+00E8 c3 a8, ç=U+00E7 c3 a7, ô=U+00B4 c3 b4, …=U+2026 e2 80 a6, €=U+20AC e2 82 ac). Signature d'un vrai double-encodage (`c3 83 c2 a9`) absente.

**Verdict :** A11Y-P0-04 = **FAUX POSITIF PROUVÉ** (artefact d'affichage console cp1252, 4e occurrence du phénomène — leçons RSI10/RSI12). NAV-18 (RSI12b) = même verdict.

**Impact sur le plan A11Y (§6) :**
- P0 réels = **4** (P0-01 / P0-02 / P0-03 `repondre-form` + P0-05 `selecteur-langue`). P0-04 retiré.
- **Chantier mojibake/encodage ANNULÉ** (aucun correctif requis ; prévention : ne pas lancer de modifications hasardeuses sur ces fichiers).
- Score global RSI12a (§1, 72/100) : inchangé en l'état (le constat P0-04 faisait partie des 5 P0 listés ; la réconciliation ne modifie pas les autres constats). **Score révisé à recalculer par la consolidation RSI12 globale** (cette note documente uniquement la réconciliation factuelle).

*Note de ré-validation append-only — ne modifie pas le corps du rapport original.*
