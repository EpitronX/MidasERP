# Constats sécurité routes (lot 23) — 2026-12-28

## Conformes / cadrés
- `api/webhooks/abonnements` GET/POST: verifierDroit lecture/ecriture, POST Zod, secret généré serveur; GET masque secret; POST renvoie secret en clair une seule fois.
- `api/webhooks/abonnements/[id]` PATCH/DELETE: PATCH verifierDroit ecriture + Zod partial + refuse payload vide + réponse sans secret; DELETE via supprimerParId.
- `api/releves-bancaires/import` POST: verifierDroit ecriture, fichier requis (FormData), limite 5 Mo, format CSV/OFX par extension, parsing serveur, rejet si 0 ligne, insertion transactionnelle, trace `importeParId`.

## Webhook externe
- `api/webhooks/universign` POST: auth par signature JWS (`x-jws-signature`) sur corps brut; rejet 400 si signature invalide; JSON + Zod validés; ack 200 idempotent si non `completed`/déjà signé/introuvable; vérifie statut transaction côté prestataire; écrit PDF signé (nom UUID) puis MAJ DB avec compensation (suppression fichier si échec DB). Pas de rate limit/contrôle source visible dans la route.

Rien d'autre.