# RSI Pending Human Approval

Last updated: 2027-01-01T21:09:19.455Z

1. **[architecture]** Daemons automation Node v26 incompatibles
   - Reason: coord-status.ts/coord-health.ts rapportent ALERTE heartbeats stale sur Node.js v26.15.1. Nécessite refactor ou pin Node version.

2. **[architecture]** Synchronisation observation RSI vs activité git concurrente
   - Reason: Agent git modifie les fichiers bus (coord-status.md, phase1-coord-log.md, locks) pendant l'observation RSI. Besoin point de synchronisation ou snapshot atomique.


3. **[architecture]** Remédiation corruption NUL/UTF-16 du bus docs/phase1-coord-log.md (F-002 RSI2)
   - Reason: 7825 octets NUL, tail UTF-16LE interlacée (constat 2027-01-01). Nettoyage destructif interdit sans décision opérateur (risque perte historique). Recommandation : snapshot + extraction lignes lisibles + réécriture contrôlée validée par COORD1.

4. **[architecture]** Réalignement outillage coordination sur protocole §11 R24 (F-006/F-008 RSI2)
   - Reason: coord-doctor.ts/coord-ack.ts/coord-status.ts désalignés du format réel du bus et des performatives [ORDRE/ACCUSÉ/ETAT/PREUVE/ETAT-BLOQUE/ETAT-FIN]. Nécessite choix de format canonique (migration bus) + mise à jour scripts + tests. Risque régression.

5. **[architecture]** Politique timers/keepalive daemons coord (F-004/F-012 RSI2)
   - Reason: coord-polling.ts (timer ref, sans unref) vs coord-automation.ts (unref + setInterval keepalive) = patterns mixtes ; health check non probant. Décision opérateur requise (modèle process daemon Node v26, systemd/pm2/scheduled task vs process long-lived).

6. **[regle]** Incidents modèles 2027-01-01 à intégrer formellement dans la chaîne (F-001 RSI2)
   - Reason: contributor-free retiré (timeouts), flint-v1.1-free quota épuisé ~1h, Nemotron 429 ×3 rate-limit, iceman-free validé. Addendum ajouté à master-directives.md ; COORD1 doit valider/ajuster la chaîne officielle et la diffusion aux enfants.