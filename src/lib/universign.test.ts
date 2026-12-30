import { afterEach, describe, expect, it, vi } from "vitest";
import {
  annulerTransaction,
  creerDemandeSignature,
  obtenirStatutTransaction,
  telechargerAttestation,
  telechargerDocumentSigne,
  universignConfigure,
} from "./universign";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("universignConfigure", () => {
  it("false sans clé", () => {
    vi.stubEnv("UNIVERSIGN_API_KEY", "");
    expect(universignConfigure()).toBe(false);
  });

  it("true avec une clé", () => {
    vi.stubEnv("UNIVERSIGN_API_KEY", "abc123");
    expect(universignConfigure()).toBe(true);
  });
});

describe("creerDemandeSignature", () => {
  it("refuse une demande sans signataire", async () => {
    vi.stubEnv("UNIVERSIGN_API_KEY", "abc123");
    await expect(
      creerDemandeSignature({
        nomDocument: "Contrat",
        fichier: Buffer.from("pdf"),
        signataires: [],
      }),
    ).rejects.toThrow("Au moins un signataire est requis");
  });

  it("envoie un corps conforme et renvoie la transaction", async () => {
    vi.stubEnv("UNIVERSIGN_API_KEY", "abc123");
    const fetchSimule = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        id: "tx_1",
        state: "started",
        name: "Contrat artiste",
        documents: [{ id: "doc_1" }],
      }),
    });
    vi.stubGlobal("fetch", fetchSimule);

    const transaction = await creerDemandeSignature({
      nomDocument: "Contrat artiste",
      fichier: Buffer.from("contenu-pdf"),
      signataires: [
        { email: "artiste@example.com", nomComplet: "Jane Doe", ancreChamp: "Signature de l'artiste :" },
      ],
    });

    expect(transaction).toEqual({
      id: "tx_1",
      state: "started",
      name: "Contrat artiste",
      documentId: "doc_1",
    });

    expect(fetchSimule).toHaveBeenCalledTimes(1);
    const [url, options] = fetchSimule.mock.calls[0];
    expect(url).toBe("https://api.universign.com/v1/transactions");
    expect(options.headers.Authorization).toBe("Bearer abc123");

    const corps = JSON.parse(options.body as string);
    expect(corps.autostart).toBe(true);
    expect(corps.language).toBe("fr");
    expect(corps.documents[0].content).toBe(Buffer.from("contenu-pdf").toString("base64"));
    expect(corps.documents[0].fields[0]).toEqual({
      id: "champ_0",
      type: "signature",
      anchor: "Signature de l'artiste :",
    });
    expect(corps.signatures[0]).toEqual({ field: "champ_0", signer: "artiste@example.com" });
    expect(corps.participants[0]).toEqual({
      email: "artiste@example.com",
      schedule: [0],
      full_name: "Jane Doe",
    });
  });

  it("lève une erreur lisible en cas d'échec HTTP", async () => {
    vi.stubEnv("UNIVERSIGN_API_KEY", "abc123");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: false, status: 401, text: async () => "clé invalide" }),
    );

    await expect(
      creerDemandeSignature({
        nomDocument: "Contrat",
        fichier: Buffer.from("pdf"),
        signataires: [{ email: "a@b.com", ancreChamp: "Signature :" }],
      }),
    ).rejects.toThrow("Universign /transactions a échoué (401) : clé invalide");
  });
});

describe("obtenirStatutTransaction", () => {
  it("interroge le bon endpoint", async () => {
    vi.stubEnv("UNIVERSIGN_API_KEY", "abc123");
    const fetchSimule = vi
      .fn()
      .mockResolvedValue({ ok: true, json: async () => ({ id: "tx_1", state: "completed" }) });
    vi.stubGlobal("fetch", fetchSimule);

    const transaction = await obtenirStatutTransaction("tx_1");

    expect(transaction.state).toBe("completed");
    expect(fetchSimule.mock.calls[0][0]).toBe("https://api.universign.com/v1/transactions/tx_1");
  });
});

describe("annulerTransaction", () => {
  it("appelle l'endpoint d'annulation en POST", async () => {
    vi.stubEnv("UNIVERSIGN_API_KEY", "abc123");
    const fetchSimule = vi.fn().mockResolvedValue({ ok: true, text: async () => "" });
    vi.stubGlobal("fetch", fetchSimule);

    await annulerTransaction("tx_1");

    expect(fetchSimule.mock.calls[0][0]).toBe(
      "https://api.universign.com/v1/transactions/tx_1/cancel",
    );
    expect(fetchSimule.mock.calls[0][1].method).toBe("POST");
  });
});

describe("telechargerDocumentSigne", () => {
  it("utilise /archives par défaut", async () => {
    vi.stubEnv("UNIVERSIGN_API_KEY", "abc123");
    const fetchSimule = vi
      .fn()
      .mockResolvedValue({ ok: true, arrayBuffer: async () => new TextEncoder().encode("pdf").buffer });
    vi.stubGlobal("fetch", fetchSimule);

    const fichier = await telechargerDocumentSigne("tx_1", "doc_1");

    expect(fichier.toString()).toBe("pdf");
    expect(fetchSimule.mock.calls[0][0]).toBe(
      "https://api.universign.com/v1/archives/tx_1/documents/doc_1/download",
    );
  });

  it("utilise la voie immédiate si demandé", async () => {
    vi.stubEnv("UNIVERSIGN_API_KEY", "abc123");
    const fetchSimule = vi
      .fn()
      .mockResolvedValue({ ok: true, arrayBuffer: async () => new ArrayBuffer(0) });
    vi.stubGlobal("fetch", fetchSimule);

    await telechargerDocumentSigne("tx_1", "doc_1", { immediat: true });

    expect(fetchSimule.mock.calls[0][0]).toBe(
      "https://api.universign.com/v1/transactions/tx_1/archive/documents/doc_1/download",
    );
  });
});

describe("telechargerAttestation", () => {
  it("utilise /archives et le français par défaut", async () => {
    vi.stubEnv("UNIVERSIGN_API_KEY", "abc123");
    const fetchSimule = vi
      .fn()
      .mockResolvedValue({ ok: true, arrayBuffer: async () => new ArrayBuffer(0) });
    vi.stubGlobal("fetch", fetchSimule);

    await telechargerAttestation("tx_1");

    expect(fetchSimule.mock.calls[0][0]).toBe(
      "https://api.universign.com/v1/archives/tx_1/requester-attestation?lang=fr",
    );
  });

  it("utilise le chemin sans /archives pour une transaction annulée", async () => {
    vi.stubEnv("UNIVERSIGN_API_KEY", "abc123");
    const fetchSimule = vi
      .fn()
      .mockResolvedValue({ ok: true, arrayBuffer: async () => new ArrayBuffer(0) });
    vi.stubGlobal("fetch", fetchSimule);

    await telechargerAttestation("tx_1", { annuleeOuExpiree: true, langue: "en" });

    expect(fetchSimule.mock.calls[0][0]).toBe(
      "https://api.universign.com/v1/transactions/tx_1/requester-attestation?lang=en",
    );
  });
});

// Garanties T-050 : timeout sur l'appel sortant, bornes d'entrée et
// normalisation des erreurs (aucune URL complète ni secret fuités).
describe("T-050 — timeout, bornes et erreurs", () => {
  it("transmet un AbortSignal.timeout au fetch", async () => {
    vi.stubEnv("UNIVERSIGN_API_KEY", "abc123");
    const fetchSimule = vi
      .fn()
      .mockResolvedValue({ ok: true, json: async () => ({ id: "tx_1", state: "completed" }) });
    vi.stubGlobal("fetch", fetchSimule);

    await obtenirStatutTransaction("tx_1");

    const signal = fetchSimule.mock.calls[0][1].signal as AbortSignal;
    expect(signal).toBeInstanceOf(AbortSignal);
    expect(signal.aborted).toBe(false);
  });

  it("rejette un identifiant hors format avant tout appel réseau", async () => {
    vi.stubEnv("UNIVERSIGN_API_KEY", "abc123");
    const fetchSimule = vi.fn();
    vi.stubGlobal("fetch", fetchSimule);

    await expect(obtenirStatutTransaction("../admin/secret")).rejects.toThrow(
      "L'identifiant de transaction est invalide",
    );
    expect(fetchSimule).not.toHaveBeenCalled();
  });

  it("refuse un e-mail de signataire malformé sans appel réseau", async () => {
    vi.stubEnv("UNIVERSIGN_API_KEY", "abc123");
    const fetchSimule = vi.fn();
    vi.stubGlobal("fetch", fetchSimule);

    await expect(
      creerDemandeSignature({
        nomDocument: "Contrat",
        fichier: Buffer.from("pdf"),
        signataires: [{ email: "pas-un-email", ancreChamp: "Signature :" }],
      }),
    ).rejects.toThrow("L'adresse e-mail du signataire est invalide");
    expect(fetchSimule).not.toHaveBeenCalled();
  });

  it("masque les URL complètes du corps d'erreur du prestataire", async () => {
    vi.stubEnv("UNIVERSIGN_API_KEY", "abc123");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 500,
        text: async () => "erreur interne sur https://intranet.universign.corp/detail",
      }),
    );

    await expect(obtenirStatutTransaction("tx_1")).rejects.toThrow("[URL masquée]");
  });

  it("normalise l'erreur réseau en français sans URL ni cause", async () => {
    vi.stubEnv("UNIVERSIGN_API_KEY", "abc123");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new Error("connect ECONNREFUSED 1.2.3.4:443 sur https://api.universign.com/v1")),
    );

    await expect(obtenirStatutTransaction("tx_1")).rejects.toThrow(
      "Universign /transactions/tx_1 injoignable : délai de 10000 ms dépassé ou erreur réseau",
    );
  });
});
