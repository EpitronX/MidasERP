import { afterEach, describe, expect, it, vi } from "vitest";

import {
  affichageInitial,
  etatConsentementSuivi,
} from "./banniere-consentement-suivi";
import {
  CLE_CONSENTEMENT_SUIVI,
  consentementSuiviAccorde,
} from "@/lib/openreplay";

// Bannière de consentement au suivi UX — tests unitaires (T-046b, C1).
//
// On ne teste QUE des fonctions pures + des stubs : le dépôt est en tests
// unitaires node (zéro jsdom, zéro renderer React, cf. AGENTS.md), donc les
// handlers de composant (accepter / refuser / retirerAccord) ne sont pas
// exécutables ici — voir la note du dernier describe.

// Clé privée du composant (volontairement non exportée) : littéral repris
// ici pour vérifier le contrat des clés.
const CLE_REFUS_SUIVI = "midas:suivi-ux-consentement-refus";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("etatConsentementSuivi — lecture des deux sources (C1-a)", () => {
  it("accord enregistré → « accorde »", () => {
    expect(
      etatConsentementSuivi({ consentementAccorde: true, refus: null }),
    ).toBe("accorde");
  });

  it("refus mémorisé (« 1 ») → « refuse »", () => {
    expect(
      etatConsentementSuivi({ consentementAccorde: false, refus: "1" }),
    ).toBe("refuse");
  });

  it("aucune trace → « inconnu » (demande initiale)", () => {
    expect(
      etatConsentementSuivi({ consentementAccorde: false, refus: null }),
    ).toBe("inconnu");
  });

  it("refus vide → « inconnu » (valeur corrompue non interprétée)", () => {
    expect(
      etatConsentementSuivi({ consentementAccorde: false, refus: "" }),
    ).toBe("inconnu");
  });

  it("accord ET refus → « accorde » (priorité à l'accord)", () => {
    expect(
      etatConsentementSuivi({ consentementAccorde: true, refus: "1" }),
    ).toBe("accorde");
  });
});

describe("affichageInitial — décision d'affichage (C1-b)", () => {
  it("la bannière ne s'affiche qu'à l'état « inconnu »", () => {
    expect(affichageInitial("inconnu")).toBe("banniere");
  });

  it("un choix déjà tranché n'affiche jamais la bannière d'office", () => {
    expect(affichageInitial("accorde")).toBe("masque");
    expect(affichageInitial("refuse")).toBe("masque");
  });

  it("chaque état lu donne l'affichage attendu (fonctions combinées)", () => {
    expect(
      affichageInitial(
        etatConsentementSuivi({ consentementAccorde: false, refus: null }),
      ),
    ).toBe("banniere");
    expect(
      affichageInitial(
        etatConsentementSuivi({ consentementAccorde: true, refus: null }),
      ),
    ).toBe("masque");
    expect(
      affichageInitial(
        etatConsentementSuivi({ consentementAccorde: false, refus: "1" }),
      ),
    ).toBe("masque");
  });
});

// NOTE T-046b (comportement des clés) : les handlers React (accepter,
// refuser, retirerAccord) sont des closures de composant — sans jsdom ni
// renderer React (absents du dépôt), ils ne sont pas exécutables en unit
// test. On vérifie donc le CONTRAT des clés qu'ils appliquent, sur un
// localStorage factice au pattern de src/lib/openreplay.test.ts :
//   - accepter()      → accorde + efface CLE_REFUS_SUIVI (M1) ;
//   - refuser()       → écrit CLE_REFUS_SUIVI = "1" ;
//   - retirerAccord() → retire l'accord + efface CLE_REFUS_SUIVI (C1-d).
describe("cycle des clés localStorage (M1 / C1-d)", () => {
  it("l'état lu suit le cycle rien → refus → accord (refus effacé) → neutre", () => {
    const magasin = new Map<string, string>();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (cle: string) => magasin.get(cle) ?? null,
        setItem: (cle: string, valeur: string) => {
          magasin.set(cle, valeur);
        },
        removeItem: (cle: string) => {
          magasin.delete(cle);
        },
      },
    });

    function lireEtat() {
      return etatConsentementSuivi({
        consentementAccorde: consentementSuiviAccorde(),
        refus: window.localStorage.getItem(CLE_REFUS_SUIVI),
      });
    }

    // 1. Rien en stockage → inconnu : la bannière initiale s'affiche.
    expect(lireEtat()).toBe("inconnu");

    // 2. refuser() mémorise le refus → refuse : plus de demande automatique.
    magasin.set(CLE_REFUS_SUIVI, "1");
    expect(lireEtat()).toBe("refuse");

    // 3. accepter() accorde ET efface le refus (M1) → accord prioritaire.
    magasin.set(CLE_CONSENTEMENT_SUIVI, "accorde");
    magasin.delete(CLE_REFUS_SUIVI);
    expect(lireEtat()).toBe("accorde");
    expect(magasin.has(CLE_REFUS_SUIVI)).toBe(false);

    // 4. retirerAccord() retire l'accord ET efface le refus (C1-d) → neutre :
    //    on laisse le choix réellement ouvert (prochain montage = demande).
    magasin.delete(CLE_CONSENTEMENT_SUIVI);
    expect(lireEtat()).toBe("inconnu");
    expect(magasin.has(CLE_REFUS_SUIVI)).toBe(false);
  });
});
