import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const { mockVerifierDroit, mockSupprimerAvecAudit } = vi.hoisted(() => ({
  mockVerifierDroit: vi.fn(),
  mockSupprimerAvecAudit: vi.fn(),
}));

vi.mock("@/lib/autorisation", () => ({
  verifierDroit: mockVerifierDroit,
}));

vi.mock("@/lib/ecriture-auditee", () => ({
  supprimerAvecAudit: mockSupprimerAvecAudit,
}));

// Importer APRES les mocks pour que le module sous test utilise les mocks
import { estViolationContrainteFk, supprimerParId } from "./api";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("estViolationContrainteFk", () => {
  it("reconnaît le code Postgres 23503", () => {
    expect(estViolationContrainteFk({ code: "23503" })).toBe(true);
  });

  it("rejette un autre code d'erreur", () => {
    expect(estViolationContrainteFk({ code: "23505" })).toBe(false);
  });

  it("rejette une valeur sans code", () => {
    expect(estViolationContrainteFk(new Error("autre chose"))).toBe(false);
    expect(estViolationContrainteFk(null)).toBe(false);
    expect(estViolationContrainteFk(undefined)).toBe(false);
  });
});

describe("supprimerParId", () => {
  // Requete et table factices : verifierDroit et supprimerAvecAudit sont mockes,
  // seules les valeurs transmises comptent.
  const requete = { headers: new Headers() } as unknown as NextRequest;
  const tableFactice = { id: "colonne-id" } as never;

  it("propage le refus quand le droit de suppression est refuse", async () => {
    const refus = NextResponse.json({ error: "Non autorise" }, { status: 403 });
    mockVerifierDroit.mockReturnValue(refus);

    const reponse = await supprimerParId(requete, "evenements", tableFactice, "id-1");

    expect(reponse).toBe(refus);
    expect(mockVerifierDroit).toHaveBeenCalledWith(requete, "evenements", "suppression");
    expect(mockSupprimerAvecAudit).not.toHaveBeenCalled();
  });

  it("renvoie 204 quand la suppression reussit", async () => {
    mockVerifierDroit.mockReturnValue(null);
    mockSupprimerAvecAudit.mockResolvedValue({ statut: "ok" });

    const reponse = await supprimerParId(requete, "evenements", tableFactice, "id-2");

    expect(reponse.status).toBe(204);
    expect(reponse.body).toBeNull();
    expect(mockSupprimerAvecAudit).toHaveBeenCalledWith(
      requete,
      tableFactice,
      "evenements",
      "id-2",
    );
  });

  it("renvoie 404 quand la ligne est introuvable", async () => {
    mockVerifierDroit.mockReturnValue(null);
    mockSupprimerAvecAudit.mockResolvedValue({ statut: "introuvable" });

    const reponse = await supprimerParId(requete, "evenements", tableFactice, "id-absent");
    const corps = await reponse.json();

    expect(reponse.status).toBe(404);
    expect(corps).toEqual({ error: "Introuvable" });
  });

  it("renvoie 409 quand une contrainte FK bloque la suppression", async () => {
    mockVerifierDroit.mockReturnValue(null);
    mockSupprimerAvecAudit.mockResolvedValue({ statut: "conflit_fk" });

    const reponse = await supprimerParId(requete, "evenements", tableFactice, "id-lie");
    const corps = await reponse.json();

    expect(reponse.status).toBe(409);
    expect(corps).toEqual({
      error:
        "Suppression impossible : d'autres données sont encore rattachées à cette ligne.",
    });
  });
});
