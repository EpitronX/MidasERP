# Audit UI — modules contacts, paiements, evenements, budget, pilotage

Date : 2026-12-28
Périmètre : `src/app/contacts/**`, `src/app/paiements/**`, `src/app/evenements/**`, `src/app/budget/**`, `src/app/pilotage/**`
Recherche limitée à : boutons/liens inertes, formulaires incomplets (submit sans handler, validation absente), placeholders visibles, états vides manquants.
Hors périmètre : design/couleurs, TODO/FIXME/loading-error déjà audités.

## Constats

| # | Fichier:ligne | Catégorie | Priorité | Constat | Correction suggérée |
|---|---|---|---|---|---|
| 1 | `src/app/evenements/[id]/diffusion-checklist.tsx:35-41,69-71` | État vide / chargement | P1 | Si le `fetch` échoue (`!reponse.ok`), `charger()` retourne sans rien modifier : `lignes` reste `null` et l'écran reste bloqué sur « Chargement de la diffusion... » indéfiniment, sans message d'erreur ni bouton réessayer. | Ajouter un état `erreur` + message `role="alert"` et un bouton « Réessayer » ; afficher un état vide si `lignes.length === 0`. |
| 2 | `src/app/evenements/[id]/diffusion-checklist.tsx:47-67` | Formulaire incomplet / validation absente | P2 | `basculer` et `changerUrl` ignorent la réponse HTTP (`await fetch` sans vérifier `reponse.ok`) : aucune remontée d'erreur à l'utilisateur, et la case/URL peut diverger de l'état serveur. `changerUrl` est déclenché à chaque frappe (`onChange`) **et** au `onBlur` (double PATCH, sans debounce). | Vérifier `reponse.ok`, afficher une erreur ; ne PATCH qu'au `onBlur` (ou debounce) et mettre à jour l'état local de façon optimiste avec rollback. |
| 3 | `src/app/evenements/[id]/diffusion-checklist.tsx:98-120` | État vide manquant | P3 | Aucun cas `lignes.length === 0` : le tableau est rendu avec un `<tbody>` vide sans message. | Afficher « Aucune plateforme de diffusion configurée ». |
| 4 | `src/app/contacts/page.tsx:22-32` | État vide manquant | P2 | `liste.map(...)` sans cas vide : tableau sans ligne ni message si aucun contact. | Ajouter un état vide (« Aucun contact pour le moment »). |
| 5 | `src/app/paiements/page.tsx:36-49` | État vide manquant | P2 | Aucun état vide quand `liste` est vide. | Ajouter un message + lien vers `/paiements/nouveau`. |
| 6 | `src/app/budget/page.tsx:23-33` | État vide manquant | P2 | Aucun état vide quand la table `budget` est vide. | Ajouter un message + lien vers `/budget/nouveau`. |
| 7 | `src/app/evenements/page.tsx:62-92` | État vide manquant | P2 | Aucun état vide, en particulier quand le filtre `?diffusion=retard` ou `?archives=1` ne retourne rien (tableau vide sans explication). | Ajouter un message distinct selon le filtre actif. |
| 8 | `src/app/evenements/page.tsx:42-52` | Lien cassé / navigation incomplète | P2 | Les liens de filtre écrase l'autre paramètre de recherche : « Voir les retards de diffusion » retire `archives=1`, « Voir aussi les événements archivés » retire `diffusion=retard`. Les combinaisons de filtres sont inaccessibles. | Construire les href en conservant le paramètre complémentaire (`URLSearchParams`). |
| 9 | `src/app/contacts/[id]/contact-form.tsx:144` | Placeholder / texte corrompu visible | P1 | Le libellé affiché est `T?l?phone` (mojibake d'encodage), visible par l'utilisateur. | Corriger en `Téléphone` et vérifier l'encodage UTF-8 du fichier. |
| 10 | `src/app/contacts/nouveau/page.tsx:100-126` | Formulaire incomplet | P2 | Le formulaire de création n'expose pas le champ `telephone` présent dans le formulaire d'édition (`contact-form.tsx:17,143-146`) : un téléphone ne peut être saisi qu'après création. | Ajouter le champ Téléphone (état + input + payload POST) en cohérence avec l'édition. |
| 11 | `src/app/contacts/nouveau/page.tsx:100-106` | Validation absente | P3 | Champ Email non `required` alors que la fiche existe sans contrainte côté client (le nom est requis, l'email non) ; comportement à confirmer côté API, sinon risque de 400 générique. | Confirmer la règle métier et rendre cohérent client/API. |
| 12 | `src/app/paiements/paiement-form.tsx:75-146` | Validation absente | P2 | Aucun champ requis : un paiement peut être créé sans événement, sans artiste et sans montant (tous envoyés `null`). En cas d'échec, le message est générique (« Impossible d'enregistrer le paiement. ») et ignore `corps.error` renvoyé par l'API. | Rendre montantSaisi requis (ou exiger événement/artiste), et afficher `corps?.error` comme dans les autres formulaires. |
| 13 | `src/app/budget/budget-form.tsx:66-67` | Formulaire incomplet / validation absente | P2 | `sens` est un `<input>` texte libre alors que la logique du pilotage compare `sens === "entree"` (`pilotage/page.tsx:192`, `budget-form.tsx` n'aide pas à la saisie) : toute autre valeur fausse silencieusement le calcul « Solde budgété ». | Remplacer par un `<select>` avec les valeurs attendues (`entree` / `sortie`, libellés Recette/Dépense). |
| 14 | `src/app/budget/budget-form.tsx:32-38,69-77` | Validation incohérente | P3 | `montantPrevu` est `required` dans l'UI mais le payload envoie `undefined` s'il est vide, et la ligne d'édition envoie `annee: Number(annee)` sans borne (année type `0` ou `999999` acceptée). | Ajouter `min`/`max` sur l'année et aligner le payload sur le champ requis. |
| 15 | `src/app/evenements/nouveau/page.tsx:36-52` | Formulaire incomplet | P3 | Le formulaire de création ne propose ni `statut`, ni options de communication, contrairement à `evenement-form.tsx` ; en cas de 400 API, le message est générique et ignore `corps.error`. | Afficher le message serveur et confirmer que les valeurs par défaut suffisent pour la création. |
| 16 | `src/app/pilotage/page.tsx:244-256,341-346` | État vide manquant | P3 | Les graphiques conditionnels disparaissent silencieusement quand il n'y a aucune donnée ; aucune mention « aucune donnée sur la période » ni distinction entre absence de données et erreur. | Afficher un texte d'état vide à la place du bloc masqué. |

## Synthèse

- P1 : 2 (chargement bloqué de la checklist de diffusion, libellé `T?l?phone` corrompu)
- P2 : 10 (états vides de listes, filtres d'événements qui s'écrasent, champs manquants, validation abaissée, `sens` en texte libre)
- P3 : 4 (cas limites, messages d'erreur génériques, états vides secondaires)
- Aucun bouton `onClick` vide ni `href="#"` détecté dans le périmètre ; tous les `onSubmit` sont reliés à un handler et les liens de navigation pointent vers des routes valides (hors écrasement de query params signalé).
