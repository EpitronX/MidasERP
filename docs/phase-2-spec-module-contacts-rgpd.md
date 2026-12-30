# Spécification fonctionnelle — Contacts & consentements RGPD

## Objectif
Gestion des contacts, consentements, export/anonymisation des données personnelles.

## Rôles et droits (matrice RBAC)
| Rôle | lecture contacts | écriture contacts | suppression contacts | export contacts | anonymisation |
|------|----------------|------------------|---------------------|-----------------|---------------|
| administrateur | ✅ | ✅ | ✅ | ✅ | ✅ |
| gestionnaire | ✅ | ✅ | ✅ | ✅ | ✅ |
| mc | ✅ | ❌ | ❌ | ❌ | ❌ |
| artiste | ❌ (scopé contactId) | ❌ | ❌ | ❌ | ❌ |
| pilotage | ✅ (KPI questionnaires uniquement) | ❌ | ❌ | ❌ | ❌ |
| editeur | ❌ | ❌ | ❌ | ❌ | ❌ |

## Verrouillage COORD3 batch2
Les routes suivantes sont verrouillées et ne doivent pas être modifiées sans preuve de libération :
- src/app/api/contacts/route.ts, [id]/route.ts
- src/app/api/contacts/export/route.ts, import/route.ts
- src/app/api/documents/[id]/route.ts

## Règles métier
- Consentement RGPD traçable (date, version, canal).
- Export des données personnelles d'un contact.
- Anonymisation irréversible sur demande.
- Pas de suppression de données sans hypothèse écrite (garde-fou D13).

## Endpoints API
- GET /api/contacts, /api/contacts/[id]
- POST /api/contacts, PATCH /api/contacts/[id]
- DELETE /api/contacts/[id]
- GET /api/contacts/export, POST /api/contacts/import

---
Statut : À faire (verrou COORD3 — ne pas coder les routes verrouillées)