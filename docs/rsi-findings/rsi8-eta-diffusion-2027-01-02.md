# RSI8 — ETA & diffusion des estimations de temps de travail (2027-01-02)

**Périmètre** : gouvernance (docs uniquement). Fichiers modifiés : `docs/master-directives.md`, `docs/coord-protocol.md`. Artefacts : cette note + `docs/rsi-recherches/16-rsi8-eta-diffusion.md` (R19).
**Modèle** : OBSERVE / ANALYZE / FIX / VERIFY (protocole RSI formel).

## OBSERVE (faits mesurés, 2027-01-02)
- **Directive n°6 existante** : reporting d'avancement (tableau chantiers % + en vol + reste) à chaque cycle automation + événements majeurs — **sans dimension ETA chiffrée**.
- **Incidents réels du jour** :
  - B3 prorata : ETA annoncée « ~20 min » ≠ réalité (sous-estimation).
  - B5 : silence 3h après ETA 60-90 (dérive d'ETA non signalée).
  - Quotas modèles incertains : flint-v1.1 épuisé ~1h, Nemotron 429 ×3, contributor-free timeouts → variance forte sur la durée réelle.
- **Règle n°9** (graphe de dépendances) : autorise le parallèle sur scopes disjoints, mais le wall-clock d'une vague = max des ETA, pas la somme (Amdahl/overhead coordination).
- **Base de calibration mesurée (MidasERP, 2027-01-02)** :
  | Type de mission | Réel observé |
  |---|---|
  | Audit lecture-seule 693 fichiers (couche 1) | ≈ 2 h |
  | Fix chirurgical simple | ≈ 15-30 min |
  | Fix multi-fichiers | ≈ 45-90 min |
  | Audit 4-5 fichiers | ≈ 30-45 min |
  | Migrations / drizzle | ≈ 20-40 min |
  | Docs / addendum | ≈ 25-40 min |
  | **Facteur d'écart ETA déclaré / réel observé** | **×1,5-3** (marge insuffisante) |

## ANALYZE (pattern, confiance)
- **Pattern** : ETA communiquée en **point unique**, **non calibrée** sur les réels, **sans révision** quand elle glisse, et **sans diffusion agrégée** (pas de tableau ETA vivant). En parallèle, la somme des ETA est confondue avec le wall-clock.
- **Causes racines** : (1) biais d'optimisme (planning fallacy) + cône d'incertitude maximal en amont (Boehm/McConnell) ; (2) absence d'engagement conditionnel (l'ETA est traitée comme promesse ferme → le glissement devient silence) ; (3) overhead de coordination ignoré (Amdahl/straggler) ; (4) pas de boucle de recalibration (écarts non consignés).
- **Confiance** : **0,90** (3 incidents observés le jour même + base de calibration mesurée + convergence des 3 axes R19 : PERT/cône, heartbeat/commitment conditionnel, Amdahl/overhead).
- **Risque si non traité** : dérive silencieuse des chantiers, décisions COORD1 sur des ETA fausses, sous-parallélisme ou fausse confiance, perte de traçabilité.

## FIX (corrections appliquées)
1. **`docs/master-directives.md` — Directive opérateur n°10 (2027-01-02) « ETA & diffusion des estimations »** :
   - ETA bornée analogique + calibration mesurée obligatoire à l'attribution ; confirmation/révision dans l'ACCUSÉ.
   - **Révision ETA OBLIGATOIRE si ×2 temps écoulé sans jalon** (signal [ETAT], jamais silence).
   - **Fourchette [optimale, probable]** (three-point/PERT), jamais point unique ; facteur ×1,5-3 appliqué aux ETA enfants non calibrées.
   - **Diffusion** : tableau ETA vivant (chantier → ETA restante → % → prochaine mise à jour) à chaque cycle automation + événement majeur (extension directive n°6).
   - **Vagues parallèles** : wall-clock = `max(ETA probable) × 1,2-1,5` (overhead coordination), pas la somme.
   - **Recalibration continue** : écart ETA/réel consigné après chaque mission (rsi-history/findings) → enrichit la base.
   - **Anti-panique** : glissement = [ETAT] révisée au bus (traçabilité), pas de silence (renforce n°8 C6).
2. **`docs/coord-protocol.md` — §11.14 « ETA et diffusion des estimations »** : résumé opérationnel pour les enfants (format ETA dans ACCUSÉ, révisions ×2 sans jalon, tableau COORD1, fourchettes, overhead vagues). UTF-16 LE BOM préservé (écriture Node Buffer).
3. **`docs/rsi-recherches/16-rsi8-eta-diffusion.md`** : recherche R19 (3 axes, 16 URLs, synthèse).

## VERIFY (critères de validation)
- [ ] `docs/master-directives.md` contient la directive n°10 avec : fourchette [optimale,probable], révision ×2 sans jalon, tableau ETA vivant (cycle automation + événement majeur), wall-clock = max×1,2-1,5, base de calibration, consigne d'écart.
- [ ] `docs/coord-protocol.md` contient §11.14, encodage UTF-16 LE BOM (`ff fe`) préservé, accents lisibles.
- [ ] Recherche R19 consignée (3 axes, ≥3 URLs/axe) dans `docs/rsi-recherches/16-rsi8-eta-diffusion.md`.
- [ ] Commit poussé sur origin/main, blob origin de `coord-protocol.md` vérifié `ff fe` + §11.14 présent (GV-02/GV-03).
- **Critère de succès opérationnel (prochaine mission)** : toute mission suivante porte une ETA en fourchette [optimale, probable] dans l'ACCUSÉ, et tout glissement ×2 sans jalon donne lieu à un [ETAT] de révision tracé au bus (pas de silence).

## Références
- R19 : `docs/rsi-recherches/16-rsi8-eta-diffusion.md` (axes a/b/c, 16 URLs).
- Directives : n°6 (reporting d'avancement, étendue par n°10), n°8 C6 (auto-audit/anti-panique), n°9 D1-D6 (graphe dépendances → wall-clock max).
- Protocole : R24 (boucle fermée ACCUSÉ), §11.9 (ETAT-FIN strict), §11.13 (GV-02/GV-03 preuve origin/bytes).
- Incidents ancrage : B3 (sous-estimation), B5 (silence 3h post-ETA).
