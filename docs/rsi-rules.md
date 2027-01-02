# RSI Auto-Applied Rules

Last updated: 2027-01-02T00:09:19.851Z

- script: fixed ES module entry point (require.main -> import.meta.url)
- regle: n9 Ordonnancement par graphe de dependances (2027-01-02) — AVANT attribution sequentielle cartographier scopes FICHIERS; scopes disjoints => dispatch parallele OBLIGATOIRE (<=10,G1-G10); serialisation UNIQUEMENT si dependance fichier/vrai ordre + trace bus [ETAT id=X-SERIAL]; re-mapper slots libres apres CHAQUE livraison; quota/429 != raison de serialiser; auto-audit (livraison + slot libre + travail disjoint => alerte COORD1). Ref: docs/rsi-findings/rsi4-sous-parallelisme-2027-01-02.md §11.12
