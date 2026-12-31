import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// --- Mocks (aucune connexion Postgres, aucun appel réseau réel) --------------

// src/lib/limiteur : compteur réel partagé entre les tests du fichier —
// on le simule pour isoler chaque cas (le rate-limit lui-même est vérifié
// par le test qui force estLimite). API async → mockResolvedValue.
vi.mock("@/lib/limiteur", () => ({
  estLimite: vi.fn(),
  enregistrerEchec: vi.fn(),
}));

// src/lib/universign-webhook : la vérification de signature est décidée
// par chaque test (le cas « en-tête absent » utilise le vrai lib via un
// mock renvoyant false, sans fetch puisque rien n'est appelé ici).
vi.mock("@/lib/universign-webhook", () => ({
  verifierWebhookUniversign: vi.fn(),
}));

import { enregistrerEchec, estLimite } from "@/lib/limiteur";
import { verifierWebhookUniversign } from "@/lib/universign-webhook";
import { POST } from "./route";

type Options = {
  /** Corps brut JSON d'un événement de fin de signature. */
  corps?: string;
  /** null = en-tête x-jws-signature omis. */
  signature?: string | null;
  /** En-tête content-length mensonger (test du refus avant lecture). */
  contentLength?: string;
  ip?: string;
};

const creerRequest = ({
  corps = '{"payload":{"id":"tx_1","state":"completed"}}',
  signature = "entete..signature",
  contentLength,
  ip = "203.0.113.7",
}: Options = {}): NextRequest => {
  const entetes: Record<string, string> = {
    "content-type": "application/json",
    "x-forwarded-for": ip,
  };
  if (signature !== null) entetes["x-jws-signature"] = signature;
  if (contentLength !== undefined) entetes["content-length"] = contentLength;
  return new NextRequest("http://localhost/api/webhooks/universign", {
    method: "POST",
    headers: entetes,
    body: corps,
  });
};

beforeEach(() => {
  vi.mocked(estLimite).mockResolvedValue(false);
  vi.mocked(verifierWebhookUniversign).mockResolvedValue(false);
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("POST /api/webhooks/universign", () => {
  // --- Débit (P1-C13) -------------------------------------------------------

  it("renvoie 429 avant toute lecture du corps quand le limiteur est atteint", async () => {
    vi.mocked(estLimite).mockResolvedValue(true);

    const reponse = await POST(creerRequest());

    expect(reponse.status).toBe(429);
    expect(await reponse.json()).toEqual({
      error: "Trop de requêtes, réessayez plus tard.",
    });
    // Ni vérification de signature (donc ni appel sortant JWKS) ni compteur
    // d'échec : la requête est stoppée en tête de handler.
    expect(verifierWebhookUniversign).not.toHaveBeenCalled();
    expect(enregistrerEchec).not.toHaveBeenCalled();
  });

  it("applique le rate-limit à la clé IP de l'appelant", async () => {
    vi.mocked(verifierWebhookUniversign).mockResolvedValue(true);

    const reponse = await POST(
      creerRequest({ corps: '{"payload":{"state":"sent"}}' }),
    );

    expect(reponse.status).toBe(200);
    expect(estLimite).toHaveBeenCalledWith("webhooks:universign:203.0.113.7");
    // Une livraison authentifiée ne consomme aucun crédit de rate-limit.
    expect(enregistrerEchec).not.toHaveBeenCalled();
  });

  // --- Corps borné (P1-C13) -------------------------------------------------

  it("renvoie 413 si content-length annonce un corps trop volumineux", async () => {
    const reponse = await POST(
      creerRequest({ contentLength: String(1024 * 1024) }),
    );

    expect(reponse.status).toBe(413);
    expect(await reponse.json()).toEqual({
      error: "Corps de requête trop volumineux",
    });
    expect(verifierWebhookUniversign).not.toHaveBeenCalled();
  });

  it("renvoie 413 si le corps lu dépasse la borne malgré un en-tête absent", async () => {
    const reponse = await POST(
      creerRequest({ corps: "x".repeat(70 * 1024), signature: null }),
    );

    expect(reponse.status).toBe(413);
    expect(verifierWebhookUniversign).not.toHaveBeenCalled();
  });

  // --- Authentification fail-closed ----------------------------------------

  it("renvoie 400 et compte l'échec quand la signature est invalide", async () => {
    const reponse = await POST(creerRequest());

    expect(reponse.status).toBe(400);
    expect(await reponse.json()).toEqual({
      error: "Signature webhook invalide",
    });
    expect(enregistrerEchec).toHaveBeenCalledTimes(1);
    expect(enregistrerEchec).toHaveBeenCalledWith(
      "webhooks:universign:203.0.113.7",
    );
  });

  it("renvoie 400 quand la vérification lève une erreur (échec fermé)", async () => {
    vi.mocked(verifierWebhookUniversign).mockRejectedValue(
      new Error("détail interne"),
    );

    const reponse = await POST(creerRequest());

    expect(reponse.status).toBe(400);
    expect(await reponse.json()).toEqual({
      error: "Signature webhook invalide",
    });
    expect(enregistrerEchec).toHaveBeenCalledTimes(1);
  });

  // --- Parcours nominal partiel ---------------------------------------------

  it("accuse réception sans agir sur un événement autre que completed", async () => {
    vi.mocked(verifierWebhookUniversign).mockResolvedValue(true);

    const reponse = await POST(
      creerRequest({ corps: '{"payload":{"id":"tx_1","state":"sent"}}' }),
    );

    expect(reponse.status).toBe(200);
    expect(await reponse.json()).toEqual({ received: true });
  });
});
