import { NextRequest, NextResponse } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// --- Mocks (aucune connexion Postgres, aucun appel HTTP reel) ----------------

// src/lib/autorisation : verifierDroit et obtenirSession sont simules (pas de
// cookie session, pas de verification HMAC).
vi.mock("@/lib/autorisation", () => ({
  verifierDroit: vi.fn(),
  obtenirSession: vi.fn(),
}));

// src/db : le proxy paresseux est simule, `db.transaction` est pilote par le
// test (succes avec tx.insert().values().returning() simule, ou echec).
vi.mock("@/db", () => ({
  db: { transaction: vi.fn() },
}));

import { db } from "@/db";
import { obtenirSession, verifierDroit } from "@/lib/autorisation";
import { POST } from "./route";

const transactionMock = db.transaction as unknown as ReturnType<typeof vi.fn>;

// --- Fixtures -----------------------------------------------------------------

const EN_TETE_CSV = "date;libelle;montant\n";
const IMPORT_ID = "11111111-1111-1111-1111-111111111111";

function creerRequeteCsv(contenu: string, nom = "releve.csv"): NextRequest {
  const donnees = new FormData();
  donnees.set("fichier", new File([contenu], nom, { type: "text/csv" }));
  return new NextRequest("http://localhost/api/releves-bancaires/import", {
    method: "POST",
    body: donnees,
  });
}

// Simule une transaction reussie : le 1er insert (imports) renvoie l'en-tete
// d'import, le 2e (lignes) renvoie autant de lignes que de lignes valides.
function preparerTransactionReussie(nombreLignes: number): void {
  const returningMock = vi
    .fn()
    .mockResolvedValueOnce([
      {
        id: IMPORT_ID,
        nomFichier: "releve.csv",
        format: "csv",
        nombreLignes,
        importeParId: "utilisateur-1",
      },
    ])
    .mockResolvedValueOnce(
      Array.from({ length: nombreLignes }, (_, i) => ({
        id: `ligne-${i + 1}`,
        importId: IMPORT_ID,
      })),
    );
  const tx = {
    insert: vi.fn(() => ({
      values: vi.fn(() => ({ returning: returningMock })),
    })),
  };
  transactionMock.mockImplementationOnce(async (callback: (t: typeof tx) => unknown) =>
    callback(tx),
  );
}

beforeEach(() => {
  transactionMock.mockReset();
  vi.mocked(verifierDroit).mockReturnValue(null);
  vi.mocked(obtenirSession).mockReturnValue({
    userId: "utilisateur-1",
  } as ReturnType<typeof obtenirSession>);
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("POST /api/releves-bancaires/import", () => {
  it("retourne le refus d'autorisation tel quel quand le droit manque", async () => {
    vi.mocked(verifierDroit).mockReturnValue(
      NextResponse.json({ error: "Non autorise" }, { status: 403 }),
    );

    const reponse = await POST(creerRequeteCsv(EN_TETE_CSV + "2026-01-05;Virement;10,00\n"));

    expect(reponse.status).toBe(403);
    expect(verifierDroit).toHaveBeenCalledWith(expect.anything(), "relevesBancaires", "ecriture");
  });

  it("retourne 400 { error } quand le parseur rejette le fichier", async () => {
    const reponse = await POST(creerRequeteCsv("colonne;autre\n1;2\n"));

    expect(reponse.status).toBe(400);
    const corps = await reponse.json();
    expect(typeof corps.error).toBe("string");
    expect(transactionMock).not.toHaveBeenCalled();
  });

  it("retourne 400 { error } quand aucune ligne n'est exploitable", async () => {
    const reponse = await POST(creerRequeteCsv(EN_TETE_CSV));

    expect(reponse.status).toBe(400);
    const corps = await reponse.json();
    expect(corps.error).toBe("Aucune ligne exploitable dans ce fichier");
    expect(transactionMock).not.toHaveBeenCalled();
  });

  it("retourne 500 { error } (et non un crash) quand la transaction echoue", async () => {
    const consoleErreur = vi.spyOn(console, "error").mockImplementation(() => undefined);
    transactionMock.mockRejectedValueOnce(new Error("constrainte violée"));

    const reponse = await POST(
      creerRequeteCsv(EN_TETE_CSV + "2026-01-05;Virement client;120,50\n"),
    );

    expect(reponse.status).toBe(500);
    const corps = await reponse.json();
    expect(typeof corps.error).toBe("string");
    expect(consoleErreur).toHaveBeenCalled();
    consoleErreur.mockRestore();
  });

  it("retourne 201 avec import/lignes (compat) + nombreRejets et rejets detailles", async () => {
    preparerTransactionReussie(1);

    const contenu =
      EN_TETE_CSV +
      "2026-01-05;Virement client;120,50\n" +
      "31/02/2026;Operation invalide;10,00\n" +
      "2026-01-06;Montant illisible;abc\n";
    const reponse = await POST(creerRequeteCsv(contenu));

    expect(reponse.status).toBe(201);
    const corps = await reponse.json();

    // Compatibilite : les champs historiques sont conserves.
    expect(corps.import.id).toBe(IMPORT_ID);
    expect(corps.lignes).toHaveLength(1);

    // C4 : rapport de rejets expose a l'UI.
    expect(corps.nombreRejets).toBe(2);
    expect(corps.rejets).toEqual([
      { numero: 3, motif: "date" },
      { numero: 4, motif: "montant" },
    ]);
  });

  it("borne le detail des rejets a 20 entrees tout en gardant le compteur exact", async () => {
    const rejetsInvalides = Array.from(
      { length: 25 },
      (_, i) => `31/02/2026;Operation ${i + 1};10,00`,
    ).join("\n");
    preparerTransactionReussie(1);

    const contenu = EN_TETE_CSV + "2026-01-05;Virement client;120,50\n" + rejetsInvalides + "\n";
    const reponse = await POST(creerRequeteCsv(contenu));

    expect(reponse.status).toBe(201);
    const corps = await reponse.json();
    expect(corps.nombreRejets).toBe(25);
    expect(corps.rejets).toHaveLength(20);
    expect(corps.rejets[0]).toEqual({ numero: 3, motif: "date" });
  });
});
