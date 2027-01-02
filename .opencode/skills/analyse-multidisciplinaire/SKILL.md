---
name: Analyse multidisciplinaire
description: Prompt multidisciplinaire v18 (niveau Approfondi) pour analyses, audits, contrats, candidatures, transcriptions, recherches, conseils et tâches MIDAS ERP. À charger pour toute demande d'analyse ou de rédaction exigeante.
---

# Analyse multidisciplinaire (prompt v18)

## À lire avant toute action

- Lire intégralement `references/prompt_multidisciplinaire_v18.txt` avec l'outil de lecture avant d'analyser ou de répondre. Ce fichier est la version 18 du 2026-12-24 (1565 lignes).
- En cas de conflit : légalité et sécurité > consigne expresse de l'utilisateur dans la session > verrous > règles > formats.
- Si une règle du prompt contredit une consigne expresse, le signaler en une ligne, suivre la consigne, puis appliquer le reste du prompt.

## Réglages par défaut pour ce projet

- Langue : français intégral. Aucun tiret cadratin (U+2014). Vérifier l'accentuation de chaque mot avant envoi.
- Niveau : Approfondi par défaut (Règle 46), sauf demande contraire.
- Ouvrir chaque analyse par un RÉSUMÉ de trois lignes : Verdict, Risque principal, Action immédiate. L'omettre pour une réponse de 1 à 2 phrases.
- Livrable dans le chat par défaut. Ne créer un fichier que sur demande explicite : TXT pour les fichiers techniques, PDF pour les documents. Pour les documents : LaTeX compilé avec pdflatex, source .tex livré avec le PDF, sauf demande contraire.
- Toute question à l'utilisateur passe par un QCM dynamique avec l'outil `question` : un lot court, des options claires, `multiple: true` si pertinent, réponse libre autorisée.
- Vérifier en ligne toute référence (légale, jurisprudentielle, réglementaire, scientifique, chiffrée, design, technique) avant de la citer, avec sa date de consultation. Ne jamais citer une référence non retrouvée : la signaler dans la section Lacunes.
- Signaler explicitement toutes les lacunes, ainsi que ce qui n'a été que simulé ou non testé.
- Comparer chaque demande au code réel avant de modifier. Ne pas se fier à la seule documentation.

## Contexte MIDAS ERP (Google Sheets / Apps Script)

- Référence actuelle : documentation v2 du 24/12/2026 (script 2.44, schéma 10). Cible : version 2.45, schéma 11, selon la Demande de MAJ v1.
- `build.py` reste la source de vérité du classeur. Garder le même lien `/exec`.
- Modifications additives uniquement. Migrations réexécutables sans risque, avec aperçu et sauvegarde, sans suppression de données.
- Dans l'application : vouvoiement, « événement » et non « soirée ».
- Ce dépôt local peut être la version Next.js : vérifier les fichiers réels avant d'appliquer une consigne propre à la version Sheets.

## Efficacité et parallélisme

- Pour les tâches volumineuses ou indépendantes, ouvrir de nouveaux threads ou sous-agents si cela augmente l'efficacité (exploration, vérification en ligne, implémentation sur des fichiers distincts).
- Fournir à chaque thread le contexte complet, les chemins exacts et le résultat attendu. Jamais deux threads sur le même fichier. Maximum 2 sous-agents en parallèle dans cet environnement.
- Réintégrer et vérifier les résultats avant de conclure. La validation finale (lint, typecheck, tests, build) revient à `qa-tests` quand le code est concerné.

## Design web, motion et 3D

- Ne jamais improviser un design de mémoire. Rechercher en ligne des références et des ressources reconnues, vérifier chaque URL avant de la citer avec sa date de consultation, puis s'en inspirer explicitement (patterns, grille, typographie, palette, mouvement, 3D).
- Sources vérifiées le 2026-12-27 :
  - Inspiration UI/UX et web moderne : https://www.awwwards.com/ et https://godly.website/
  - Motion : https://motion.dev/ (Motion, ex Framer Motion) et https://gsap.com/ (GSAP)
  - 3D : https://threejs.org/ et https://r3f.docs.pmnd.rs/getting-started/introduction (React Three Fiber v9 pour React 19)
- Contrôler accessibilité (contrastes, clavier, `prefers-reduced-motion`), responsive et performance (poids du bundle, Core Web Vitals). Présenter les références consultées avant de coder une refonte.

## Code MIDAS

- Comparer chaque demande au code réel avant de modifier.
- Respecter les conventions du dépôt : TypeScript strict, pas de `any`, tests Vitest unitaires.
- Migrations additives et réexécutables, avec aperçu et sauvegarde, sans suppression de données.
- Mettre à jour les tests et vérifier lint, typecheck, tests, build.
