# Phase 1 : Architecture registre-client (D13)

## Principes D13 — Non bloquant

- **Toute communication vers le registre central est non bloquante** : si le registre est indisponible ou mal configuré, l'application cliente doit continuer à fonctionner en mode dégradé.
- **Aucune exception levée** sur l'absence de `REGISTRE_URL` ou `CLIENT_ID` ; la fonction retombe sur ses valeurs de repli.
- **Retours explicites** : chaque appel renvoie `undefined` ou un résultat structuré `{ disponible: false, raison: "..." }` au lieu de faire planter l'UI.

## Points de connexion

| Variable       | Utilisation                                                            | Exemple                        |
| -------------- | ---------------------------------------------------------------------- | ------------------------------ |
| `REGISTRE_URL` | URL de base du registre central (ex: `https://registre.midas-erp.com`) | `https://registre.example.com` |
| `CLIENT_ID`    | Identifiant unique du conteneur client                                 | `client-42`                    |

## Pattern de repli (registre-cache.ts)

1. **Vérification cache** : si une réponse récente existe (TTL 5 min), on l'utilise immédiatement.
2. **Requête vers registre** : `GET {REGISTRE_URL}/api/licence/verifier?clientId={CLIENT_ID}` avec l'en-tête requis `x-cle-interne` (sinon 401) et timeout 3 s.
3. **Succès** → mise à jour du cache, retour du résultat.
4. **Échec (network, 404, 403, timeout)** → retour `undefined` → utilisation de la valeur par défaut du `repliEnvVar` (variable d'environnement).
5. **Développement sans registre** : si aucune valeur cache ni valeur env n'est définie, le comportement par défaut est `false` (désactivé), ce qui est acceptable en local.

## Gestion des codes d'état

- **404** → registre inconnu / client non enregistré → repli vers valeur par défaut.
- **403** → client non autorisé → repli vers valeur par défaut.
- **Timeout / network error** → repli immédiat vers cache ou défaut.
- **Toute autre erreur** → repli vers cache/défaut, jamais d'exception non attrapée.

## Isolement infrastructurel

- Le registre central est un déploiement unique (VPS + Traefik).
- Chaque conteneur client le rejoint via `REGISTRE_URL + CLIENT_ID`.
- **Pas de filtre `client_id` applicatif** sur les tables métier du registre : l'isolation est infra (conteneurs séparés), pas au niveau SQL.
- Les tables du registre central (`src/db/schema.ts`) gèrent clients, abonnements, tarifs, clés API.
- Les tables métier client (`src/db/schema-metier.ts`) sont propres à chaque conteneur client.

## Extensions existantes

- `src/lib/registre-cache.ts` — vérificateur de caractéristique (palier payant, option...) avec cache + repli env.
- `src/lib/modules-client.ts` — exécution distante de modules store, échec explicite (message "module indisponible") jamais bloquant.
- `src/lib/sav-registre.ts` — API tickets SAV, même logique non bloquante.
- `src/lib/vitrine-portfolio.ts` — utilisation de `creerVerificateurRegistre` pour activer/désactiver le portfolio.

## Bonnes pratiques à respecter

- Jamais de `try/catch` non structuré : toujours retourner `undefined` ou un type résultat explicite.
- Toujours prévoir une valeur de repli `repliEnvVar` en variable d'environnement (voir `.env.example`).
- Les nouveaux appels vers le registre suivent le même pattern : vérifier `REGISTRE_URL + CLIENT_ID` en premier, sinon retour `undefined`.
- En cas de modification du pattern, mettre à jour `registre-cache.ts` (factorisé) plutôt que de dupliquer la logique.
