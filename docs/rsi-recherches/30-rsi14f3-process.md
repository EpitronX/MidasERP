# RSI14-F3 — Recherches (R19) : CI/CD, audit infra, RGPD privacy-by-design automation

**Date** : 2027-01-02  
**Auteur** : sous-agent audit (RSI 14-F3, passe 3/3)  
**Base auditée** : `origin/main` @ `5aa0193e0eac72f974629088ed23e96bb401548a`  
**Périmètre** : sources appuyant les constats CI/CD, Docker/infra, RGPD/privacy-by-design (volet VERIFY/R19).

## 1. CI/CD best practices (pipeline, supply chain, reproductibilité)

- **NIST SP 800-218 (SSDF) v1.1** — *Secure Software Development Framework* (pratiques PO/PS/PW/RV : revue, tests automatisés, protection du pipeline, gestion des dépendances).  
  URL : https://csrc.nist.gov/pubs/sp/800/218/final
- **CISA/NSA — « Defending Continuous Integration/Continuous Delivery (CI/CD) Environments »** (juin 2023) — recommandations : principe du moindre privilège sur les runners/secrets, séparation build/deploy, épinglage des actions/deps, audit des artefacts, protection des branches.  
  URL : https://www.cisa.gov/resources-tools/resources/defending-continuous-integrationcontinuous-delivery-cicd-environments
- **OWASP CI/CD Security Cheat Sheet** — risques pipeline (permissions excessives, secrets, dépendances non épinglées, absence de contrôles sur les artefacts).  
  URL : https://cheatsheetseries.owasp.org/cheatsheets/CI_CD_Security_Cheat_Sheet.html

**Apports au rapport** : justifie les constats sur permissions workflow par défaut, absence de deploy automatisé signé/gaté, épinglage partiel des actions par tag majeur (v4/v6) vs SHA, et intérêt du cache npm (déjà présent) + audit dépendances (déjà présent en CI).

## 2. Infrastructure / Docker audit (configuration, secrets, hygiène)

- **CIS Docker Benchmark** (Center for Internet Security) — contrôles : image minimale/non-root, secrets hors images/compose committé, healthchecks, moindre privilège, séparation réseaux, journalisation.  
  URL : https://www.cisecurity.org/benchmark/docker
- **OWASP Docker Security Cheat Sheet** — bonnes pratiques build/runtime (USER non-root, ne pas embarquer de secrets, pinning base images digests, scan vuln).  
  URL : https://cheatsheetseries.owasp.org/cheatsheets/Docker_Security_Cheat_Sheet.html
- **Dockerfile / Compose reference (healthcheck, secrets, interpolation .env)** — référence comportementale pour valider l'interprétation des statuts `service_completed_successfully`/`service_healthy` et l'interpolation `${VAR:-}`.  
  URLs : https://docs.docker.com/reference/dockerfile/ · https://docs.docker.com/compose/how-tos/environment-variables/variable-interpolation/

**Apports au rapport** : conforte les constats positifs (USER nextjs, healthchecks, réseau demo isolé, interpolation .env avec défauts sûrs) et les points d'attention (tags d'image `postgres:17-alpine`/`node:22-alpine` non épinglés par digest, secrets démo en clair mais explicitement non-prod, absence de `docker-compose.monitoring.yml` malgré mention).

## 3. RGPD / Privacy by Design & by default (automatisation, minimisation, rétention)

- **RGPD art. 25 (Protection des données dès la conception et par défaut)** — minimisation, pseudonymisation, durée de conservation limitée, intégrité/confidentialité par défaut.  
  URL (texte consolidé EUR-Lex) : https://eur-lex.europa.eu/eli/reg/2016/679/oj
- **EDPB Guidelines 4/2019 on Article 25 Data Protection by Design and by Default** — critères opérationnels (état de l'art, coût, nature/portée/finalités, risques) ; valeur des mesures techniques automatisées (purge planifiée, masquage par défaut, configuration par défaut minimisée).  
  URL : https://www.edpb.europa.eu/our-work-tools/our-documents/guidelines/guidelines-42019-article-25-data-protection-design-and_en
- **CNIL — La protection des données dès la conception** (privacy by design) — recommandations pratiques : minimisation à la collecte, durées de conservation définies, automatisation des purges, documentation des bases légales.  
  URL : https://www.cnil.fr/fr/respecter-les-droits-des-personnes

**Apports au rapport** : étaye les constats RGPD (purge webhooks 180j automatisée = point positif ; audit_log sans purge auto = décision opérateur à tracer ; défaut Sentry traces 0.1 dans le code vs 1.0 en .env.example/compose = incohérence de minimisation par défaut ; métriques d'adoption agrégées mais non mentionnées explicitement dans /confidentialite = écart de transparence à statuer).

## Limites

- Vérification statique uniquement (lecture `git show origin/main`, API GitHub, lecture locale des fichiers). Aucune exécution CI/Docker/runtime, aucun scan dynamique.
- Les URLs ci-dessus sont des références canoniques (NIST/CISA/OWASP/CIS/EUR-Lex/EDPB/CNIL) ; elles n'ont pas été re-téléchargées en profondeur dans cette passe, mais leur pertinence est directe pour les 5 volets.
