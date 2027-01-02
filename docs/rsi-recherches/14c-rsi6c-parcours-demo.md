# 14c — RSI 6c (recherche) : parcours démo utilisateurs de bout en bout

**Date** : 2027-01-02  
**Auteur** : agent `ui-next` (mission RSI EXTRA-DEEP 6c, lecture seule code / écriture limitée à ce doc + findings)  
**Périmètre** : étayer l'audit « parcours démo » (zéro erreur au déploiement de la démo, granularité extra fine) — démo sans clés réelles, headers sécurité (CSP/HSTS/XFO) en contexte HTTP/local, widget iframe embarqué.

---

## Axe 1 — Démo sans clés réelles / dégradation gracieuse (Stripe, services optionnels)

### Question
Comment une application SaaS doit-elle se comporter en environnement de démo quand les clés API réelles (paiement, email, traduction) sont absentes ? Quels pièges UX évitent les erreurs bloquantes au clic ?

### Sources (3–5)

1. **Stripe — Best practices for managing secret API keys**  
   https://docs.stripe.com/keys-best-practices  
   *Pertinence* : bonnes pratiques clés (env vars, pas de clés en dur, rotation, séparation test/live). Rappelle que les clés absentes/invalides doivent être traitées comme une erreur d'authentification contrôlée, pas une fuite ni un crash.

2. **Stripe — API keys (erreurs d'authentification / clé absente ou invalide)**  
   https://stripe.com/docs/development/dashboard/manage-api-keys  
   *Pertinence* : documente le comportement attendu quand une requête est faite sans clé ou avec une clé invalide/expirée (erreurs d'authentification / requête invalide) — côté serveur, cela doit être intercepté et rendu en message utilisateur propre.

3. **Stripe — Go-live checklist**  
   https://docs.stripe.com/get-started/checklist/go-live  
   *Pertinence* : distingue explicitement environnement de test/sandbox et production ; confirme la nécessité de ne pas exposer de clés live en dev/démo et de valider les flux en mode test avant mise en production.

4. **Stripe (blog dev) — Avoiding test mode tangles with Stripe Sandboxes**  
   https://stripe.dev/blog/avoiding-test-mode-tangles-with-stripe-sandboxes  
   *Pertinence* : montre qu'une requête sans clé/avec mauvaise clé renvoie une erreur ; renforce le besoin d'un chemin « non configuré » explicite plutôt qu'un appel aveugle.

5. **Stripe — API key management (risques & gestion)**  
   https://stripe.com/resources/more/api-key-management  
   *Pertinence* : cadrage risque (exposition, indisponibilité) et principe de ne jamais bloquer le développement sur une clé live ; utile pour justifier un mode démo « paiement désactivé proprement ».

### Synthèse
- **Jamais de clé réelle en démo/dev** : les clés vivent en variables d'environnement, séparées test/live. Une démo doit fonctionner avec des clés de test ou **sans clés du tout** (Stripe docs / go-live checklist).
- **Dégradation gracieuse obligatoire** : quand la clé est absente, le serveur doit **refuser proprement** (erreur explicite « paiement non configuré », code 4xx/503) plutôt que lever une exception non gérée ou tenter un appel Stripe qui échoue en erreur opaque. C'est le cœur du risque démo « clic = crash ».
- **UX côté client** : le bouton d'action paiement doit soit être masqué/désactivé avec explication, soit afficher le message d'erreur renvoyé par l'API de façon lisible (pas de stack trace, pas de silence). Un retour JSON `{error}` clair et un affichage `role="alert"` suffisent pour une démo.
- **Ne pas confondre « non configuré » et « échec réseau »** : le mode « sans clés » est un état attendu en démo ; il doit être distingué d'une panne Stripe réelle (logs côté serveur, message utilisateur neutre).
- **Conséquence pour MidasERP** : les endpoints checkout doivent court-circuiter sur `stripeConfigure() === false` (503/erreur lisible) et les formulaires doivent afficher ce message sans planter — ce que l'audit doit vérifier parcours par parcours.

---

## Axe 2 — CSP / HSTS en déploiement HTTP local ou démo sans TLS

### Question
Quels pièges les en-têtes `Strict-Transport-Security` (HSTS) et `Content-Security-Policy` posent-ils sur une démo servie en HTTP (localhost ou VPS sans TLS) ? Comment éviter de casser l'accès local ?

### Sources (3–5)

1. **Barrion — Security Headers Guide (HSTS, CSP, Best Practices)**  
   https://barrion.io/blog/security-headers-guide  
   *Pertinence* : met en garde explicitement contre l'activation de HSTS avec un long `max-age` (voire `preload`) en environnement local : le navigateur refuse ensuite de charger `http://localhost` pendant la durée configurée. Recommande de garder `max-age` court en dev.

2. **Metabureau — Why Localhost Redirects to HTTPS: The HSTS Trap**  
   https://metabureau.com.au/blog/localhost-redirects-to-https-hsts  
   *Pertinence* : explique le piège HSTS en local ; souligne qu'un navigateur n'accepte/stocker HSTS que s'il est reçu **over HTTPS** (et jamais stocké pour une IP). Nuance cruciale pour une démo HTTP sur IP/VPS.

3. **Safeguard.sh — HTTP Security Headers Hardening Guide (CSP, HSTS, XFO)**  
   https://safeguard.sh/resources/blog/http-security-headers-hardening-guide  
   *Pertinence* : guide de durcissement ; rappelle de déployer HSTS progressivement (max-age court → long → preload) et de ne l'activer que quand HTTPS est réellement fiable de bout en bout.

4. **GeneratorLabs — HSTS: How It Works and How to Deploy It Safely**  
   https://generatorlabs.com/blog/hsts-explained  
   *Pertinence* : décrit le mécanisme (le navigateur mémorise et force HTTPS) et le risque de verrouillage (« lock users out ») si HTTPS n'est pas prêt — à transposer au contexte démo.

5. **Mertozen — HSTS Preload / security headers (note localhost)**  
   https://mertozen.com/en/blog/aspnet-core-security-header-nonce-csp-hsts-preload-coop-coep-reporting  
   *Pertinence* : note pratique qu'en test local le comportement HSTS/localhost est souvent mal interprété (localhost exclu selon contexte) ; confirme qu'il faut raisonner par environnement.

### Synthèse
- **HSTS n'est honoré que sur HTTPS** : un en-tête `Strict-Transport-Security` reçu en HTTP est ignoré par les navigateurs (Metabureau, pratique courante). Donc une démo servie en pur HTTP sur une IP n'est **pas cassée** par la simple présence du header. Le vrai danger survient si le même host a déjà été visité en HTTPS avec HSTS long/preload, ou si on passe ensuite derrière TLS.
- **Risque de verrouillage (prod/dev confondus)** : avec `max-age=31536000; includeSubDomains; preload` (valeur « prod »), un navigateur qui a vu le header en HTTPS refusera le HTTP pour toute la durée (Barrion, GeneratorLabs). Pour une démo HTTP sans TLS, c'est une bombe à retardement si l'URL/host est réutilisé.
- **Recommandation démo** : ne pas émettre HSTS en environnement non-TLS, ou le limiter à un `max-age` très court ; à défaut, documenter que la démo doit être en HTTPS. Un profil « dev/démo HTTP » sans HSTS est plus sûr.
- **CSP en démo** : une CSP trop stricte casse les ressources légitimes (scripts inline requis par Next, fonts/data, éventuel CDN/Grafana embarqué). Inversement `unsafe-inline`/`unsafe-eval` est fonctionnel mais affaiblit la protection — compromis acceptable en démo, à signaler. Les directives à vérifier : `script-src`, `connect-src ('self' suffit pour fetch API same-origin)`, `img-src data: blob:` (uploads/previews), `frame-ancestors`.
- **Conséquence pour MidasERP** : vérifier (1) si HSTS est émis inconditionnellement (y compris sur démo HTTP), (2) si la CSP bloque des ressources réelles (Next inline, jsQR, images), (3) si la règle de correspondance des headers couvre bien `/` (root) ou laisse des trous.

---

## Axe 3 — Widget iframe embarqué : headers (XFO / frame-ancestors) et intégration

### Question
Comment embarquer un widget en iframe de façon sûre sans casser l'intégration cliente ? Quelles règles d'en-têtes (`X-Frame-Options`, CSP `frame-ancestors`) et quels pièges de démo ?

### Sources (3–5)

1. **MDN — CSP `frame-ancestors` directive**  
   https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/frame-ancestors  
   *Pertinence* : référence normative. `frame-ancestors 'none'` bloque tout embedding ; `'self'` limite au même origin ; une liste d'origines autorise des sites partenaires. Remplace `X-Frame-Options` pour les navigateurs modernes.

2. **MDN — Clickjacking (défense)**  
   https://developer.mozilla.org/en-US/docs/Web/Security/Attacks/Clickjacking  
   *Pertinence* : recommande d'envoyer `frame-ancestors` ET `X-Frame-Options` en défense en profondeur (anciens navigateurs) ; explique le compromis sécurité/intégrabilité.

3. **CentralCSP — frame-ancestors: copy-ready values**  
   https://centralcsp.com/en/docs/web-security/policies/content-security-policy/directives/frame-ancestors  
   *Pertinence* : valeurs prêtes à l'emploi (none/self/liste). Rappelle que `frame-ancestors *` autorise tout le monde (ouvert, nécessaire pour un widget public embedable, mais à assumer).

4. **Safeguard.sh — frame-ancestors vs X-Frame-Options**  
   https://safeguard.sh/resources/blog/frame-ancestors-vs-x-frame-options  
   *Pertinence* : tableau de décision ; `X-Frame-Options` ne permet ni liste d'origines ni wildcard, donc pour un widget « embeddable par n'importe quel site client » on ne peut PAS s'appuyer sur XFO seul — il faut `frame-ancestors *` (ou une liste) côté CSP.

5. **Raghav Bang (Medium) — Iframe Protection: Why It Matters & How to Secure Your Web App**  
   https://raghavbang.medium.com/iframe-protection-why-it-matters-how-to-secure-your-web-app-7e8c2a742eac  
   *Pertinence* : vulgarisation du duo XFO/CSP et des erreurs courantes (bloquer involontairement son propre widget, ou au contraire laisser tout ouvert sans le vouloir).

### Synthèse
- **Règle d'or** : les pages applicatives sensibles doivent être `frame-ancestors 'none'` (+ `X-Frame-Options: DENY`) ; **seule** la route widget à embarquer doit assouplir `frame-ancestors` (à `*` pour un widget public multi-clients, ou à une liste d'origines connues).
- **XFO ne suffit pas pour un widget ouvert** : `X-Frame-Options` ne supporte pas le wildcard ni une liste multi-origines (ALLOW-FROM obsolète). Pour un widget intégrable par des sites tiers variés, la bonne solution est CSP `frame-ancestors *` (ou liste) ; XFO doit alors être **absent** (ou SAMEORIGIN serait incohérent) sur cette route. Les anciens navigateurs sans CSP resteraient bloquables par XFO mais au prix de l'impossibilité d'embed — compromis à documenter.
- **Défense en profondeur** : envoyer les deux en-têtes sur les routes non-embedables (MidasERP le fait) ; sur la route widget, n'envoyer que la CSP permissive d'embed + ne PAS envoyer `X-Frame-Options: DENY`.
- **Pièges démo/intégration** : (a) le matcher d'en-têtes doit réellement exclure `/widget` du bloc DENY, sinon le widget est refusé dans l'iframe ; (b) le widget doit fonctionner sans auth et sans dépendance à une ressource bloquée par CSP ; (c) les liens internes du widget doivent s'ouvrir en `_blank` (sinon navigation dans l'iframe) ; (d) le widget doit dégrader proprement si la DB est vide/indisponible.
- **Conséquence pour MidasERP** : vérifier l'exclusion `/widget` du header global, la présence de `frame-ancestors *` sur `/widget`, l'absence de XFO DENY sur `/widget`, et le bon fonctionnement du rendu (données vides, liens target=_blank, assets/CSS).

---

## Conclusion transverse (impact audit 6c)

| Axe | Risque principal pour la démo | Attendu |
|---|---|---|
| Sans clés (Stripe/DeepL/registre) | Clic paiement = erreur bloquante / crash | Court-circuit « non configuré » (503/JSON clair) + message UI ; aucune exception non gérée |
| HSTS sur HTTP | Verrouillage HTTPS (si jamais vu en HTTPS) / confusion | Pas de HSTS en HTTP démo, ou max-age court ; documenter le prérequis HTTPS |
| CSP | Blocage ressources légitimes (scripts Next, images data/blob) | CSP cohérente avec les assets réels ; `connect-src 'self'` ; pas de blocage fetch same-origin |
| Widget iframe | Refus d'embed ou fuite de headers | `frame-ancestors *` uniquement sur `/widget`, XFO DENY ailleurs, pas sur `/widget` |

*Sources consultées le 2027-01-02 (résultats de recherche web). Les URLs Stripe/MDN/CentralCSP/Safeguard sont des références primaires/stables ; les articles de blog servent d'étayage pratique.*