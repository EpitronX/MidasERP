# 18 ? RSI10 re-validation finale d?mo (recherche R19)

- **Date** : 2027-01-02
- **Mission** : RSI10 ? re-validation finale ? d?mo z?ro erreur ? (lecture contre origin/main, HEAD 8ab6c39f)
- **Auteur** : agent general (RSI10)
- **R?gle** : R19 (recherche en ligne obligatoire, 2-3 sources, URLs cit?es)

## Axe 1 ? Ordonnancement d?marrage / healthchecks Docker Compose (fiabilit? d?mo)

**Question** : comment garantir qu'une stack d?mo (db ? migrations ? app/seed) d?marre de fa?on d?terministe sans race condition ?

**Sources (officielles)** :
1. Docker Docs ? *Control startup and shutdown order in Compose*  
   URL: https://docs.docker.com/compose/how-tos/startup-order/  
   Apports utilis?s : `depends_on` seul ne suffit pas ; il faut `condition: service_healthy` (DB) et `condition: service_completed_successfully` (migrations one-shot). Les healthchecks doivent refl?ter la vraie disponibilit? (pas seulement ? process started ?). Recommande d'impl?menter la r?silience c?t? app aussi, mais pour une d?mo locale la condition Compose est le garde-fou pragmatique.
2. Docker Docs ? *Dockerfile reference ? HEALTHCHECK*  
   URL: https://docs.docker.com/reference/dockerfile/#healthcheck  
   Apports utilis?s : un healthcheck doit ?tre l?ger, d?terministe, avec `interval`/`timeout`/`retries`/`start_period` adapt?s ; la commande doit tester la d?pendance r?elle (ex. `pg_isready` pour Postgres, endpoint HTTP pour l'app).

**D?cision/contr?le RSI10** : v?rifier sur origin que `docker-compose.demo.yml` encha?ne `db (healthy) -> migrate (completed_successfully) -> app/seed-demo/cron` et que les healthchecks existent (db: pg_isready, app: fetch /api/health). Confirm? sur origin (lignes db healthcheck + depends_on conditionnels).

## Axe 2 ? Configuration d'environnement ? z?ro secret / d?mo ? (d?gradation silencieuse)

**Question** : comment ?viter qu'un environnement d?mo sans cl?s tierces casse au boot tout en restant s?r en prod ?

**Sources** :
3. The Twelve-Factor App ? *III. Config*  
   URL: https://12factor.net/config  
   Apports utilis?s : la config varie par d?ploiement et doit ?tre inject?e par l'environnement ; les valeurs par d?faut cod?es en dur sont ? proscrire. Pour une d?mo, les ? placeholders ? ne doivent pas ?tre confondus avec une vraie config : ils doivent ?tre trait?s comme absents (fail-safe) plut?t que comme des secrets valides.
4. Docker Docs ? *Best practices for working with environment variables in Docker Compose*  
   URL: https://docs.docker.com/compose/how-tos/environment-variables/best-practices/  
   Apports utilis?s : s?parer les secrets r?els des fichiers d'exemple ; ne jamais committer de secrets ; utiliser des valeurs ?videntes/non fonctionnelles pour les exemples et documenter le comportement attendu quand elles manquent.

**D?cision/contr?le RSI10** : le correctif `fe55d4b8` normalise les sentinelles (`demo_placeholder`, `changez-moi`, etc.) en `undefined` dans `src/lib/env.ts` (d?gradation silencieuse) ET `docker-compose.demo.yml` vide les variables optionnelles non n?cessaires. V?rifi? sur origin : `estSentinelleEnv`/`normaliserValeurEnv` pr?sents, compose demo met `MINIO_ENDPOINT=""`, `VAPID_*=""`, etc. Les sentinelles restantes (`demo_placeholder`) sont neutralis?es au runtime ? pas de faux ? configur? ?.

## Axe 3 ? Checklist production-readiness / environnement de d?mo SaaS

**Question** : quels contr?les minimaux avant d'exposer une d?mo ? z?ro erreur ? (parcours cr?dible, pas de crash visible) ?

**Source** :
5. Microsoft Azure Architecture Center ? *Deployment environments* (guidance environnements de d?ploiement/dev/test/staging)  
   URL: https://learn.microsoft.com/en-us/azure/architecture/guide/devops/deployment-environments  
   Apports utilis?s : un environnement de d?mo/staging doit ?tre reproductible, isol?, avec donn?es de d?monstration contr?l?es, et des garde-fous emp?chant les effets de bord prod (pas de vrais paiements/mails). Les pr?requis (TLS, DNS, secrets) doivent ?tre explicites ; les fonctionnalit?s non configur?es doivent ?chouer proprement.

**D?cision/contr?le RSI10** : appliquer une checklist ? d?mo z?ro erreur ? = (a) boot stack d?terministe, (b) seed idempotent + comptes connus, (c) aucun crash sur modules optionnels sans cl?s, (d) parcours critique navigable (login, CRUD, vitrine), (e) paiements sans cl?s = refus propre 4xx/5xx JSON explicite (pas de stack trace), (f) scan cam?ra : pr?requis HTTPS/localhost document?, (g) 404/500 FR brand?es. Verdict consign? dans le rapport RSI10.

## Synth?se (r?gles r?utilisables)

- **R-DEMO-1 (ordre)** : toute stack d?mo Compose doit utiliser `service_healthy`/`service_completed_successfully` (source 1) + healthchecks r?els (source 2).
- **R-DEMO-2 (config)** : un placeholder/sentinelle doit ?tre normalis? ? ? absent ? au runtime ; jamais trait? comme valeur active (sources 3,4). En prod, rejet au boot si secret critique invalide.
- **R-DEMO-3 (d?mo s?re)** : donn?es seed d?terministes, garde anti-prod, modules externes en d?gradation silencieuse/refus explicite, pr?requis navigateur (HTTPS cam?ra) document?s (source 5).

## Limites de la recherche

- Sources 1,2,4,5 sont des documentations officielles (Docker, Microsoft) ; source 3 est la m?thodologie de r?f?rence 12-Factor. Pas de benchmark propri?taire.
- Les URLs ont ?t? s?lectionn?es comme r?f?rences stables/canoniques ; la revalidation r?seau en environnement restreint peut varier, mais ce sont les r?f?rences normatives du domaine.
