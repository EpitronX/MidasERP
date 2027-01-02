# Rubrique qualité des audits RSI — MidasERP (v1.0)

**Date** : 2027-01-02  
**Statut** : OFFICIEL — applicable à tout audit RSI à partir de RSI-15.  
**Objet** : mettre fin aux scores sans barème, aux sous-scores inventés et aux verdicts non vérifiables.  
**Sources R19** : `docs/rsi-recherches/34-rsi15-meta-methode.md` (ISO/IEC 25010, Nielsen heuristics, DORA, Google SRE postmortem, NIST SP 800-55 / rubriques).

---

## 1. Bandes de score (barème officiel)

Le score global est calculé par la grille §2 (0-100). La bande donne le sens décisionnel. **Un score sans grille remplie est invalide.**

| Bande | Libellé | Descripteurs observables (tous doivent être globalement cohérents) | Décision |
|---:|---|---|---|
| 0-40 | **CRITIQUE** | Périmètre couvert < 50 % OU aucune preuve vérifiable OU P0 bloquants évidents non identifiés. Pas de base SHA / méthode absente. Constats invérifiables. | Audit inutilisable — à refaire. |
| 41-60 | **INSUFFISANT** | Couverture partielle, preuves éparses ou non reproductibles, causes racines absentes, aucun scénario d'usage, aucun plan de re-vérification. Limites non déclarées. | Décision risquée — compléter avant arbitrage. |
| 61-75 | **CORRECTIBLE** | Périmètre majoritairement couvert, preuves présentes mais inégales, causes racines sur une partie des constats, scénarios d'usage/re-vérif manquants ou partiels. Limites partiellement déclarées. | Utilisable avec réserves explicites. |
| 76-89 | **BON** | Périmètre annoncé couvert et délimité (hors-périmètre nommé). Preuves solides (fichier:ligne / commande / byte-check / log). Causes racines sur les principaux constats. Scénarios P0/P1 présents. Plan de re-vérification défini. Limites explicites. | Décision fiable. |
| 90-100 | **EXCELLENT** | Couverture exhaustive du périmètre annoncé. Preuves reproductibles (byte/commande/log/capture). Causes racines + impact chiffré quand possible. Scénarios P0/P1 systématiques. Re-vérification indépendante planifiée ou exécutée. Actionnable 1 fichier/agent. Limites + hors-périmètre explicites. Zéro dette de méthode. | Référence. |

**Justification du choix des seuils** : alignement sur une rubrique à 5 niveaux (S5) lisible en pilotage (rouge/ambre/jaune/vert/bleu). Le seuil 90 est volontairement exigeant (excellence = méthode complète, pas « beaucoup de constats »). Le seuil 76 marque le plancher « décision fiable ».

---

## 2. Grille commune 6 dimensions (obligatoire)

Chaque audit RSI note **les 6 dimensions** (0-100 chacune) puis calcule le score global pondéré. **Interdit d'inventer d'autres sous-scores ad hoc sans les rattacher à cette grille.** Des sous-scores domaine (ex. « P0 démo 23/25 ») sont autorisés uniquement en **complément** s'ils sont rattachés à une dimension.

| # | Dimension | Poids | Ce qui est mesuré (observable) | 0 (absent) | 50 (partiel) | 100 (plein) |
|---:|---|---:|---|---|---|---|
| D1 | **Couverture** | 20 % | Périmètre annoncé vs réellement couvert ; fichiers/zones/flux énumérés ; hors-périmètre explicite. | Périmètre flou / <50 % couvert. | Couverture majoritaire, hors-périmètre flou. | Périmètre borné, inventaire exhaustif de la zone annoncée, hors-périmètre nommé. |
| D2 | **Profondeur analytique** | 15 % | Cause racine (pas seulement symptôme) ; corrélations/patterns ; alternatives/risque de régression. | Liste de symptômes. | Quelques causes racines, pas de corrélation. | Cause racine par écart majeur, patterns, alternative évaluée. |
| D3 | **Preuves** | 20 % | Excerpt fichier:ligne, commande + sortie, byte-check, SHA/base, capture/log. Reproductible par un tiers. | Affirmations sans preuve. | Preuves partielles / non reproductibles. | Preuve reproductible par constat clé (chemin/ligne/commande/byte). |
| D4 | **Impact utilisateur** | 15 % | Scénario d'usage concret par P0/P1 (« quand <rôle> fait <action>, il se passe <conséquence> ») ; sévérité liée à l'usage réel ; heuristique UX si UI (Nielsen). | Aucun impact utilisateur. | Impact mentionné génériquement. | Scénario par P0/P1 + sévérité usage + (UI) heuristique violée. |
| D5 | **Vérifiabilité** | 15 % | Plan de re-vérification (comment prouver le fix) ; critère de clôture ; test/commande/capture attendu ; re-vérif indépendante si fix appliqué. | Aucune vérification proposée. | « Relancer les tests » générique. | Plan de re-vérif par item prioritaire, critère de clôture binaire, responsable/canal. |
| D6 | **Actionnabilité** | 15 % | Items atomiques (1 fichier/agent quand code), priorité P0-P3, ETA/E7, owner, recommandation concrète. | Recommandations vagues. | Priorités présentes mais items larges. | Item atomique, priorisé, ETA, fichier/agent, prêt à déléguer. |

**Formule** : `Score = 0.20*D1 + 0.15*D2 + 0.20*D3 + 0.15*D4 + 0.15*D5 + 0.15*D6` (arrondi entier).

**Règle** : toute dimension < 50 impose une **limite bloquante** explicitée dans le verdict (le score global ne peut pas masquer un trou structurel).

---

## 3. Éléments OBLIGATOIRES par finding RSI

Chaque `docs/rsi-findings/rsi*.md` doit contenir (section explicite) :

1. **Contexte** : périmètre, date, auteur/modèle, demande opérateur, dépendances.
2. **Méthode + base** : commandes exécutées, mode (statique/runtime), **base SHA / ref git** vérifiée (`git rev-parse --short HEAD` / `origin/main`), périmètre de lecture.
3. **Constats** : un constat = `id + sévérité (P0-P3) + fichier:ligne/preuve + description`. Preuve = excerpt/commande/byte-check (pas de paraphrase seule).
4. **Scénario d'usage utilisateur (obligatoire pour chaque P0/P1)** : « Quand <rôle/persona> fait <action>, alors <ce qui se passe réellement> au lieu de <attendu> ; impact = <conséquence métier/UX/sécurité>. »
5. **Impact** : sévérité justifiée ; chiffré si possible (nb fichiers, nb routes, % pages, ms, utilisateurs touchés).
6. **Limites explicites** : ce qui N'A PAS été vérifié (stack non monté, runtime absent, périmètre exclu, incertitude). Aucune limite tue = à déclarer.
7. **Plan de re-vérification** : pour chaque fix proposé/appliqué, comment prouver le fix (commande, test, capture, re-audit ciblé, SHA de preuve) + qui vérifie (indépendant du producteur).
8. **ETA / E7** : `ETA_decl=[opt,prob]` en tête ou en fin + `reel=... écart=%` à la clôture (règle E7).
9. **Verdict** : score global + grille 6 dimensions remplie + bande + décision GO/NO-GO/conditionnel.

Template minimal (à copier) :

```md
## Contexte
## Méthode et base (SHA/ref)
## Constats (preuves)
## Scénarios d'usage (P0/P1)
## Impact
## Limites
## Plan de re-vérification
## ETA / E7
## Verdict (grille 6 dimensions + score)
```

---

## 4. Règle runtime obligatoire (dès stack disponible)

- **Règle** : un audit « qualité livrable » doit inclure, dès qu'un stack est disponible, au minimum : rendu navigateur (capture), vérification console/réseau, **Lighthouse (CWV/Perf/Best Practices/SEO/A11y)** sur les surfaces publiques clés, et pour les flux critiques un smoke **k6 p95** ou équivalent. 
- **Si le stack N'EST PAS monté** (cas actuel fréquent) : l'audit est autorisé en mode **statique seulement** MAIS doit (a) le déclarer en **LIMITATION BLOQUANTE** dans le verdict, (b) fournir un **plan runtime** précis (commandes, pages à capturer, seuils p95/LCP/INP/CLS), (c) ne peut pas prétendre au niveau EXCELLENT sur D4/D5 ni conclure « zéro erreur runtime ».
- **Interdit** : affirmer « démo zéro erreur » sans exécution runtime. La preuve statique vaut pour la structure, pas pour le rendu.

---

## 5. Règle byte-check encodage (obligatoire avant verdict)

- **Déclencheur** : tout constat d'« encodage cassé / mojibake / UTF-8 / BOM ».
- **Obligation** : preuve **byte-level** AVANT verdict (ex. lecture hex des premiers octets / détection U+FFFD / `Format-Hex` / `python -c` / script node de contrôle). Ne jamais conclure sur le seul rendu console (cp1252) ni sur un aperçu terminal.
- **Motif** : 5 faux positifs/mojibake constatés (RSI6c D1, FIX-UI, RSI10, RSI12a P0-04, PG-01, F1) + BOM Set-Content (V-MAQ-4), UTF-16 PowerShell.
- **Preuve attendue** : « bytes/grep U+FFFD = N sur fichier X (SHA) » ou capture hex. Un verdict encodage sans byte-check = **D3 invalide**.

---

## 6. Règle de re-vérification indépendante (FIX)

- Tout FIX (code ou doc) déclaré « résolu » doit être **re-vérifié** par un audit/agent **indépendant du producteur** avant clôture définitive.
- La preuve de clôture = référence au commit/SHA + commande de vérification + résultat. « CI verte » suffit pour la non-régression build/lint/test, mais **pas** pour la conformité fonctionnelle/UX d'un P0 (nécessite relecture ciblée ou test du scénario).
- Statuts autorisés : `OUVERT` → `CORRIGÉ (à re-vérifier)` → `VÉRIFIÉ (preuve: <sha/commande>)` / `RÉSIDUEL`.

---

## 7. Grille rétroactive (calibration) — 3 audits re-notés

> Re-notation honnête sur la base des documents existants (lecture statique, 2027-01-02). Objectif : montrer l'écart ancien/nouveau, pas de réécriture de l'historique. Les scores « legacy » sont ceux publiés.

| Audit (legacy) | D1 Couverture (20) | D2 Profondeur (15) | D3 Preuves (20) | D4 Impact utilisateur (15) | D5 Vérifiabilité (15) | D6 Actionnabilité (15) | **Score grille** | Legacy | Écart | Lecture |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| **RSI14-F1** code (rsi14f1-code-fichier-fichier) | 90 | 75 | 90 | 40 | 70 | 90 | **77/100 (BON)** | 87 | -10 | Très bon inventaire/preuves/actionnabilité ; mais aucun scénario d'usage utilisateur (audit code pur) et re-vérif runtime absente. Le 87 legacy surpondérait la couverture. |
| **RSI13** revalidation qualité | 85 | 75 | 85 | 45 | 70 | 65 | **72/100 (CORRECTIBLE)** | 90 | -18 | Bonne re-vérification P0 contre SHA + byte-check. Mais sous-scores inventés, pas de scénarios d'usage, pas de runtime, re-vérif « relancer CI » générique, backlog non atomisé 1 fichier/agent. Le 90 legacy masquait les trous D4/D5/D6. |
| **GAP-2** qualité v1.2 (gap2-qualite-v12) | 80 | 75 | 70 | 55 | 45 | 75 | **68/100 (CORRECTIBLE)** | n/a (non scoré ; prompt citait 56 comme repère) | n/a | Bonne couverture 5 volets et priorisation top 15. Faiblesses : pas de scénario d'usage par item P0/P1, preuves parfois référentielles (« voir F2/RSI12A ») plutôt que rejouées, pas de plan de re-vérif par candidat, statique only. Utile comme backlog, pas comme audit « qualité prouvée ». |

**Calcul détaillé (exemple RSI13)** : 0.20*85 + 0.15*75 + 0.20*85 + 0.15*45 + 0.15*70 + 0.15*65 = 17 + 11.25 + 17 + 6.75 + 10.5 + 9.75 = **72.25 → 72**.

**Enseignement** : les scores legacy étaient gonflés par (a) l'absence de dimension Impact utilisateur, (b) l'absence d'exigence de re-vérification/fix-prouvée, (c) des sous-scores ad hoc. La grille 6D rend les audits comparables et empêche qu'un audit « statique, sans scénario, sans re-vérif » atteigne 90.

---

## 8. Application immédiate

- À partir de **RSI-15**, tout audit renseigne la grille §2 dans son verdict.
- Les audits en cours (ex. RSI-PERF) doivent au minimum déclarer leurs limites §4/§7 et fournir un plan de re-vérif.
- La fusion des règles proposées (Q1-Q6) dans `docs/rsi-rules.md` est faite par **COORD1 en consolidation** (ce doc est la source de vérité en attendant ; ne pas modifier `rsi-rules.md` en parallèle).
- Référence croisée : `AGENTS.md` R19 (recherche en ligne), R18 (validation 100%), R23 (vérification des actions déléguées), RSI-TO (résilience modèle).