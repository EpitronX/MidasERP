# Constats sécurité routes (lot 5) — 2026-12-28

## Conformes / notes
- `api/utilisateurs` GET/POST: verifierDroit lecture/ecriture, Zod, mdp requis création, hash, jamais hash exposé, filtre role editeur en GET, 409 unicité email.
- `api/questionnaires` GET/POST: verifierDroit, Zod; POST set createdBy depuis session (nullable).
- `api/questionnaires/[id]/questions` GET/POST: verifierDroit questionnaires lecture/ecriture, Zod; pas de vérif existence questionnaire; id route non validé.
- `api/evenements` GET/POST: verifierDroit, GET scopé clauseResponsable, POST Zod + audit + effets (diffusion/notif/webhook).
- `api/whatsapp-groupes` GET/POST: verifierDroit + Zod.
- `api/whatsapp-groupes/[id]`: PATCH verifierDroit écriture + Zod partial; DELETE via supprimerParId.
- `api/chatter` GET/POST: RBAC via tableDroitPour+verifierDroit, validation entité+Zod, auteur=session.userId, mentions filtrées utilisateurs existants.
- `api/export/contacts` (chemin réel): verifierDroit lecture + clauseResponsable, export CSV PII sans pagination.
- `api/erreurs` GET/POST: verifierDroit lecture/ecriture, Zod, userId dérivé session (pas du body), GET limité 500.

## Écarts convention (à valider)
- `api/moi/paiements` GET: session+role artiste ad hoc (pas verifierDroit), scope artisteId OK.
- `api/moi/documents` GET: session+role artiste ad hoc, scope artisteId+types+non retiré; commentaire "signés" non appliqué par filtre.

## Inexistants
`api/campagnes`, `api/modeles-email`, `api/relances`, `api/export/evenements` (réel sous contacts/export), `api/demandes-amelioration` racine, routes v1 questionnaires/reservations/stock/disponibilites.

Rien d'autre.