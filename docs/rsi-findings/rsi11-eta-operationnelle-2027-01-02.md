# RSI11 — ETA opérationnelle : exploitable au sein de l'ERP, sans bug

**Date** : 2027-01-02  
**Auteur** : agent RSI11 (iceman-free, sous-agent COORD1)  
**Périmètre strict** : `scripts/eta-calcul.ts` (NOUVEAU) + `scripts/rsi-loop.ts` (fix `--once` uniquement) + ce finding + `docs/rsi-recherches/19-rsi11-eta-operationnelle.md` + append `docs/rsi-history.md` + append `docs/phase1-coord-log.md`. Aucune autre modification.
**Contexte** : origin/main HEAD au départ = `87005386` (gap = 0, vérifié par `git fetch origin`). CI verte sur 87005386/ca426f4b. RSI10 = 93/100, 14/14 bloquants démo résolus, GO démo.

## Volet 1 — Hardening sans bug (rsi-loop.ts --once)

### Constat
- `parseArgs()` (scripts/rsi-loop.ts:103-108) ne reconnaissait pas `--once` ; le flag était ignoré (signalé par agent hardening 35e277f7 : « flag non supporté, run standard équivalent »).
- Le script était déjà one-shot (pas de setInterval/boucle) : le main appelle `runRsi(deep)` une fois puis termine.

### Fix (minimal, non régressif)
- `parseArgs()` retourne désormais `{ coordinator?: string; deep: boolean; once: boolean }` et détecte `--once`.
- Le main accepte `--once`, affiche le label `[--once]`, imprime `Mode --once : passage unique termine, exit 0.` et appelle `process.exit(0)` explicite.
- Header usage mis à jour (`[--once]` documenté).
- Aucun autre changement de logique (OBSERVE/ANALYZE/FIX/VERIFY, garde-fous, append-only, inventaires, scoring intacts).

### Preuve garde-fous append-only (hash SHA-256 avant/après run `--once`)
Run de preuve : `npx.cmd tsx scripts/rsi-loop.ts --once` (exit 0, sortie propre).

| Fichier | SHA-256 AVANT | Taille AVANT | SHA-256 APRÈS | Taille APRÈS | Verdict |
|---|---|---:|---|---:|---|
| `docs/rsi-rules.md` | `921185c3bb00243a39aaf85c7c4e5f2aef7b70106dc7a05316dd41cee6586680` | 138 | `921185c3bb00243a39aaf85c7c4e5f2aef7b70106dc7a05316dd41cee6586680` | 138 | IDENTIQUE (préservé) |
| `docs/rsi-pending-approvals.md` | `4037cca2c2a80fc7d09b8df62eed1f91e93bc8ce4d661cb733c1a207a83df22b` | 537 | `4037cca2c2a80fc7d09b8df62eed1f91e93bc8ce4d661cb733c1a207a83df22b` | 537 | IDENTIQUE (préservé) |
| `docs/rsi-history.md` | `6fcbcfc02fd028c591d142d0c17399e22609ebe0007be00c0661be8aec2f4654` | 80341 | `ecec370012007c07999c3588e21a13961ae935f21073188db6238b8a6439e9ce` | 81771 | APPENDÉ (+1430 octets, attendu) |

Log run : `[RSI][SAFEGUARD] ... mode append/préservation actif (écrasement interdit)` pour les 3 fichiers ; `Aucune nouvelle règle (dédup) — fichier préservé intact` ; `Aucune nouvelle entrée (dédup) — fichier préservé intact` ; `Mode --once : passage unique termine, exit 0.`

## Volet 2 — Exploitation réelle : `scripts/eta-calcul.ts`

### Conception
- CLI TypeScript, même convention que les scripts existants (Node imports, pas de dépendance nouvelle).
- Table de base embarquée en constantes TS miroir de `docs/eta-matrice-calibration.md` v1.0 (2027-01-02) — le doc reste la source humaine, le script la reflète. Commentaire d'en-tête : `SOURCE : docs/eta-matrice-calibration.md v1.0 ... — mettre à jour les DEUX`.
- 10 types (Tableau 1) + coefficients (Tableau 2) + règles U1-U5 rappelées en sortie.
- Coefficients implémentés : `+5 min/10 fichiers au-delà de 20` (prob ; +50% sur opt) ; `--qa-globale` +10 min prob ; `--parallele M` => wall-clock `max(membres)*[1.2,1.5]+[10,20]` (jamais la somme) ; `--risque-modele` plafond x2-x3 RISQUE uniquement (nominal inchangé) ; `--rejet-push` +[10,20].
- Type inconnu => liste des types valides + exit 1.
- Sortie : type, source, calcul détaillé, `ETA nominal [opt, prob]`, rappel E7, ligne `ETA_decl=...` prête à copier.

### Preuves CLI (sorties réelles)

#### Test 1 — `--type "fix multi" --fichiers 10 --qa-globale` (attendu : base [45,70] +10 QA = [45,80])
```
=== ETA CALCUL — MidasERP (RSI9/RSI11) ===
Type        : fix-multi-qa — Fix multi >5 fichiers avec QA globale
SOURCE      : docs/eta-matrice-calibration.md v1.0 (2027-01-02) — mettre à jour les DEUX

Calcul détaillé :
  - Base (Tableau 1) "Fix multi >5 fichiers avec QA globale" : [45, 70] min (N=3, confiance=0.75)
  - Volume fichiers : N=10
  -   -> aucun surcoût volume (<=20 fichiers)
  - QA globale 1600+ tests : +10 min sur borne probable => [45, 80] min

ETA nominal : [45, 80] min

Rappel E7 : consigner `ETA_decl=[optimale,probable] reel=R écart=%` à la fin de la mission (bus/finding).
Règle U4 : écart > ±50% (réel vs borne probable) => revue de matrice obligatoire.

ETA_decl=[45, 80] min base=fix-multi-qa fichiers=10 +QA-globale
```
Verdict : CONFORME ( [45,80] ).

#### Test 2 — `--type "ops git sensibles" --rejet-push`
```
=== ETA CALCUL — MidasERP (RSI9/RSI11) ===
Type        : ops-git-sensibles — Ops git sensibles (branches/stashes/refs/destructif)
SOURCE      : docs/eta-matrice-calibration.md v1.0 (2027-01-02) — mettre à jour les DEUX

Calcul détaillé :
  - Base (Tableau 1) "Ops git sensibles (branches/stashes/refs/destructif)" : [40, 60] min (N=1, confiance=0.70)
  - Incident coordination (STOP / push rejeté / rework) : +[10,20] min => [50, 80] min
  - Note : multiplicateur ×1.5-2.5 DÉJÀ intégré au type "Ops git sensibles" ; ne pas double-compter sauf incident supplémentaire.

ETA nominal : [50, 80] min

Rappel E7 : consigner `ETA_decl=[optimale,probable] reel=R écart=%` à la fin de la mission (bus/finding).
Règle U4 : écart > ±50% (réel vs borne probable) => revue de matrice obligatoire.

ETA_decl=[50, 80] min base=ops-git-sensibles +incident
```
Verdict : CONFORME (base [40,60] + incident [10,20] = [50,80] ; note anti-double-compte présente).

#### Test 3 — `--type "audit borne" --fichiers 30`
```
=== ETA CALCUL — MidasERP (RSI9/RSI11) ===
Type        : audit-borne — Audit lecture-seule <=20 fichiers (borne)
SOURCE      : docs/eta-matrice-calibration.md v1.0 (2027-01-02) — mettre à jour les DEUX

Calcul détaillé :
  - Base (Tableau 1) "Audit lecture-seule <=20 fichiers (borne)" : [15, 25] min (N=3, confiance=0.90)
  - Volume fichiers : N=30
  -   -> +3/+5 min (+5 min/10 fichiers au-dela de 20 ; opt=50% du prob) => [18, 30] min

ETA nominal : [18, 30] min

Rappel E7 : consigner `ETA_decl=[optimale,probable] reel=R écart=%` à la fin de la mission (bus/finding).
Règle U4 : écart > ±50% (réel vs borne probable) => revue de matrice obligatoire.

ETA_decl=[18, 30] min base=audit-borne fichiers=30
```
Verdict : CONFORME (+5 prob / +3 opt pour 10 fichiers au-delà de 20).

#### Test 4 — type invalide `--type "type-inexistant"` (exit 1)
Sortie : message `Erreur: type inconnu: "type-inexistant"` + liste complète des 10 types valides + coefficients + `EXIT:1`.
Verdict : CONFORME.

## Volet 3 — Intégration cycle (documentation ; AUCUNE modification d'automation — human-in-the-loop)

Le daemon `scripts/coord-automation.ts` et les automations existantes **ne sont pas modifiés** (human-in-the-loop, périmètre interdit).

### Usage opérationnel (reporting 30 min / attribution de mission)
- À l'attribution (COORD1) : choisir le type + coefficients, lancer :
  - `npx.cmd tsx scripts/eta-calcul.ts --type "<type>" [--fichiers N] [--qa-globale] [--parallele M] [--risque-modele] [--rejet-push]`
  - copier la ligne `ETA_decl=...` dans le message `[ORDRE]` / accusé.
- À la clôture (`[ETAT-FIN]`) : consigner `ETA_decl=[a,b] reel=R écart=%` (règle E7/U3).
- Revue matrice si écart > ±50% (U4).

### Exemples par chantier (ligne de commande type)
| Chantier | Commande |
|---|---|
| Audit borné 15 fichiers | `npx.cmd tsx scripts/eta-calcul.ts --type "audit borne" --fichiers 15` |
| Fix multi 10 fichiers + QA globale | `npx.cmd tsx scripts/eta-calcul.ts --type "fix multi" --fichiers 10 --qa-globale` |
| Ops git sensibles avec rejet push | `npx.cmd tsx scripts/eta-calcul.ts --type "ops git sensibles" --rejet-push` |
| Vague parallèle 3 agents (wall-clock) | `npx.cmd tsx scripts/eta-calcul.ts --type "fix multi" --fichiers 12 --qa-globale --parallele 3` |
| Diagnostic urgence risque quota | `npx.cmd tsx scripts/eta-calcul.ts --type "diagnostic-urgence" --risque-modele` |

### Snippet d'intégration future (RECOMMANDATION — non appliquée)
À intégrer dans une future vague (décision opérateur) dans le reporting 30 min / template d'ordre :
```
[ORDRE] <mission>
  ETA: $(npx.cmd tsx scripts/eta-calcul.ts --type "<type>" [coeffs])  -> reporter la ligne ETA_decl
[ETAT-FIN]
  ETA_decl=[a,b] reel=R écart=%  (E7)
```
Garde-fou : ne jamais "gommer" la fourchette en point unique (U2) ; ne jamais appliquer le x2-x3 quota au nominal.

## Volet 4 — Backlog produit ETA (v1.1 / v1.2 / v1.3) — PLAN, human-in-the-loop (GO opérateur requis)

**Décision opérateur gravée (à ne pas exécuter sans GO)** : plan ETA produit v1.1 (support ETA + disclosures statiques + alerte pro WhatsApp/Brevo) / v1.2 (readiness J-xx + projection quotas paliers « jours avant limite » + ETA async jobs + sell-out/pace MVP) / v1.3 (pilotage KPI ETA-vs-réel + onboarding ETA + sell-out avancé).

**Contrainte d'architecture (à graver)** : isolation par infrastructure par client => prédictions sur l'historique du PROPRE client (ou agrégats registre anonymisés) ; **cold-start = message honnête « pas d'estimation fiable »**, jamais de date inventée (pattern Borderless). Aucune fuite inter-client.

### 7 axes + lot disclosures mineurs

#### Axe 1 — v1.1 : Support ETA (ticket/SLA) + disclosures statiques
- Afficher une fourchette de délai de première réponse / résolution (pas un point) sur écran support + accusé ticket.
- Disclosures statiques : "délai indicatif, basé sur l'historique récent" + mention plage.
- Source : Management Science 2024 (fourchettes > point, N=5323, https://doi.org/10.1287/mnsc.2023.00137) ; NN/g (attentes >10s, feedback progression, https://www.nngroup.com/articles/designing-for-waits-and-interruptions/).
- Cold-start : <N tickets historiques => "pas d'estimation fiable pour l'instant".

#### Axe 2 — v1.1 : Alerte pro WhatsApp/Brevo (quota/limite proche)
- Alerte proactive (WhatsApp/Brevo) quand quota approche (paliers 70/80/90/100).
- Sources : LeadsNow ladder 70/80/90/100 + "jours avant limite" (https://leadsnow.ai/turn-saas-plan-limit-hits-into-upgrades/) ; RampSend projection linéaire + gardes (https://www.rampsend.com/blog/usage-limit-warning-email) ; Linqa WhatsApp −45% tickets (https://linqa.com/how-automated-whatsapp-messaging-cut-logistics-support-tickets-by-45/).
- Garde : opt-in/consentement canal, anti-spam (cooldown), pas de promesse de livraison.

#### Axe 3 — v1.2 : Readiness J-xx + projection quotas paliers ("jours avant limite")
- Projection linéaire consommation quota => "jours avant limite" + fourchette (pessimiste/median/optimiste) ; affichage J-xx readiness démo/mise en prod.
- Sources : LeadsNow (jours avant limite), RampSend (projection linéaire + gardes anti-bruit), Agentry `days_to_cap` (réf. backlog opérateur).
- Cold-start : historique insuffisant => "projection indisponible (historique insuffisant)".

#### Axe 4 — v1.2 : ETA async jobs (imports/exports/générations)
- ETA fourchette pour jobs longs (import/export, génération docs) : barre/progression + "temps restant estimé : ~X-Y min" ou "calcul en cours".
- Sources : NN/g (waits >10s => feedback + estimation ; incertitude => plage), AWS ML livraison (−40% appels WISMO analogues, https://aws.amazon.com/blogs/industries/how-to-predict-shipments-time-of-delivery-with-cloud-based-machine-learning-models/), Track123 −75% WISMO (principe transparence).
- Contrainte : jamais de date inventée ; si progression inconnue => spinner + "durée variable".

#### Axe 5 — v1.2 : Sell-out / pace MVP (billetterie/événement)
- Projection "sell-out probable dans [J1,J2]" / "rythme actuel" sur tableau de bord événement (MVP : projection linéaire sur rythme récent).
- Sources : TicketFairy sell-out forecast + « How sure is this? » (https://www.ticketfairy.com/guides/see-your-ticket-sales-pace-and-sell-out-forecast) ; NYBA demand forecasting (3 formes de courbes) ; Loft sell-out model (fourchette 1/√k, AUC 0.92, https://loft.ug/research-sellout-model).
- Cold-start : <seuil ventes/jours => "pas d'estimation fiable (ventes insuffisantes)".

#### Axe 6 — v1.3 : Pilotage KPI ETA-vs-réel + onboarding ETA
- Tableau de bord interne : ETA déclaré vs réel (écart %, biais) par type ; recalibrage gouverné.
- Onboarding : estimation "temps de mise en route" par étapes, fourchette.
- Sources : McConnell/Spolsky/Flyvbjerg (recherche 17 + 19) ; Heard onboarding estimates (churn 40% — motivation transparence onboarding) ; Rework 80% rule 35-40% conversion (seuils d'alerte).

#### Axe 7 — v1.3 : Sell-out avancé
- Modèle avancé (courbes non linéaires, saisons, capacité) au-delà du MVP linéaire ; toujours fourchette + indicateur de confiance "How sure is this?".
- Sources : NYBA (3 formes), Loft (incertitude 1/√k), TicketFairy (confiance affichée).

### Lot disclosures mineurs (transparence opérationnelle)
- **Rate-limit API** : exposer fenêtre de reset / date de rétablissement (header + doc API publique).
- **Retries webhooks** : politique de retry + prochain essai estimé (fourchette) visible côté admin.
- **Fenêtres maintenance** : annonce fenêtre + durée estimée [opt, prob] + heure de fin prévue.
- **RTO/RPO** : publiés (statique) + statut incident avec ETA rétablissement fourchette.
- **UniversalSign** : statut de signature/envoi + délai indicatif (si historique dispo) sinon "délai variable".
- **Quota Brevo** : "jours avant limite" (Axe 3) + alerte ladder (Axe 2) ; cohérent avec décision fail-open quota Brevo tracée (P1-B1).

### Contraintes non négociables (produit)
- **Isolation par infrastructure** : aucune donnée d'un client ne sert la prédiction d'un autre. Agrégats registre uniquement si anonymisés et explicitement décidés (human-in-the-loop).
- **Cold-start** : afficher "pas d'estimation fiable (historique insuffisant)" — JAMAIS de date inventée (pattern Borderless).
- **Fourchette > point** (Management Science 2024) ; indiquer la confiance ("How sure is this?").
- **Aucune promesse contractuelle** : libellé "indicatif / estimé".

## Volet 5 — R19 additionnel (outillage)

`docs/rsi-recherches/19-rsi11-eta-operationnelle.md` créé (3 sources) :
- S1 Flyvbjerg (2006) — Reference Class Forecasting (pratique).
- S2 McConnell (2006) — Software Estimation (fourchettes, cone of uncertainty, calibration).
- S3 Spolsky (2007) — Evidence-Based Scheduling (https://www.joelonsoftware.com/2007/10/26/evidence-based-scheduling/).
Synthèse : matrice = classes de référence ; script = lookup+ajustement traçable ; E7 = collecte réel/estimé.

## QA / Vérifications

| Vérification | Résultat |
|---|---|
| `git fetch origin` + gap HEAD..origin/main | 0 (HEAD local = 87005386) |
| `npx.cmd tsc --noEmit` global | **0 erreur** (exit 0) |
| `npx.cmd eslint scripts/eta-calcul.ts scripts/rsi-loop.ts` | **0 erreur** (exit 0) |
| tsconfig couvre `scripts/` | OUI (`include` contient `**/*.ts`) |
| Test `rsi-loop.ts --once` | PASS (exit 0, "Mode --once : passage unique termine, exit 0.") |
| Garde-fous rsi-rules/pending | HASH IDENTIQUES avant/après (preuves ci-dessus) |
| rsi-history.md | APPEND uniquement (+1430 octets) |
| Tests CLI eta-calcul (4 cas) | PASS (voir Volet 2) |

## Anomalies / limites
- Le run `rsi-loop.ts --once` a appendé une entrée dans `docs/rsi-history.md` (attendu). Cette modification est incluse dans le périmètre (append autorisé) et sera commitée dans le commit docs/preuve selon la séquence.
- Le script eta-calcul est un calculateur déterministe (pas de lecture d'historique réel, pas de Monte Carlo) — cohérent avec N petit ; recalibrage gouverné U3/U5.
- tsconfig couvre scripts/ (`**/*.ts`) => tsc global valide bien ces fichiers.
- Aucune modification d'automation/daemon (intentionnel, human-in-the-loop).

## ETA (règle E7)
- `ETA_decl=[30,45] min` (type: fix chirurgical/docs+script, périmètre borné 2 scripts + 3 docs ; risque faible ; pas de QA globale build/lint complet demandé hors tsc/eslint ciblé+global tsc)
- `ETA_reel` : à consigner au rapport final (agent).
- `écart` : calculé au rapport final.

## Sécurité / périmètre
- Aucun secret. Aucune modif hors périmètre. Pas de push force. Pas de pull/rebase/merge. Pas d'add global.
