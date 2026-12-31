# Lock audit — rls.ts + texte-riche.ts

- **ID** : `coord-20261230-153132-hdz4`
- **Cible** : `src/lib/rls.ts`, `src/lib/texte-riche.ts` (+ leurs tests `src/lib/rls.test.ts`, `src/lib/texte-riche.test.ts` en lecture seule)
- **Statut** : libéré
- statut: libéré
- Libéré: 2026-12-30T21:53:21Z — constats consolidés dans le rapport
- **Libération** : libéré par COORD1 — TTL dépassé (325 min), aucune tâche EN_COURS dans la file, accord COORD1 écrit 2026-12-30T20:57:00Z — ré-acquisition exigée avant reprise
- **Ouvert (ISO)** : 2026-12-30T15:31:32Z
- **Fermé (ISO)** : 2026-12-30T20:57:00Z
- **Mode** : AUDIT P1/P2/P3 LECTURE SEULE — aucun code modifié, aucun rapport docs/ (retour inline)
- **Périmètre** : analyse de sécurité des 2 helpers critiques (filtrage responsable RLS + garde XSS `rendreTexteRiche`), grep des usages/appelsants, couverture des 5 `dangerouslySetInnerHTML`.
- **Note** : locks précédents couvrant ces fichiers (`lock-t046b-audit-recon.md`, `lock-audit-e9ad-echanges-id-route.md`) sont statut=libéré.
