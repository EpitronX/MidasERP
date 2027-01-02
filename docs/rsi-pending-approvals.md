# RSI Pending Human Approval

Last updated: 2027-01-02T00:09:19.852Z

1. **[architecture]** Daemons automation Node v26 incompatibles
   - Reason: coord-status.ts/coord-health.ts rapportent ALERTE heartbeats stale sur Node.js v26.15.1. Nécessite refactor ou pin Node version.

2. **[architecture]** Synchronisation observation RSI vs activité git concurrente
   - Reason: Agent git modifie les fichiers bus (coord-status.md, phase1-coord-log.md, locks) pendant l'observation RSI. Besoin point de synchronisation ou snapshot atomique.


## RSI5 revalidation v1.0.1 (2027-01-02, HEAD d876c0a)

3. **[securite/P0]** RSI3b F5-01 — Contradiction auth routes /api/cles-api* (session+cle interne) vs usage S2S client conteneur
   - Reason: Re-valide RSI5 comme NON RESOLU. Risque 401 flux S2S ou surface mal bornee. Separer surface S2S (cle interne + binding clientId) / surface UI admin (session+RBAC). Hors lot correctifs v1.0.1.

4. **[securite/P1]** RSI3b F5-03 — Revocation client fail-open bornee (~5 min) sur jetons signes
   - Reason: NON RESOLU. Risque residuel accepte D13 mais fenetre exposition apres revocation cle compromise; definir metrique staleness/alerte/politique fail-closed scopes eleves.

5. **[securite/P1]** RSI3b F6-01 — Revocation session in-memory non partagee/perdue au restart
   - Reason: NON RESOLU. Decision archi requise (store partage / invalidation).

6. **[securite/ux P1]** RSI3b F6-02/F6-03 + F7-01 — Login atomique/cookie-CSRF + validation inline formulaires R22
   - Reason: NON RESOLUS. A planifier (P1 securite/UX).

7. **[regle/config]** Garde-fous fiabilite verifications agents (GV-01..GV-07, RSI5)
   - Reason: 4 incidents 2027-01-02 (tsc local vs CI rouge, CDN stale, BOM reinjection PowerShell, preuve pre-mutation). Recommandation: graver dans docs/coord-protocol.md section 11.13 / rsi-rules.md: CI=autorite; verifier blob origin ref=sha; verifier bytes index/origin; strip-then-verify-then-add; no post-verification mutation; preuve=commande+sortie+objet; PowerShell UTF-8 sans BOM. Decision COORD1 requise.

8. **[dette technique mineure]** RSI5-R1/R2 — ledger atomicite non-prorata + conversion float decimal->centimes
   - Reason: creerEcriture() hors transaction (2 inserts) ; creerEcritureDepuis* utilise Math.round(Number(montant)*100). Risque faible, aligner sur pattern prorata/entier.
