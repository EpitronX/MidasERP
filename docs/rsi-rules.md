# RSI Auto-Applied Rules

Last updated: 2027-01-02T07:00:00.000Z

- script: fixed ES module entry point (require.main -> import.meta.url)

---

## RSI-TO — Règles de détection des TIMEOUTS MODÉLES SILENCIEUX + Incident 429 NVIDIA (2027-01-02)

**Contexte** : Incident majeur 2027-01-02 — 5 agents sur `opencode/iceman-free` (famille `opencode-go/beam-contributor` + `opencode-go/iceman-contributor-free`) : modèle muet, attentes ~900 s en boucle, AUCUNE erreur remontée. Détection = observation opérateur (wall-clock), pas le système. Réponse : `tools.opencode.session.interrupt({sessionID})` vérifié 5/5 cancelled + relance. Relance sur `nvidia/nvidia/nemotron-3-ultra-550b-a55b` (provider nvidia) → **4/6 agents en HTTP 429 « Too Many Requests »** dès la 1ʳᵉ requête (V4b, V4d, RSI-TO v1, V4c v1) ; 1 (HTML) a survécu et livré ; 1 (V4a) cancelled. Provider nvidia SATURÉ — circuit ouvert. Sondes de rotation : `openrouter/nvidia/nemotron-3-ultra-550b-a55b:free` ✅ FONCTIONNE · `opencode/deepseek-v4.1-flash-free` ✅ FONCTIONNE · `ollama/qwen2.5-coder:14b-instruct-q3_K_M` ❌ « model not found » (fallback local documenté AUX BOOTSTRAPS = INDISPONIBLE) · `vercel/nvidia/nemotron-3.5-lightning-free` ❌ « add a credit card » · `opencode/nemotron-3.5-lightning-free` ⏳ en vol. Relance 3 : V4a/V4b/V4d/RSI-TO relancés sur openrouter ultra:free.

### RSI-TO-1 Wall-clock (seuils durs)
- **AUCUN jalon après 15 min** → SUSPECT → prompt direct au sous-agent.
- **> 2× ETA probable** → HANG confirmé → `tools.opencode.session.interrupt({sessionID})` + **rotation provider/modèle OBLIGATOIRE** (jamais « patienter un tour »).

### RSI-TO-2 Panne silencieuse = classe à part
- Absence d'erreur ≠ santé (les 900 s de hang le prouvent).
- Seuls les seuils wall-clock tranchent. Aucun indicateur interne du modèle ne signale la panne.

### RSI-TO-3 Traçabilité incidente/rotation
Tout incident/rotation → `rsi-history` JSONL `{type:"model-incident", modele, provider, sessionID, duree_s, mission, action}` + findings (matrice modèles datée).

### RSI-TO-4 Matrice modèles vivante (état 2027-01-02 prouvé par sondes)
| Statut | Modèle/Provider | Preuve | Action |
|--------|-----------------|--------|--------|
| **QUARANTAINE** | `opencode/iceman-free` | Hang silencieux ~900 s, 5/5 agents | Interdit — ne plus utiliser |
| **QUARANTAINE** | `opencode-go/iceman-contributor-free` | Morts (incident 2027-01-01) | Retiré de la chaîne de fallback |
| **QUARANTAINE** | `opencode-go/beam-contributor` | Morts (même famille) | Interdit |
| **QUARANTAINE** | `opencode/flint-v1.1-free` | Quota épuisé (incident 2027-01-01) | Interdit |
| **QUARANTAINE** | `nvidia/nvidia/nemotron-3-ultra-550b-a55b` (provider direct) | 4/6 agents 429 dès 1ʳᵉ requête — circuit ouvert | Circuit ouvert — réactivation sur preuve de rétablissement (sonde 1 commande) |
| **QUARANTAINE** | `vercel/nvidia/nemotron-3.5-lightning-free` | Gate carte bancaire | Interdit |
| **QUARANTAINE** | `ollama/qwen2.5-coder:14b-instruct-q3_K_M` | « model not found » — fallback bootstraps INDISPONIBLE | À réinstaller ou retirer des bootstraps |
| **ACTIF PROUVÉ** | `openrouter/nvidia/nemotron-3-ultra-550b-a55b:free` | ✅ Sonde OK (même modèle, gateway différent) | Surveiller : limite free OpenRouter 20 RPM, 50 req/j (<10 crédits) — épuisé = 429 visible → rotation |
| **ACTIF PROUVÉ** | `opencode/deepseek-v4.1-flash-free` | ✅ Sonde OK | Secondaire |

**Règle** : « modèle/provider SUSPECT = quarantaine jusqu'à sonde de rétablissement (mission test légère 1 commande `git log --oneline -1`) ».

### RSI-TO-5 Mécanisme d'interruption et sondes
- Interruption : `tools.opencode.session.interrupt({sessionID})` — vérification obligatoire du statut `cancelled`.
- Cycle automation 30 min inclut « agents sans jalon > seuils TO-1 ».
- Sondes de rotation = 1 commande `git log --oneline -1` par modèle candidat (coût minimal) **AVANT** toute relance de mission.

### R19 — Sources (recherche en ligne obligatoire)
- OpenAI « Designing failover across model providers » : https://developers.openai.com/blog/designing-failover-across-openai-model-providers.md (failover = décision de workflow, circuit breaker par provider/modèle/région, 429 spend-cap vs rate-limit à distinguer)
- LiteLLM retries/fallbacks/cooldowns : https://docs.litellm.ai/docs/router/learn/reliability
- AWS Bedrock gateway reliability (circuit breakers : santé <80% sur fenêtre → circuit ouvert, half-open test) : https://docs.aws.amazon.com/bedrock/latest/userguide/gateway-reliability.html
- LLM ops guide failover : https://llmopsguide.com/articles/llm-failover (9 façons de failed un appel LLM, ordre : retry → clés/régions → même modèle autre provider → autre modèle → circuit breaker)
- Paysage free tiers 2026 : OpenRouter 20RPM/50-1000RPD, Groq 100RPD, Gemini free (données entraînement), Mistral API plus free (402), Vercel AI Gateway = carte requise
  - https://openrouter.ai/blog/tutorials/free-llm-apis-compared/
  - https://tracert.site/routes/llm-api-free-tiers
  - https://www.su8.codes/blog/free-llm-api


---

## RSI-TO — MISE À JOUR 2027-01-02 (directive opérateur finale, human-in-the-loop)

**Objet** : correction/complément de la section RSI-TO ci-dessus suite à la directive finale opérateur 2027-01-02 (« prends iceman désormais ») et aux sondes/rotations du jour. Cette mise à jour **préval** sur la matrice ci-dessus pour les points explicitement corrigés (append-only, traçabilité conservée).

### Correction de statut (human-in-the-loop)

- **`opencode/iceman-free` = RÉAUTORISÉ par opérateur (directive 2027-01-02, human-in-the-loop).** La quarantaine est **levée par décision humaine explicite**. L'incident hang silencieux matinal (~900 s, 5/5 agents, interrupt 5/5 cancelled) reste **tracé** (ne pas l'effacer). Surveillance **TO-1 obligatoire** : muet > 10 min ou > 2× ETA probable → `interrupt({sessionID})` + rapport IMMÉDIAT honnête à COORD1. **Absence d'erreur ≠ santé** (RSI-TO-2).
- **`opencode/nemotron-3.5-lightning-free` = ACTIF PROUVÉ (durable).** Preuve : V4c TERMINÉ avec succès (commit `bd4157ab`) sur mission longue — gateway+modèle tient.
- **`openrouter/z-ai/glm-5.3:free` = ACTIF PROUVÉ (sonde OK 2027-01-02).**

### Précisions opérationnelles (compléments RSI-TO-1 / RSI-TO-5)

- **RSI-TO-1 (complément rotation)** : la rotation autonome est autorisée au 1er hang confirmé, MAIS **2 annulations/échecs successifs post-rotation → ESCALADER COORD1/opérateur** (ne pas relancer en boucle). Justification factuelle : rotations openrouter 2027-01-02 → 4 sessions « cancelled » (annulations externes non diagnostiquées) ; 2 relances deepseek interrompues sur directive opérateur. Une annulation externe répétée = signal système/opérateur, pas un simple incident modèle.
- **RSI-TO-5 (complément)** : après `interrupt`, vérifier le statut `cancelled`. Consigner chaque incident/rotation en JSONL (RSI-TO-3) AVANT de relancer.

### Matrice modèles vivante — révision 2027-01-02 (fait autorité sur la table ci-dessus)

| Statut | Modèle / Provider | Preuve | Action |
|---|---|---|---|
| **ACTIF (réautorisé human-in-the-loop)** | `opencode/iceman-free` | Hang silencieux matinal ~900 s 5/5 (interrupt OK) ; levée de quarantaine par opérateur 2027-01-02 | Réautorisé ; surveillance TO-1 obligatoire (muet >10 min / >2× ETA → interrupt + rapport COORD1) |
| **QUARANTAINE** | `opencode-go/iceman-contributor-free` | Morts (2027-01-01) + famille hang | Interdit ; retiré fallback |
| **QUARANTAINE** | `opencode-go/beam-contributor` | Même famille hang | Interdit |
| **QUARANTAINE** | `opencode/flint-v1.1-free` | Quota épuisé 2027-01-01 | Interdit jusqu'à sonde rétablissement |
| **CIRCUIT OUVERT** | `nvidia/nvidia/nemotron-3-ultra-550b-a55b` (provider nvidia direct) | 4/6 HTTP 429 dès 1ère requête | Ne pas utiliser ; réactivation sur sonde rétablissement |
| **GATE** | `vercel/*` (ex. `vercel/nvidia/nemotron-3.5-lightning-free`) | Gate carte bancaire | Hors chaîne sans CB |
| **INDISPONIBLE (à corriger)** | `ollama/qwen2.5-coder:14b-instruct-q3_K_M` | « model not found » — fallback bootstraps cassé | Réinstaller le modèle OU retirer/mettre à jour la référence dans les bootstraps |
| **ACTIF PROUVÉ** | `openrouter/nvidia/nemotron-3-ultra-550b-a55b:free` | Sonde OK | Actif ; surveiller 20 RPM / 50 req/j (<10 crédits) ; épuisement = 429 visible → rotation |
| **ACTIF PROUVÉ** | `openrouter/z-ai/glm-5.3:free` | Sonde OK | Actif (limites free tier) |
| **ACTIF PROUVÉ** | `opencode/deepseek-v4.1-flash-free` | Sonde OK | Secondaire actif |
| **ACTIF PROUVÉ (durable)** | `opencode/nemotron-3.5-lightning-free` | V4c terminé avec succès `bd4157ab` (mission longue) | Actif prouvé |

**Règle** : SUSPECT = sonde de rétablissement (1 commande `git log --oneline -1`) AVANT relance de mission réelle. Ne jamais relancer lourd sur provider non sondé.

### Sources R19 (référence)
- OpenAI failover/circuit breaker : https://developers.openai.com/blog/designing-failover-across-openai-model-providers.md
- LiteLLM retries/fallbacks/cooldowns : https://docs.litellm.ai/docs/router/learn/reliability
- AWS Bedrock gateway circuit breakers : https://docs.aws.amazon.com/bedrock/latest/userguide/gateway-reliability.html
- LLM Ops guide failover : https://llmopsguide.com/articles/llm-failover
- Free tiers 2026 : https://openrouter.ai/blog/tutorials/free-llm-apis-compared/ ; https://tracert.site/routes/llm-api-free-tiers ; https://www.su8.codes/blog/free-llm-api

*Addendum gravé 2027-01-02 — périmètre docs uniquement, append-only (R18/R19/R23).*

---

## RSI-PERF — Axe PERFORMANCE permanent du protocole RSI (2027-01-02)

**Statut** : règle permanente, non optionnelle (gravée suite critique opérateur 2027-01-02).

### RSI-PERF-1 — Axe performance obligatoire dans toute passe RSI

TOUTE passe RSI (audit, revalidation, pré-livraison, post-vague) INCLUT un axe performance. Deux régimes selon disponibilité de la stack :

- **(a) Statique (stack indisponible)** : index DB vs filtres réels, requêtes sans `LIMIT`/pagination, N+1 potentiels, bundle/JS client, fonts, images, squelettes `loading.tsx`, cache headers.
- **(b) Mesuré (stack montante)** : k6 (scénarios `loadtests/`, seuils p95), Lighthouse Core Web Vitals (LCP/INP/CLS) sur les pages clés, Sentry traces, `EXPLAIN ANALYZE` des requêtes majeures.

**Clôture RSI** : aucune RSI ne se ferme sans constats performance. « Non mesuré — bloc stack X » = constat recevable et tracé ; **le silence ne l'est pas**.

### Leçon (incident de gouvernance — 2027-01-02)

- **Critique opérateur** : « à quoi sert tes RSI si t'audites pas la performance ??? » — reconnaissance totale.
- **Incident** : axe performance repoussé en backlog par F3 au lieu d'être imposé comme axe RSI.
- **Correction** : axe permanent gravé (présente règle) + audit PERF-1 (`docs/rsi-findings/perf1-optimisation-2027-01-02.md`, artefact PERF-1 ; non présent sur `origin/main` au moment de cet append — à citer dès push par agent PERF-1) + plan de mesure k6/Lighthouse.
- **Principe** : « ce que l'opérateur doit réclamer pour qu'on l'audite = faille de gouvernance, à graver dans le protocole le jour même ».

*Addendum gravé 2027-01-02 — périmètre docs uniquement, append-only (R18/R19/R23).*
