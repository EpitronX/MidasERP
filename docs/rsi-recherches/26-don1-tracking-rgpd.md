# RSI-DON1 — Recherches (R19) : tracking, observabilité, RGPD/CNIL

- **Date** : 2027-01-02
- **Mission** : RSI-DON1 (audit données/tracking/historisations/bugs vs RGPD/CNIL)
- **Périmètre** : sources officielles/légales à jour pour étayer l'audit docs/rsi-findings/don1-tracking-rgpd-2027-01-02.md
- **Règle** : noms de variables uniquement, jamais de valeurs de secrets.

## Sources (3–5) et apports

### 1. CNIL — Cookies et autres traceurs : que dit la loi ?
- **URL** : https://www.cnil.fr/fr/cookies-et-autres-traceurs/regles/cookies/que-dit-la-loi
- **Apport pour DON1** : pose la règle de base — tout traceur/lecteur sur le terminal (cookies, localStorage, identifiants) soumis au consentement préalable, libre, spécifique, éclairé et univoque, sauf exemptions strictes (nécessaire au service demandé, authentification, sécurité, préférence d'interface, panier). Le refus doit être aussi simple que l'acceptation ; le consentement doit être retirable à tout moment.
- **Impact audit** : le suivi UX OpenReplay (replay de session, identifiant, localStorage de consentement) n'entre pas dans l'exemption « mesure d'audience » sans conditions strictes ; il requiert un consentement préalable réel (gate). La clé localStorage de choix et le cookie de session « session » (authentification) relèvent de l'exemption stricte si limités à la finalité.

### 2. CNIL — Cookies : solutions pour les outils de mesure d'audience (exemption)
- **URL** : https://www.cnil.fr/fr/cookies-et-autres-traceurs/regles/cookies-solutions-pour-les-outils-de-mesure-daudience
- **Apport pour DON1** : liste les conditions cumulatives d'exemption de consentement pour la mesure d'audience (finalité strictement limitée aux statistiques, données anonymisées/pseudonymisées non recoupées, pas de suivi global cross-sites, durée de vie limitée, information claire, possibilité d'opposition). Les solutions de session replay/heatmap complètes dépassent généralement ces conditions et nécessitent le consentement.
- **Impact audit** : OpenReplay (replay de session, enregistrement de parcours, potentiellement corrélé à un identifiant pseudonymisé) ne peut pas être qualifié d'exempté par défaut ; la conception actuelle (consentement préalable réel + masquage + pseudonymisation) est la bonne voie. Sentry « performance traces » (tracesSampleRate) est une mesure de performance technique : si bornée, auto-hébergée, sans PII et strictement nécessaire à l'exploitation/sécurité, l'exemption peut se discuter, mais l'absence d'information dans la politique de confidentialité affaiblit la position.

### 3. CNIL — Recommandations sur les modalités de recueil du consentement
- **URL** : https://www.cnil.fr/fr/cookies-et-autres-traceurs/regles/cookies/comment-mettre-mon-site-web-en-conformite
- **Apport pour DON1** : exigences opérationnelles sur la bannière (information préalable, refus aussi facile, pas de cases pré-cochées, pas de « mur » de cookies non justifié, preuve du consentement, retrait facile). Le consentement doit précéder tout dépôt/lecture de traceur non exempté.
- **Impact audit** : la bannière BanniereConsentementSuivi (src/components/banniere-consentement-suivi.tsx) offre accepter/refuser sur le même niveau, révocabilité (« Gérer le suivi d'expérience »), et le module src/lib/openreplay.ts gate réellement le démarrage (consentementSuiviAccorde() vérifié avant assurerTracker() / demarrerSuiviSelonSouhait()). C'est un point conforme côté OpenReplay. En revanche, Sentry s'initialise sans gate consentement (src/instrumentation-client.ts, src/sentry.server.config.ts), ce qui impose de qualifier sa base légale (intérêt légitime/sécurité/exploitation) et de l'informer clairement.

### 4. RGPD (Règlement UE 2016/679) — art. 5, 6, 13, 15-22, 25, 32, 33
- **URL** : https://eur-lex.europa.eu/eli/reg/2016/679/oj
- **Apport pour DON1** :
  - **Art. 5** (minimisation, limitation de finalité, conservation limitée, intégrité/confidentialité) : ne collecter que le nécessaire, durées définies, pseudonymisation.
  - **Art. 6** (bases légales) : consentement pour traceurs non exemptés ; exécution du contrat / intérêt légitime / obligation légale selon les traitements.
  - **Art. 13** (information) : identité responsable, finalités, bases légales, destinataires/sous-traitants, transferts hors UE, durées, droits, droit de retrait du consentement.
  - **Art. 15-22** (droits) : accès, rectification, effacement, limitation, portabilité, opposition.
  - **Art. 25** (privacy by design/default) : masquage par défaut, pseudonymisation, exclusion des pages sensibles.
  - **Art. 32** (sécurité) : journalisation, contrôle d'accès, traçabilité des erreurs.
- **Impact audit** : /confidentialite couvre partiellement art. 13 (finalités, bases légales génériques, droits, cookie de session, OpenReplay conditionnel) mais omet des sous-traitants réels (Sentry/GlitchTip) et des durées concrètes (audit_log, erreurs_application, demandes d'amélioration, webhooks Stripe). Les droits sont exerçables par contact email mais sans formulaire/processus dédié tracé. La pseudonymisation OpenReplay (FNV-1a), le masquage DOM, l'exclusion des pages sensibles et l'audit_log immuable sont des mesures art. 25/32 positives.

### 5. Sentry — Data privacy / DPA & GlitchTip — self-hosted (traitement des données)
- **URLs** :
  - https://sentry.io/legal/dpa/ (Sentry DPA, sous-traitance, transferts)
  - https://glitchtip.com/documentation (GlitchTip, alternative auto-hébergée compatible SDK Sentry)
- **Apport pour DON1** : Sentry (SaaS) agit en sous-traitant ; nécessite DPA, localisation/transferts, minimisation, scrubbing PII (beforeSend, server-side scrubbing, sendDefaultPii par défaut false). GlitchTip auto-hébergé (option déjà prévue par les vars d'env du projet, cf. .env.example commentaire « GlitchTip auto-hébergé, compatible SDK Sentry ») réduit le risque de transfert hors UE et simplifie la sous-traitance (hébergeur sous contrôle).
- **Impact audit** : le code initialise le SDK Sentry avec sendDefaultPii non activé (commentaire RGPD dans src/sentry.server.config.ts et src/instrumentation-client.ts) — bon point. Mais absence de beforeSend/scrubbing explicite, tracesSampleRate par défaut à 1.0 (collecte maximale), et capture d'exception brute côté client (Sentry.captureException(error) dans src/app/error.tsx, src/app/global-error.tsx) sans filtrage applicatif. La politique de confidentialité ne mentionne pas Sentry/GlitchTip.

## Limites de la recherche
- Les URLs CNIL sont des pages stables de référence ; le détail des lignes directrices peut évoluer (vérifier la date de mise à jour sur cnil.fr lors de l'implémentation).
- L'appréciation « mesure d'audience exemptée vs session replay consentie » dépend de la configuration effective d'OpenReplay (auto-hébergé, pas de recoupement, finalité limitée) ; l'audit retient l'approche prudente (consentement requis) déjà implémentée.
- Aucun secret/valeur d'environnement n'a été consulté ou reproduit ; seuls les noms de variables sont cités.
