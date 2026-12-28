# Sécurité clé interne (Phase 1)

- **`timingSafeEqual`** – Utilisé côté serveur pour comparer les clés API de façon sécurisée contre les attaques par timing.
- **Erreur 503 (service unavailable)** – Réponse générique renvoyée lorsque la variable d'environnement requise (ex. `API_PUBLIQUE_CLE_INTERNE`) est manquante ou vide, sans révéler le nom de la variable.
- **Erreur 401 (non autorisé)** – Renvoyée lorsque la clé fournie est invalide, inconnue ou ne passe pas la vérification.
- **Tests Vitest** – Un jeu de tests unitaires est présent dans `src/lib/__tests__/cle-interne.test.ts` (ou équivalent) couvrant ces trois scénarios.
