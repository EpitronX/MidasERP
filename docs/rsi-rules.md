# RSI Auto-Applied Rules

Last updated: 2027-01-02T00:09:19.851Z

- script: fixed ES module entry point (require.main -> import.meta.url)
- regle: n9 Ordonnancement par graphe de dependances (2027-01-02) — AVANT attribution sequentielle cartographier scopes FICHIERS; scopes disjoints => dispatch parallele OBLIGATOIRE (<=10,G1-G10); serialisation UNIQUEMENT si dependance fichier/vrai ordre + trace bus [ETAT id=X-SERIAL]; re-mapper slots libres apres CHAQUE livraison; quota/429 != raison de serialiser; auto-audit (livraison + slot libre + travail disjoint => alerte COORD1). Ref: docs/rsi-findings/rsi4-sous-parallelisme-2027-01-02.md §11.12
- regle: GV-01 CI autorite finale (2027-01-02) — aucun PASS livraison sans CI verte sur le commit pousse ; local non autoritatif. Ref: coord-protocol §11.13, RSI5.
- regle: GV-02 Verifier blob ORIGIN (2027-01-02) — preuve contenu distant via git show origin/<branch>:<path> ou API ?ref=<sha> ; interdit CDN stale. Ref: §11.13, RSI5.
- regle: GV-03 Verifier bytes INDEXE puis ORIGIN (2027-01-02) — verifier octets blob indexe (git show :<path>) puis origin apres push ; verif disque insuffisante. Ref: §11.13, RSI5.
- regle: GV-04 Sequence atomique encodage (2027-01-02) — editer -> normaliser encodage -> verifier bytes -> git add -> RE-verifier index -> commit ; mutation post-verif invalide. Ref: §11.13, RSI5.
- regle: GV-05 Mutation post-preuve invalide la preuve (2027-01-02) — preuve = objet explicite (sha/ref/index/CI run), jamais affirmation declarative. Ref: §11.13, RSI5.
- regle: GV-06 Preuve consignee (2027-01-02) — chaque PASS consigne commande + resultat + objet cible (sha/ref/fichier/index/CI run) ; interdit PASS declaratif. Ref: §11.13, RSI5.
- regle: GV-07 Garde encodage Windows (2027-01-02) — INTERDIRE Set-Content/Out-File par defaut pour SQL/JSON/meta sensibles ; UTF-8 sans BOM via [IO.File]::WriteAllText(..., UTF8Encoding(False)) ou fs.writeFileSync Node ; coord-protocol = UTF-16 LE BOM FF FE. Ref: §11.13, RSI5.
