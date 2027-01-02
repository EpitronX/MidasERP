# RSI6a — Recherche R19 : infra de déploiement / containers (2027-01-02)

Mission : étayer l'audit extra-deep « Infra de déploiement démo » (Dockerfile, docker-compose demo/prod/monitoring, scripts, runbooks). Sources consultées via recherche web (2025-2026) + docs officielles.

## Axe 1 — Next.js `output: "standalone"` : copie `.next/static` + `public` + HOSTNAME/PORT (pitfalls)

1. **Docker Docs — Containerize a Next.js application** (officiel) — https://docs.docker.com/guides/nextjs  
   Montre le pattern canonique : copier `public`, puis `.next/standalone`, puis `.next/static` dans l'image runner, `ENV HOSTNAME="0.0.0.0"`, `USER node`, `CMD ["node","server.js"]`.
2. **Next.js docs — Deploying / standalone template** (officiel) — https://nextjs.org/docs/app/getting-started/deploying et exemple `vercel/next.js/examples/with-docker/Dockerfile` (https://github.com/vercel/next.js/blob/canary/examples/with-docker/Dockerfile)  
   Confirme que le mode standalone trace les dépendances serveur mais n'embarque pas `public` ni `.next/static` automatiquement dans le bon emplacement.
3. **Whoooop Ltd — “Next.js Standalone Output: What server.js Leaves Out”** (2026-11-26) — https://whoooop.co.uk/blog/nextjs-standalone-output  
   Démonstration mesurée : HTML 200 mais CSS/asset 404 juste après build standalone si `public`/`.next/static` non copiés ; la copie des deux dossiers corrige.
4. **Alexandru Talnaci — “Next.js Self-Hosting With Docker and Standalone Output”** (2026-12-29) — https://r0neko.me/blog/nextjs-self-hosting-docker-standalone  
   Checklist runtime : copier les 3 artefacts (`.next/standalone`, `.next/static`, `public`), `HOSTNAME=0.0.0.0`, `PORT=3000`, user non-root, HEALTHCHECK, `NEXT_PUBLIC_*` figés au build.
5. **Ataloose — “Next.jsのoutput: 'standalone'で足りなくなるもの…”** (2026-12-18) — https://atalooseend-blog.com/next-js%E3%81%AEoutput-standalone%E3%81%A7%E8%B6%B3%E3%82%8A%E3%81%AA%E3%81%8F%E3%81%AA%E3%82%8B%E3%82%82%E3%81%AEpublic%E3%80%81-next-static%E3%80%81hostname%E3%80%82next-start%E3%81%A8  
   Cas réel : sans `HOSTNAME=0.0.0.0`, `server.js` écoute sur le hostname conteneur (ID) → `localhost/127.0.0.1` peut échouer depuis l'intérieur (healthcheck).

**Synthèse (1 phrase) :** Un build Next.js standalone sert le HTML mais renvoie 404 sur CSS/JS/images si `.next/static` et `public` ne sont pas copiés à côté de `server.js`, et peut casser les healthchecks localhost si `HOSTNAME=0.0.0.0` n'est pas forcé (le serveur s'attache au hostname conteneur).

## Axe 2 — Docker Compose : `depends_on` / healthcheck / ordre migration → app (patterns 2025-2026)

1. **Docker Docs — Control startup and shutdown order in Compose** (officiel) — https://docs.docker.com/compose/how-tos/startup-order  
   Référence : `depends_on` court = ordre de démarrage seulement ; pour l'attente réelle utiliser `condition: service_healthy` (avec `healthcheck`) ou `condition: service_completed_successfully` (one-shot).
2. **Docker Docs — Workload specification / depends_on** (officiel) — https://docs.docker.com/reference/compose-file/workload-spec (section depends_on)  
   Spécifie les 3 conditions (`service_started`, `service_healthy`, `service_completed_successfully`) et le comportement de création/suppression.
3. **The Midfold — “Docker Compose depends_on Healthcheck: Wait for PostgreSQL”** (2026-12-28) — https://themidfold.blog/en/tech/devops/docker-compose-depends-on-healthcheck  
   Pattern migration : migrations dans un service one-shot, app dépend de la migration via `service_completed_successfully` ; le healthcheck doit être sur la dépendance (DB), pas sur l'app.
4. **Chris Eugene Rodriguez — “Wait for Compose migrations to finish first”** (2026-12-03) — https://chriseugenerodriguez.com/blog/wait-for-compose-migrations-to-finish-first  
   Distingue “processus démarré” vs “processus terminé avec code 0” : pour une migration, seul `service_completed_successfully` garantit que le schéma est appliqué avant l'app.
5. **Jitsumi / Upshard / Nuvits (guides concordants, 2026)** — https://jitsumi.com/posts/docker-compose-depends-on-healthcheck-service-healthy , https://upshard.com/roadmaps/docker/startup-order-depends-on-and-health-checks , https://nuvits.net/en/blog/docker-compose-healthcheck-depends-on-service-healthy  
   Rappellent les pièges : `pg_isready` = prêt à accepter des connexions (pas “schéma migré”), `start_period`/`start_interval` utiles, et un healthcheck doit exister sur le service ciblé par `service_healthy`.

**Synthèse (1 phrase) :** Pour une démo fiable, la DB doit être `service_healthy` (pg_isready), la migration doit être un one-shot dont l'app dépend via `service_completed_successfully`, et l'app ne doit démarrer qu'après migration réussie — `depends_on` court seul ne garantit ni readiness ni fin de migration.

## Axe 3 — Prometheus / Grafana / Alertmanager en Docker Compose : provisioning & erreurs de démarrage (gotchas)

1. **Grafana docs / pratiques provisioning (synthèse) — provisioning fichiers** — https://grafana.com/docs/grafana/latest/administration/provisioning/ (référence) + exemple Bytearium https://bytearium.com/en/guides/homelab-monitoring-prometheus-grafana (2026)  
   Les datasources/dashboards sont provisionnés depuis `/etc/grafana/provisioning/...` ; une datasource provisionnée est non éditable (`editable: false`) et une erreur de chemin/YAML casse le chargement silencieusement côté UI.
2. **Prometheus alerting config** — https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/ et https://prometheus.io/docs/alerting/latest/configuration/  
   Alertmanager ne supporte pas l'expansion d'env `${VAR}` dans `alertmanager.yml` (sauf via templating/outil externe) ; des placeholders non résolus rendent la config invalide ou routent vers des endpoints morts.
3. **DeployLark — “Grafana and Prometheus in Docker: Fix Permission Denied”** (2026-10-28) — https://deploylark.com/posts/grafana-prometheus-docker-permission-denied  
   Pièges concrets : uid Grafana 472 / Prometheus nobody, `localhost` dans un conteneur ≠ autre conteneur (utiliser le nom de service), monter le dossier de config Prometheus et non un seul fichier fragile selon cas.
4. **kuryzhev.cloud — “Prometheus and Grafana Docker Compose Setup That Sticks”** (2026-09-15) — https://kuryzhev.cloud/2026/09/15/prometheus-and-grafana-docker-compose-setup-that-sticks  
   `depends_on: service_healthy` ne garantit pas qu'un provisioning Grafana réussit ; les vraies causes sont YAML malformé ou mauvais chemin de montage (vérifier logs Grafana).
5. **Ajay Autade / fivenines / VECDC guides (2026)** — https://ajayautade.com/blog/prometheus-grafana-docker-compose-alerts , https://fivenines.io/blog/how-to-build-a-complete-monitoring-stack-with-docker-compose , https://vecdc.com/en/blog/prometheus-grafana-setup-vps-kubernetes-monitoring.html  
   Bonnes pratiques : ne pas exposer les ports exporters inutilement, éviter `version:` obsolète, provisionner dashboards/datasources par fichiers, ne pas mettre de secrets en clair, et s'assurer que les targets scrappées existent réellement sur le réseau Docker.

**Synthèse (1 phrase) :** Une stack monitoring “zéro-config” échoue le plus souvent sur des détails de provisioning (mauvais chemin de montage dashboard/datasource, UID volumes, config Alertmanager avec placeholders `${...}` non substitués, targets Prometheus injoignables ou inexistantes) plutôt que sur les images elles-mêmes.

---

*Note méthodo : les sources 2025-2026 ont été privilégiées ; les docs officielles Docker/Prometheus/Grafana/Next.js servent de référence normative. Aucune modification de code/config effectuée (audit lecture seule).*