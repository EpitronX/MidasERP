import { describe, expect, it, vi } from "vitest";
import {
  type ContexteMajCommunication,
  doitMarquerCommunicationLancee,
} from "./diffusion";

// Aucun test de ce fichier ne touche la base : le module est importé pour sa
// décision pure uniquement, on remplace donc le proxy Drizzle par un espion
// (même pattern que brevo-quota.test.ts).
vi.mock("@/db", () => ({ db: { transaction: vi.fn() } }));

// Contexte de base : administrateur (vue globale), événement non repris,
// case ni forcée ni déjà cochée, indicateur « complete » et une seule
// plateforme obligatoire déjà faite → conditions remplies.
function contexte(
  partiel: Partial<ContexteMajCommunication> = {},
): ContexteMajCommunication {
  return {
    session: { userId: "u-admin", role: "administrateur" },
    responsableId: null,
    communicationForcee: false,
    communicationLancee: false,
    etat: "complete",
    lignes: [{ obligatoire: true, statut: "fait" }],
    ...partiel,
  };
}

describe("doitMarquerCommunicationLancee — fail-open (4b17 P1-1)", () => {
  it("refuse quand aucune plateforme n'est obligatoire (totales = 0)", () => {
    expect(
      doitMarquerCommunicationLancee(
        contexte({
          lignes: [
            { obligatoire: false, statut: "a_faire" },
            { obligatoire: false, statut: "a_faire" },
          ],
        }),
      ),
    ).toBe(false);
  });

  it("refuse quand il n'y a aucune ligne de diffusion", () => {
    expect(doitMarquerCommunicationLancee(contexte({ lignes: [] }))).toBe(
      false,
    );
  });

  it("refuse si une plateforme obligatoire reste à faire", () => {
    expect(
      doitMarquerCommunicationLancee(
        contexte({
          lignes: [
            { obligatoire: true, statut: "fait" },
            { obligatoire: true, statut: "a_faire" },
          ],
        }),
      ),
    ).toBe(false);
  });

  it("accepte quand toutes les obligatoires sont faites", () => {
    expect(
      doitMarquerCommunicationLancee(
        contexte({
          lignes: [
            { obligatoire: true, statut: "fait" },
            { obligatoire: false, statut: "a_faire" },
          ],
        }),
      ),
    ).toBe(true);
  });

  it("refuse si l'indicateur n'est pas « complete »", () => {
    expect(doitMarquerCommunicationLancee(contexte({ etat: "en_cours" }))).toBe(
      false,
    );
  });
});

describe("doitMarquerCommunicationLancee — case déjà figée", () => {
  it("refuse si la case a été forcée manuellement", () => {
    expect(
      doitMarquerCommunicationLancee(contexte({ communicationForcee: true })),
    ).toBe(false);
  });

  it("refuse si la case est déjà à Oui (idempotence)", () => {
    expect(
      doitMarquerCommunicationLancee(contexte({ communicationLancee: true })),
    ).toBe(false);
  });
});

describe("doitMarquerCommunicationLancee — scoping RLS (T-042)", () => {
  it("refuse sans session : pas d'identité, pas d'écriture (fail-closed)", () => {
    expect(doitMarquerCommunicationLancee(contexte({ session: null }))).toBe(
      false,
    );
  });

  it("refuse à un gestionnaire sur l'événement d'un autre responsable", () => {
    expect(
      doitMarquerCommunicationLancee(
        contexte({
          session: { userId: "u-gestionnaire", role: "gestionnaire" },
          responsableId: "u-autre",
        }),
      ),
    ).toBe(false);
  });

  it("refuse à un mc sur l'événement d'un autre responsable", () => {
    expect(
      doitMarquerCommunicationLancee(
        contexte({
          session: { userId: "u-mc", role: "mc" },
          responsableId: "u-autre",
        }),
      ),
    ).toBe(false);
  });

  it("accepte à un gestionnaire sur son propre événement", () => {
    expect(
      doitMarquerCommunicationLancee(
        contexte({
          session: { userId: "u-gestionnaire", role: "gestionnaire" },
          responsableId: "u-gestionnaire",
        }),
      ),
    ).toBe(true);
  });

  it("accepte à un gestionnaire sur un événement pas encore repris (NULL)", () => {
    expect(
      doitMarquerCommunicationLancee(
        contexte({
          session: { userId: "u-gestionnaire", role: "gestionnaire" },
          responsableId: null,
        }),
      ),
    ).toBe(true);
  });

  it("accepte à un rôle à vue globale sur l'événement d'un autre", () => {
    expect(
      doitMarquerCommunicationLancee(
        contexte({
          session: { userId: "u-editeur", role: "editeur" },
          responsableId: "u-autre",
        }),
      ),
    ).toBe(true);
  });
});
