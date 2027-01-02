import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  annulerTransaction,
  cleWebhookUniversign,
  creerDemandeSignature,
  ErreurIssueInconnueUniversign,
  estWebhookUniversignTraite,
  marquerWebhookUniversignTraite,
  obtenirStatutTransaction,
  reinitialiserWebhooksUniversign,
  telechargerAttestation,
  telechargerDocumentSigne,
  universignConfigure,
} from "./universign";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.useRealTimers();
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

// Garanties T-051 : idempotence de la création (coalescence en vol +
// fenêtre de rejeu des créations abouties) et erreur typée quand l'issue
// de l'envoi est inconnue. Chaque test utilise une demande distincte :
// l'état d'idempotence est partagé au sein du fichier de tests.
describe("T-051 — idempotence de la création", () => {
  function demandeUnique(suffixe: string) {
    return {
      nomDocument: `Contrat ${suffixe}`,
      fichier: Buffer.from(`contenu-${suffixe}`),
      signataires: [{ email: `${suffixe}@example.com`, ancreChamp: "Signature :" }],
    };
  }

  const reponseTransaction = {
    ok: true,
    json: async () => ({ id: "tx_idem", state: "started" }),
  };

  it("coalesce deux créations identiques concurrentes en un seul appel réseau", async () => {
    vi.stubEnv("UNIVERSIGN_API_KEY", "abc123");
    const fetchSimule = vi.fn().mockResolvedValue(reponseTransaction);
    vi.stubGlobal("fetch", fetchSimule);

    const [premiere, seconde] = await Promise.all([
      creerDemandeSignature(demandeUnique("coalesce")),
      creerDemandeSignature(demandeUnique("coalesce")),
    ]);

    expect(fetchSimule).toHaveBeenCalledTimes(1);
    expect(premiere).toEqual({ id: "tx_idem", state: "started" });
    expect(seconde).toEqual(premiere);
  });

  it("rejoue dans la fenêtre une création identique déjà aboutie", async () => {
    vi.stubEnv("UNIVERSIGN_API_KEY", "abc123");
    const fetchSimule = vi.fn().mockResolvedValue(reponseTransaction);
    vi.stubGlobal("fetch", fetchSimule);

    const premiere = await creerDemandeSignature(demandeUnique("rejoue"));
    const seconde = await creerDemandeSignature(demandeUnique("rejoue"));

    expect(fetchSimule).toHaveBeenCalledTimes(1);
    expect(seconde).toEqual(premiere);
  });

  it("n'empêche pas deux demandes distinctes (contenu ou signataire différents)", async () => {
    vi.stubEnv("UNIVERSIGN_API_KEY", "abc123");
    const fetchSimule = vi.fn().mockResolvedValue(reponseTransaction);
    vi.stubGlobal("fetch", fetchSimule);

    await creerDemandeSignature(demandeUnique("distinct-a"));
    await creerDemandeSignature(demandeUnique("distinct-b"));

    expect(fetchSimule).toHaveBeenCalledTimes(2);
  });

  it("coalesce une création sans nomTransaction et une avec nomTransaction égal au nom du document", async () => {
    vi.stubEnv("UNIVERSIGN_API_KEY", "abc123");
    const fetchSimule = vi.fn().mockResolvedValue(reponseTransaction);
    vi.stubGlobal("fetch", fetchSimule);

    await creerDemandeSignature({
      nomDocument: "Contrat alias",
      fichier: Buffer.from("contenu-alias"),
      signataires: [{ email: "alias@example.com", ancreChamp: "Signature :" }],
    });
    await creerDemandeSignature({
      nomDocument: "Contrat alias",
      nomTransaction: "Contrat alias",
      fichier: Buffer.from("contenu-alias"),
      signataires: [{ email: "alias@example.com", ancreChamp: "Signature :" }],
    });

    expect(fetchSimule).toHaveBeenCalledTimes(1);
  });

  it("ne mémorise pas un échec : la relance après refus crée bien un nouvel appel", async () => {
    vi.stubEnv("UNIVERSIGN_API_KEY", "abc123");
    const fetchSimule = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 500, text: async () => "erreur interne" })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ id: "tx_apres_echec", state: "started" }) });
    vi.stubGlobal("fetch", fetchSimule);

    await expect(creerDemandeSignature(demandeUnique("echec"))).rejects.toThrow(
      "Universign /transactions a échoué (500)",
    );
    const transaction = await creerDemandeSignature(demandeUnique("echec"));

    expect(fetchSimule).toHaveBeenCalledTimes(2);
    expect(transaction.id).toBe("tx_apres_echec");
  });

  it("expire la fenêtre d'idempotence : au-delà, un nouvel appel part vers le prestataire", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));
    vi.stubEnv("UNIVERSIGN_API_KEY", "abc123");
    const fetchSimule = vi.fn().mockResolvedValue(reponseTransaction);
    vi.stubGlobal("fetch", fetchSimule);

    await creerDemandeSignature(demandeUnique("expire"));
    vi.setSystemTime(new Date("2026-01-01T00:01:01.000Z")); // > 60 s
    await creerDemandeSignature(demandeUnique("expire"));

    expect(fetchSimule).toHaveBeenCalledTimes(2);
  });

  it("signale une issue inconnue si le délai expire après envoi de la création", async () => {
    vi.stubEnv("UNIVERSIGN_API_KEY", "abc123");
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockRejectedValue(new DOMException("The operation was aborted due to timeout", "TimeoutError")),
    );

    const erreur = await creerDemandeSignature(demandeUnique("inconnue")).catch((e: unknown) => e);

    expect(erreur).toBeInstanceOf(ErreurIssueInconnueUniversign);
    expect((erreur as Error).message).toContain("issue inconnue");
    expect((erreur as Error).message).toContain("vérifier son statut avant une nouvelle tentative");
    // Aucun message réseau générique ni URL complète sur ce chemin.
    expect((erreur as Error).message).not.toContain("injoignable");
    expect((erreur as Error).message).not.toContain("https://");
  });
});

// Garanties T-051 (2ᵉ volet) : en-tête Idempotency-Key sur les appels
// sortants (création, vérification, annulation) et déduplication des
// livraisons webhook en mémoire.
describe("T-051 — en-tête d'idempotence et dédup webhook", () => {
  beforeEach(() => {
    reinitialiserWebhooksUniversign();
  });

  function demandeAvecCle(idempotencyKey?: string, suffixe = "en-tete") {
    return {
      nomDocument: `Contrat ${suffixe}`,
      fichier: Buffer.from(`contenu-${suffixe}`),
      signataires: [{ email: `${suffixe}@example.com`, ancreChamp: "Signature :" }],
      ...(idempotencyKey !== undefined ? { idempotencyKey } : {}),
    };
  }

  it("envoie la clé fournie par l'appelant en en-tête sur la création", async () => {
    vi.stubEnv("UNIVERSIGN_API_KEY", "abc123");
    const fetchSimule = vi
      .fn()
      .mockResolvedValue({ ok: true, json: async () => ({ id: "tx_hdr", state: "started" }) });
    vi.stubGlobal("fetch", fetchSimule);

    await creerDemandeSignature(demandeAvecCle("doc_contrat_42"));

    expect(fetchSimule).toHaveBeenCalledTimes(1);
    expect(fetchSimule.mock.calls[0][1].headers["Idempotency-Key"]).toBe("doc_contrat_42");
    // L'en-tête n'écrase ni l'authentification ni le content-type.
    expect(fetchSimule.mock.calls[0][1].headers.Authorization).toBe("Bearer abc123");
    expect(fetchSimule.mock.calls[0][1].headers["Content-Type"]).toBe("application/json");
  });

  it("génère une clé d'idempotence quand l'appelant n'en fournit pas", async () => {
    vi.stubEnv("UNIVERSIGN_API_KEY", "abc123");
    const fetchSimule = vi
      .fn()
      .mockResolvedValue({ ok: true, json: async () => ({ id: "tx_gen", state: "started" }) });
    vi.stubGlobal("fetch", fetchSimule);

    // Demande distincte du test précédent : la fenêtre de rejeu (60 s)
    // rejouerait sinon la création locale sans aucun appel réseau.
    await creerDemandeSignature(demandeAvecCle(undefined, "gener"));

    const cle = fetchSimule.mock.calls[0][1].headers["Idempotency-Key"] as string;
    // Forme d'un UUID : traçabilité de l'appel (ne dédoublonne pas un
    // rejeu — cf. commentaire ENTETE_IDEMPOTENCE).
    expect(cle).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
  });

  it("rejette une clé d'idempotence hors format avant tout appel réseau", async () => {
    vi.stubEnv("UNIVERSIGN_API_KEY", "abc123");
    const fetchSimule = vi.fn();
    vi.stubGlobal("fetch", fetchSimule);

    await expect(creerDemandeSignature(demandeAvecCle("clé avec espace!"))).rejects.toThrow(
      "La clé d'idempotence est invalide",
    );
    expect(fetchSimule).not.toHaveBeenCalled();
  });

  it("porte une clé stable sur la vérification et l'annulation", async () => {
    vi.stubEnv("UNIVERSIGN_API_KEY", "abc123");
    const fetchSimule = vi
      .fn()
      .mockResolvedValue({ ok: true, json: async () => ({ id: "tx_1", state: "completed" }), text: async () => "" });
    vi.stubGlobal("fetch", fetchSimule);

    await obtenirStatutTransaction("tx_1");
    await annulerTransaction("tx_1");

    // Même transaction = même clé sur les rejeux de contrôle/annulation.
    expect(fetchSimule.mock.calls[0][1].headers["Idempotency-Key"]).toBe("statut-tx_1");
    expect(fetchSimule.mock.calls[1][1].headers["Idempotency-Key"]).toBe("annulation-tx_1");
  });

  it("reconnaît puis marque une livraison webhook (re-livraison ignorée)", () => {
    const cle = cleWebhookUniversign("tx_1", "completed");

    // Jamais traitée → à traiter.
    expect(estWebhookUniversignTraite(cle)).toBe(false);
    marquerWebhookUniversignTraite(cle);

    // Re-livraison du même événement → déjà traitée.
    expect(estWebhookUniversignTraite(cle)).toBe(true);
    // Un autre événement (autre état ou autre transaction) reste distinct.
    expect(estWebhookUniversignTraite(cleWebhookUniversign("tx_1", "canceled"))).toBe(false);
    expect(estWebhookUniversignTraite(cleWebhookUniversign("tx_2", "completed"))).toBe(false);
  });

  it("révoque la mémoire après l'expiration des 24 h", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));
    const cle = cleWebhookUniversign("tx_exp", "completed");
    marquerWebhookUniversignTraite(cle);
    expect(estWebhookUniversignTraite(cle)).toBe(true);

    vi.setSystemTime(new Date("2026-01-02T00:01:00.000Z")); // > 24 h
    expect(estWebhookUniversignTraite(cle)).toBe(false);
  });

  it("refuse un identifiant de transaction invalide dans la clé webhook", () => {
    expect(() => cleWebhookUniversign("../admin", "completed")).toThrow(
      "L'identifiant de transaction est invalide",
    );
    expect(() => cleWebhookUniversign("tx_1", "  ")).toThrow(
      "L'état de transaction est invalide",
    );
  });
});
