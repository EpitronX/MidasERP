# 33 — PERF-1 : optimisation & performance (recherche en ligne)

**Date** : 2027-01-02  
**Auteur** : sous-agent `opencode/iceman-free` (PERF-1, audit statique)  
**Périmètre** : sources R19 pour l'audit `docs/rsi-findings/perf1-optimisation-2027-01-02.md` (MidasERP v1.1.0, aucune stack live).

## 1. Core Web Vitals 2026 — seuils LCP / INP / CLS

Sources primaires (Google / web.dev, références canoniques) :

1. **web.dev — Defining the Core Web Vitals thresholds** (Bryan McQuade, Barry Pollard ; publié 2020-05-21, mis à jour 2025-05-07). URL : https://web.dev/articles/defining-core-web-vitals-thresholds  
   - Seuils (75e percentile, toutes visites page/site, mobile + desktop même seuil) : **LCP** bon ≤ 2500 ms / pauvre > 4000 ms ; **INP** bon ≤ 200 ms / pauvre > 500 ms ; **CLS** bon ≤ 0.1 / pauvre > 0.25.  
   - Méthodologie : percentile 75 choisi pour représenter la majorité des visites sans sur-pondérer les outliers ; seuils non segmentés par device (l'atteignabilité mobile pilote les cibles).  
   - CLS : seuil 0.1 retenu (plutôt que 0.05) pour équilibrer qualité et atteignabilité (ex. embeds tiers).

2. **web.dev — Web Vitals** (Philip Walton ; publié 2020-05-04, mis à jour 2024-10-31). URL : https://web.dev/articles/vitals  
   - Confirme le jeu Core Web Vitals courant (LCP, INP, CLS), tous **Stable**, cadence de changement ≤ 1/an, évaluation au 75e percentile segmenté mobile/desktop.  
   - Cibles : LCP ≤ 2.5 s ; INP ≤ 200 ms ; CLS ≤ 0.1.

3. **Google Search Central — Understanding Core Web Vitals and Google search results** (mis à jour 2025-12-10). URL : https://developers.google.com/search/docs/appearance/core-web-vitals  
   - Reprend les mêmes cibles (LCP < 2.5 s, INP < 200 ms, CLS < 0.1) comme signal d'expérience page (page experience / ranking systems).

4. **web.dev — Interaction to Next Paint (INP)** (publié 2022-05-06, mis à jour 2025-09-02). URL : https://web.dev/articles/inp  
   - INP = latence de la pire interaction (ignoring outliers) sur toute la vie de la page ; rapporté au 75e percentile. Bon ≤ 200 ms, à améliorer 200–500 ms, pauvre > 500 ms.

5. **web.dev — Largest Contentful Paint (LCP)** (publié 2019-08-08, mis à jour 2025-09-04). URL : https://web.dev/articles/lcp  
   - LCP inclut le temps de déchargement page précédente / connexion / redirect / TTFB (écart champ vs lab) ; bon ≤ 2.5 s au 75e percentile.

6. **Google PageSpeed Insights — About** (mis à jour 2024-10-21). URL : https://developers.google.com/speed/docs/insights/v5/about  
   - Tableau PSI/CrUX (fenêtre 28 j, 75e percentile) : LCP bon [0, 2500 ms] / NI (2500, 4000] / pauvre > 4000 ms ; INP bon [0, 200 ms] / NI (200, 500] / pauvre > 500 ms ; CLS bon [0, 0.1] / NI (0.1, 0.25] / pauvre > 0.25. (FCP/TTFB aussi fournis.)

**Synthèse seuils à retenir pour MidasERP (cibles produit/perf, 75e p., mobile prioritaire)** : LCP ≤ 2.5 s (≤ 4 s NI), INP ≤ 200 ms (≤ 500 ms NI), CLS ≤ 0.1 (≤ 0.25 NI). Mesure champ via CrUX/PSI ; mesure lab via Lighthouse (proxy).

## 2. PostgreSQL — indexation requêtes ERP / listes

7. **Percona — Should I Create an Index on Foreign Keys in PostgreSQL?** (Ibrar Ahmed, 2018-10-22 / blog 2021-11-18). URL : https://www.percona.com/blog/should-i-create-an-index-on-foreign-keys-in-postgresql/  
   - PostgreSQL **n'indexe pas automatiquement les FK** (contrairement à la PK côté référencé). Un index FK côté enfant n'est pas toujours utile : il coûte en écritures ; il sert surtout (a) aux jointures/filtres fréquents sur la colonne FK, (b) aux vérifications d'intégrité référentielle lors de DELETE/UPDATE sur le parent (le parent doit vérifier les enfants). Recommandation : ne pas indexer aveuglément toutes les FK ; ajouter selon le workload (cardinalité, sens de lecture, suppressions parent).

8. **Schemint — PostgreSQL doesn't index your foreign keys**. URL : https://schemint.dev/docs/postgres-foreign-key-index  
   - Rappelle l'absence d'index auto sur FK ; un index composite `(fk, autre)` couvre les lookups sur la FK (préfixe gauche) mais pas l'inverse. Cas où on peut s'en passer : parent jamais supprimé/clé jamais modifiée, table enfant petite, index composite existant commençant par la colonne. Règle pratique : indexer les FK des tables qui croissent avec l'usage ; le risque d'un index manquant (fonte perf sous charge) > coût d'un index en trop.

9. **Eight Kilobytes — Constraints, chosen on purpose** (Postgres basics). URL : https://basic.pgsql.cc/en/14-relationships/  
   - Démonstration chiffrée : DELETE parent sans index sur FK enfant => scan complet enfant par parent supprimé (ex. ~4214 ms pour 50 parents) ; avec `CREATE INDEX events_project_id_idx ON events (project_id)` => ~1 ms / 3 pages. « A foreign key column without an index is a mistake, unless it references rows that are never deleted. »

10. **Mubashir Hussain — Keeping PostgreSQL List Queries Fast as Data Grows** (2026-09-06). URL : https://mubashirhussain.dev/writing/keeping-postgresql-list-queries-fast-as-data-grows  
    - Listes ERP : définir le prédicat d'accès (autorisation) séparé des filtres optionnels ; ordre déterministe (colonne temps + tie-breaker unique stable) aligné avec index et pagination ; borner la taille de page ; `COUNT(*)` total = capacité distincte (coûteuse). `EXPLAIN (ANALYZE, BUFFERS)` sur données représentatives (distribution inégale, timestamps répétés). Index multicolonne = égalité(s) en tête puis colonne de range/tri (préfixe gauche). `OFFSET` profond coûte (lignes sautées calculées) → préférer pagination curseur (keyset) sur le tuple d'ordre pour historiques parcourus. Éviter filtrage applicatif après pagination.

11. **Odoo Developer Handbook — Indexes and EXPLAIN**. URL : https://rxxddy.github.io/odoo.start.point/02-postgresql/indexes-and-explain/  
    - Index = coût en écriture ; index multicolonne (égalité puis range/sort) ; index partiel (ex. lignes « ouvertes ») ; raisons pour lesquelles le planner ignore un index (faible sélectivité, fonction/cast sur colonne, stats périmées, table petite, OR, mauvais ordre multicolonne, LIKE '%x'). FK côté référencé indexée (PK) mais **pas** la colonne référenciante — à indexer selon workload (joins/filtres, DELETE parent).

12. **Supabase Advisors — 0001_unindexed_foreign_keys**. URL : https://supabase.com/docs/guides/observability/advisors?lint=0001_unindexed_foreign_keys  
    - Lint opérationnel : FK non indexées => jointures/filtres plus lents (et vérifs FK sur delete parent).

## 3. k6 — bonnes pratiques benchmark / seuils

13. **Grafana k6 docs — API load testing**. URL : https://grafana.com/docs/k6/latest/testing-guides/api-load-testing/  
    - Démarche : script (flows, data, group URLs) → checks (correction) + thresholds (SLO) → modéliser la charge (VUs ou req/s, arrival-rate) → itérer. Types : smoke, average, stress, spike, breakpoint, soak. Modèle ouvert (arrival-rate) vs fermé (VUs) : choisir selon objectif (débit cible vs population fixe). Seuils = critères pass/fail codifiés (ex. `http_req_failed rate<0.01`, `http_req_duration p(95)<200`).

14. **Grafana k6 docs — Thresholds**. URL : https://grafana.com/docs/k6/latest/using-k6/thresholds/  
    - Syntaxe `aggregation <op> valeur` ; agrégations trend (`avg/min/max/med/p(N)`). Seuils par tag/endpoint (`metric{tag:val}`) pour isoler un endpoint lent. `abortOnFail` + `delayAbortEval` pour stopper tôt.

15. **Grafana k6 docs — Test for performance**. URL : https://grafana.com/docs/k6/latest/examples/get-started-with-k6/test-for-performance/  
    - Exemple de seuils + scénario `ramping-vus` (ramp up / hold / ramp down) ; seuils `rate<0.01`, `p(99)<1000`.

16. **Grafana Learning — From results to thresholds**. URL : https://grafana.com/docs/learning-hub/k6-performance-testing/03-establishing-a-baseline/19-results-to-thresholds/  
    - Méthode : mesurer d'abord sans seuils, puis fixer seuils = valeur observée + marge (headroom ~30–55% selon criticité) ; choisir p95 (expérience majorité) vs p99 (queue de latence / chemins critiques type checkout/auth) ; tolérance erreur selon criticité (`rate<0.001` paiement, `rate<0.01` non critique).

17. **Pawan Sinha — k6 scenarios and executors: open vs closed models**. URL : https://pawansinha.com.au/guides/k6/scenarios-and-executors/  
    - Modèle fermé (VUs) masque la saturation (coordinated omission) ; modèle ouvert (arrival-rate) reflète mieux le trafic réel à débit cible. Règle : arrival-rate pour un objectif de débit, VUs pour une population fixe.

## Notes d'usage (pour PERF-1)

- Les seuils CWV sont des cibles **champ 75e p.** : un audit code/statique ne peut pas les « mesurer », seulement réduire les risques (poids bundle/JS, fonts, images, blocage rendu, requêtes serveur lentes).
- Les recommandations PG privilégient l'évidence (`EXPLAIN ANALYZE` sur données représentatives) avant ajout d'index ; les FK non indexées sont un quick win probable sur tables volumineuses avec DELETE parent / jointures fréquentes.
- Les seuils k6 du repo (p95 300/400/500 ms selon script) sont cohérents avec la pratique « baseline + headroom », mais doivent être recalibrés sur mesures réelles (stack live) et complétés par scénarios manquants (dashboard/pilotage/checkout public).
