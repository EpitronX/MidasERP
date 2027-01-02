# RSI12 — Timeouts silencieux modèles + incident 2027-01-02 (RSI-TO)

- **Date** : 2027-01-02
- **Auteur** : agent général (sous-agent, session courante, modèle `opencode/iceman-free` — réautorisé par opérateur, voir matrice)
- **Demandeur** : opérateur humain (directive finale 2027-01-02 : « prends iceman désormais »)
- **Périmètre** : docs RSI/protocole uniquement (aucun `src/`, `scripts/`, `.github/`, `TERMINE/`, `README`)
- **Statut R18** : 100 % sur le périmètre livré (règle/protocole/matrice/traçabilité gravés, sources R19 citées). Validation globale projet hors périmètre.

## 1. Contexte / problème

Un modèle peut **se bloquer silencieusement** (hang) : il ne renvoie **aucune erreur**, ne répond pas, et fait attendre indéfiniment (observé ~900 s en boucle). L'absence d'erreur a été interprétée à tort comme « santé ». La détection n'était faite que par l'opérateur (wall-clock). Objectif : graver une règle RSI opérable (wall-clock) + une matrice modèles vivante + une traçabilité des incidents.

## 2. Incident complet (faits établis COORD1, 2027-01-02)

1. **Hang silencieux (iceman)** : 5 agents sur `opencode/iceman-free` (famille `opencode-go/beam-contributor` + `opencode-go/iceman-contributor-free`) : modèle muet, attentes ~900 s en boucle, **AUCUNE erreur** remontée. Détection = opérateur (wall-clock). Réponse : `tools.opencode.session.interrupt({sessionID})` **vérifié 5/5 cancelled**.
2. **Tempête 429 VISIBLE (provider nvidia direct)** : relance sur `nvidia/nvidia/nemotron-3-ultra-550b-a55b` (provider `nvidia`) → **4/6 agents HTTP 429 « Too Many Requests »** dès la 1ère requête (V4b, V4d, RSI-TO v1, V4c v1) ; 1 (HTML) a survécu et livré ; 1 (V4a) cancelled. Provider `nvidia` **SATURÉ — circuit ouvert**. Le 429 est visible (préférable au silence) mais bloque quand même.
3. **Rotations openrouter (annulations externes)** : 4 relances sur `openrouter/nvidia/nemotron-3-ultra-550b-a55b:free` (sonde ✅) → V4a/V4b/V4d/RSI-TO tous « cancelled » (annulations externes non diagnostiquées). 2 relances deepseek opencode interrompues sur directive opérateur. Leçon : des annulations externes répétées ≠ preuve que le modèle est cassé ; c'est un signal système/opérateur à escalader.
4. **Sondes verdicts (2027-01-02)** :
   - ✅ `openrouter/nvidia/nemotron-3-ultra-550b-a55b:free` (sonde OK)
   - ✅ `openrouter/z-ai/glm-5.3:free` (sonde OK)
   - ✅ `opencode/deepseek-v4.1-flash-free` (sonde OK)
   - ✅ `opencode/nemotron-3.5-lightning-free` (V4c TERMINÉ avec succès, commit `bd4157ab` — **preuve durable sur mission longue**, ce gateway+modèle tient)
   - ❌ `ollama/qwen2.5-coder:14b-instruct-q3_K_M` — « model not found » (**fallback local des bootstraps INDISPONIBLE**)
   - ❌ `vercel/*` — gate carte bancaire (« add a credit card »)
   - ❌ `nvidia` direct — 429 saturé (circuit ouvert)
5. **Directive finale opérateur (human-in-the-loop)** : « prends iceman désormais » → `opencode/iceman-free` **réautorisé PAR L'HUMAIN IN THE LOOP (directive opérateur 2027-01-02)**. La quarantaine iceman est levée par décision humaine explicite ; l'incident hang matinal reste tracé et la surveillance wall-clock TO-1 reste **obligatoire** (dégradation/muet > 10 min → rapport IMMÉDIAT honnête à COORD1).

## 3. Règles gravées (RSI-TO-1..5)

### RSI-TO-1 — Wall-clock (seuils durs)
- **AUCUN jalon après 15 min** → statut **SUSPECT** → prompt direct au sous-agent (demande de jalon/état factuel).
- **> 2× ETA probable** (ou > 10 min de mutisme sans jalon sur mission courte) → **HANG confirmé** → `tools.opencode.session.interrupt({sessionID})` + **escalade COORD1/opérateur ou rotation contrôlée**.
- **Rotation autonome** : autorisée sur 1ʳᵉ hang confirmé, MAIS sur **2 annulations/échecs successifs** post-rotation → **ESCALADER COORD1/opérateur** (ne pas relancer en boucle). Justification : incident §3 (rotations openrouter → « cancelled » répétés, cause non diagnostiquée côté agent).

### RSI-TO-2 — Panne silencieuse = classe à part
- **Absence d'erreur ≠ santé.** Les ~900 s de hang silencieux le prouvent.
- Seuls les **seuils wall-clock** tranchent. Aucun indicateur interne du modèle ne signale la panne.

### RSI-TO-3 — Traçabilité incidente/rotation
Tout incident/rotation → `docs/rsi-history.md` (JSONL, append-only) avec au minimum :
```json
{"type":"model-incident","date":"<ISO8601Z>","modele":"<id>","provider":"<id>","sessionID":"<ses_...>","duree_s":<n>,"mission":"<id/label>","symptome":"hang-silencieux|429|cancelled-externe|model-not-found|gate","action":"interrupt|rotation|escalade|sonde","resultat":"cancelled|ok|ko","note":"..."}
```
+ un finding daté dans `docs/rsi-findings/` pour tout incident majeur.

### RSI-TO-4 — Matrice modèles vivante (état prouvé 2027-01-02)

| Statut | Modèle / Provider | Preuve (2027-01-02) | Action |
|---|---|---|---|
| **ACTIF (réautorisé human-in-the-loop)** | `opencode/iceman-free` | Hang silencieux matinal ~900 s (5/5, interrupt OK) **PUIS directive opérateur « prends iceman désormais »** = levée de quarantaine par l'humain. | Réautorisé ; **surveillance TO-1 obligatoire** (muet >10 min / >2× ETA → interrupt + rapport COORD1 immédiat). Ne jamais inférer la santé du silence. |
| **QUARANTAINE** | `opencode-go/iceman-contributor-free` | Morts (incident 2027-01-01) + famille hang | Interdit ; retiré de la chaîne de fallback. |
| **QUARANTAINE** | `opencode-go/beam-contributor` | Même famille ; hang silencieux | Interdit. |
| **QUARANTAINE** | `opencode/flint-v1.1-free` | Quota épuisé (incident 2027-01-01) | Interdit jusqu'à sonde de rétablissement. |
| **CIRCUIT OUVERT** | `nvidia/nvidia/nemotron-3-ultra-550b-a55b` (provider `nvidia` direct) | 4/6 agents 429 dès 1ère requête (saturation) | Ne pas utiliser ; réactivation uniquement sur sonde de rétablissement (1 commande légère). |
| **GATE** | `vercel/*` (ex. `vercel/nvidia/nemotron-3.5-lightning-free`) | « add a credit card » | Inutilisable sans CB ; hors chaîne. |
| **INDISPONIBLE (à corriger)** | `ollama/qwen2.5-coder:14b-instruct-q3_K_M` | « model not found » — fallback local bootstraps cassé | **Corriger** : réinstaller le modèle (`ollama pull ...`) OU retirer/mettre à jour la référence dans les bootstraps. Jusqu'ici : non fiable. |
| **ACTIF PROUVÉ** | `openrouter/nvidia/nemotron-3-ultra-550b-a55b:free` | Sonde OK (même modèle, gateway différent) | Actif ; surveiller limites free OpenRouter (20 RPM, 50 req/j si <10 crédits) — épuisement = 429 visible → rotation. |
| **ACTIF PROUVÉ** | `openrouter/z-ai/glm-5.3:free` | Sonde OK | Actif (free tier, limites à surveiller). |
| **ACTIF PROUVÉ** | `opencode/deepseek-v4.1-flash-free` | Sonde OK | Secondaire actif. |
| **ACTIF PROUVÉ (durable)** | `opencode/nemotron-3.5-lightning-free` | V4c TERMINÉ avec succès (`bd4157ab`) — mission longue complète | Actif prouvé ; bon candidat missions longues. |

**Règle de passage** : un modèle/provider **SUSPECT = quarantaine jusqu'à sonde de rétablissement** (mission test légère : 1 commande `git log --oneline -1`, coût minimal) **AVANT** toute relance de mission réelle. Ne jamais relancer une mission lourde sur un provider non sondé.

### RSI-TO-5 — Mécanisme d'interruption & sondes
- Interruption : `tools.opencode.session.interrupt({sessionID})` — **vérification obligatoire** du statut `cancelled`.
- Cycle automation (30 min) doit inclure le contrôle : « agents sans jalon > seuils TO-1 ».
- Sondes de rotation = 1 commande `git log --oneline -1` par modèle candidat (coût minimal) **AVANT** toute relance.
- Annulations externes répétées = signal système/opérateur → **escalader**, ne pas relancer en boucle.

## 4. Recommandation outillage (proposition, NON appliquée — hors périmètre code)

- Ajouter dans le script d'automation un contrôle « dernière activité agent > 15 min / > 2× ETA » → alerte + suggestion d'interrupt (implémentation = changement `scripts/`, décision COORD1).
- Journaliser la durée wall-clock par mission (déjà partiellement couvert par ETA E7) pour alimenter la détection.
- Maintenir la matrice TO-4 dans un fichier unique (ce finding + master-directives) et la mettre à jour à chaque incident.

## 5. Sources (R19 — recherche en ligne obligatoire)

- OpenAI, « Designing failover across model providers » — https://developers.openai.com/blog/designing-failover-across-openai-model-providers.md (failover = décision de workflow ; circuit breaker par provider/modèle/région ; distinguer 429 spend-cap vs rate-limit).
- LiteLLM, « Router reliability (retries, fallbacks, cooldowns) » — https://docs.litellm.ai/docs/router/learn/reliability (retries, fallbacks, cooldowns, health checks).
- AWS Bedrock, « Improve resilience with a gateway — Reliability » — https://docs.aws.amazon.com/bedrock/latest/userguide/gateway-reliability.html (circuit breaker : santé < 80 % sur fenêtre → circuit ouvert, half-open test avant rétablissement).
- LLM Ops Guide, « LLM failover guide » — https://llmopsguide.com/articles/llm-failover (9 modes d'échec d'un appel LLM ; ordre : retry → autres clés/régions même provider → même modèle autre provider → autre modèle → circuit breaker).
- OpenRouter, « Free LLM APIs compared (2026) » — https://openrouter.ai/blog/tutorials/free-llm-apis-compared/ (limites free, 20 RPM / 50 req/j <10 crédits).
- Tracert, « LLM API free tiers » — https://tracert.site/routes/llm-api-free-tiers (panorama limites free tiers).
- su8.codes, « Free LLM API options » — https://www.su8.codes/blog/free-llm-api (panorama/garde-fous free tiers).

## 6. Fichiers modifiés / créés

- `docs/rsi-findings/rsi12-model-timeout-2027-01-02.md` (CE FICHIER, nouveau)
- `docs/rsi-rules.md` (append — addendum correction RSI-TO, matrice révisée iceman réautorisé)
- `docs/master-directives.md` (append — addendum directive n°11 / correction matrice)
- `docs/coord-protocol.md` (ajout §11.15, UTF-16 LE BOM préservé via Node Buffer)
- `docs/rsi-history.md` (append JSONL model-incident + verify)
- `docs/phase1-coord-log.md` (append preuve)

## 7. Validation

- R18 : 100 % sur le périmètre (règles gravées, matrice datée, traçabilité définie, sources R19 citées). Aucun code touché.
- R19 : 7 sources web citées (URLs ci-dessus), axes failover/circuit-breaker + limites free tiers.
- R23 : preuves matérielles = ce fichier + diffs git + hashes commits (ci-dessous dans le log/preuve).
- UTF-16 LE BOM `coord-protocol.md` : vérifié avant/après (voir preuve bus).

## 8. ETA (E7)

- `ETA_decl=[25,40]` (min)
- `ETA_reel=<à renseigner au commit>` (min)
- `écart=<à renseigner>` 

> Note : ETA_reel/écart renseignés dans l'entrée de preuve finale (phase1-coord-log) au moment du commit.
