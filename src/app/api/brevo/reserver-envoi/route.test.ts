import { createHmac } from "node:crypto";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// --- Mocks (aucune connexion Postgres, aucun appel réseau réel) --------------

// src/lib/brevo-quota : la réservation de quota est simulée (la décision
// est posée par chaque test) pour ne jamais toucher à la base.
vi.mock("@/lib/brevo-quota", () => ({
  reserverEnvoiBrevo: vi.fn(),
}));

// src/lib/limiteur : compteur réel partagé entre les tests du fichier —
// on le simule pour isoler chaque cas (le rate-limit lui-même est vérifié
// par un test dédié qui force estLimite).
vi.mock("@/lib/limiteur", () => ({
  estLimite: vi.fn(),
  enregistrerEchec: vi.fn(),
}));

import { reserverEnvoiBrevo } from "@/lib/brevo-quota";
import { enregistrerEchec, estLimite } from "@/lib/limiteur";
import { POST } from "./route";

// Secrets valides au regard de la route : ≥ 32 caractères et sans jeton
// placeholder (« secret », « changez-moi », … sont refusés par
// secretUtilisable — cf. PLACEHOLDERS_CLE dans route.ts).
const CLE_INTERNE = "cle-de-test-0123456789abcdef0123456789abcdef";
const SECRET_HMAC = "hmac-de-test-0123456789abcdef0123456789abcdef";
const PLACEHOLDER = "changez-moi-avec-une-valeur-aleatoire-longue";

// UUID v4 stricts (version 4 + variante RFC 4122), exigés par
// estClientIdValide de src/lib/brevo-quota.ts.
const CLIENT_ID = "550e8400-e29b-41d4-a716-446655440000";
const AUTRE_CLIENT_ID = "660e8400-e29b-41d4-a716-446655440000";

// Signature attendue par la route : HMAC-SHA256 hex du clientId.
const signer = (clientId: string, secret = SECRET_HMAC): string =>
  createHmac("sha256", secret).update(clientId).digest("hex");

type Options = {
  corps?: unknown;
  /** null = en-tête omis. */
  cle?: string | null;
  /** null = en-tête omis ; défaut = signature valide sur CLIENT_ID. */
  signature?: string | null;
  /** Corps brut (bypass JSON.stringify) pour tester un corps non JSON. */
  brut?: string;
};

const creerRequest = ({
  corps = { clientId: CLIENT_ID },
  cle = CLE_INTERNE,
  signature = signer(CLIENT_ID),
  brut,
}: Options = {}): NextRequest => {
  const entetes: Record<string, string> = {
    "content-type": "application/json",
  };
  if (cle !== null) entetes["x-cle-interne"] = cle;
  if (signature !== null) entetes["x-signature-client"] = signature;
  return new NextRequest("http://localhost/api/brevo/reserver-envoi", {
    method: "POST",
    headers: entetes,
    body: brut ?? JSON.stringify(corps),
  });
};

beforeEach(() => {
  vi.stubEnv("BREVO_QUOTA_CLE_INTERNE", CLE_INTERNE);
  vi.stubEnv("BREVO_QUOTA_SECRET_CLIENT", SECRET_HMAC);
  vi.mocked(estLimite).mockReturnValue(false);
  vi.mocked(reserverEnvoiBrevo).mockResolvedValue({ autorise: true });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("POST /api/brevo/reserver-envoi", () => {
  // --- Chemin nominal --------------------------------------------------------

  it("réserve le quota quand clé interne et signature HMAC sont valides", async () => {
    const reponse = await POST(creerRequest());

    expect(reponse.status).toBe(200);
    expect(await reponse.json()).toEqual({ autorise: true });
    expect(reserverEnvoiBrevo).toHaveBeenCalledWith(CLIENT_ID);
    expect(estLimite).toHaveBeenCalledTimes(1);
    expect(estLimite).toHaveBeenCalledWith(
      expect.stringContaining("brevo:reserver-envoi:"),
    );
    expect(enregistrerEchec).not.toHaveBeenCalled();
  });

  it("renvoie 429 avec le message quand le quota du client est épuisé", async () => {
    vi.mocked(reserverEnvoiBrevo).mockResolvedValue({
      autorise: false,
      raison: "client",
    });

    const reponse = await POST(creerRequest());

    expect(reponse.status).toBe(429);
    const corps = await reponse.json();
    expect(corps).toMatchObject({ autorise: false, raison: "client" });
    expect(typeof corps.message).toBe("string");
  });

  it("renvoie 429 avant tout traitement quand le limiteur est atteint", async () => {
    vi.mocked(estLimite).mockReturnValue(true);

    const reponse = await POST(creerRequest());

    expect(reponse.status).toBe(429);
    expect(reserverEnvoiBrevo).not.toHaveBeenCalled();
  });

  // --- Authentification : clé interne partagée ------------------------------

  it("renvoie 401 quand l'en-tête x-cle-interne est absent", async () => {
    const reponse = await POST(creerRequest({ cle: null }));

    expect(reponse.status).toBe(401);
    expect(await reponse.json()).toEqual({ error: "Non autorisé" });
    expect(enregistrerEchec).toHaveBeenCalledTimes(1);
    expect(reserverEnvoiBrevo).not.toHaveBeenCalled();
  });

  it("renvoie 401 quand la clé interne est fausse", async () => {
    const reponse = await POST(
      creerRequest({ cle: "mauvaise-cle-0123456789abcdef0123456789abcdef" }),
    );

    expect(reponse.status).toBe(401);
    expect(await reponse.json()).toEqual({ error: "Non autorisé" });
    expect(enregistrerEchec).toHaveBeenCalledTimes(1);
    expect(reserverEnvoiBrevo).not.toHaveBeenCalled();
  });

  // --- Liaison appelant ↔ clientId (HMAC x-signature-client) ---------------

  it("renvoie 401 quand la signature du clientId est absente", async () => {
    const reponse = await POST(creerRequest({ signature: null }));

    expect(reponse.status).toBe(401);
    expect(await reponse.json()).toEqual({ error: "Non autorisé" });
    expect(enregistrerEchec).toHaveBeenCalledTimes(1);
    expect(reserverEnvoiBrevo).not.toHaveBeenCalled();
  });

  it("renvoie 401 quand la signature est invalide (même longueur)", async () => {
    const reponse = await POST(
      creerRequest({ signature: "0".repeat(64) }),
    );

    expect(reponse.status).toBe(401);
    expect(await reponse.json()).toEqual({ error: "Non autorisé" });
    expect(enregistrerEchec).toHaveBeenCalledTimes(1);
    expect(reserverEnvoiBrevo).not.toHaveBeenCalled();
  });

  it("refuse un clientId non lié : signature valide mais portant un autre clientId", async () => {
    // La signature est parfaitement valide… pour AUTRE_CLIENT_ID : elle ne
    // prouve pas l'appartenance du clientId déclaré dans le corps.
    const reponse = await POST(
      creerRequest({ signature: signer(AUTRE_CLIENT_ID) }),
    );

    expect(reponse.status).toBe(401);
    expect(await reponse.json()).toEqual({ error: "Non autorisé" });
    expect(enregistrerEchec).toHaveBeenCalledTimes(1);
    expect(reserverEnvoiBrevo).not.toHaveBeenCalled();
  });

  // --- Secrets absents : repli sûr, jamais de 500, jamais de fail-open ------

  it("renvoie 503 (et jamais 500) si BREVO_QUOTA_CLE_INTERNE est absente", async () => {
    vi.stubEnv("BREVO_QUOTA_CLE_INTERNE", "");

    const reponse = await POST(creerRequest());

    expect(reponse.status).toBe(503);
    const corps = await reponse.json();
    expect(corps).toHaveProperty("error");
    // Aucune fuite du nom de variable ni de la valeur dans la réponse.
    expect(corps.error).not.toMatch(/BREVO|CLE_INTERNE/);
    expect(reserverEnvoiBrevo).not.toHaveBeenCalled();
  });

  it("renvoie 503 si BREVO_QUOTA_CLE_INTERNE contient le placeholder public", async () => {
    vi.stubEnv("BREVO_QUOTA_CLE_INTERNE", PLACEHOLDER);

    const reponse = await POST(creerRequest());

    expect(reponse.status).toBe(503);
    expect(reserverEnvoiBrevo).not.toHaveBeenCalled();
  });

  it("renvoie 503 si BREVO_QUOTA_SECRET_CLIENT est absente : pas de fail-open", async () => {
    // Avant correction : secret absent → verifierSignature renvoyait true
    // → le clientId déclaratif était accepté (audit 3ouu B1).
    vi.stubEnv("BREVO_QUOTA_SECRET_CLIENT", "");

    const reponse = await POST(creerRequest());

    expect(reponse.status).toBe(503);
    const corps = await reponse.json();
    expect(corps).toHaveProperty("error");
    expect(corps.error).not.toMatch(/BREVO|SECRET_CLIENT/);
    expect(reserverEnvoiBrevo).not.toHaveBeenCalled();
  });

  it("renvoie 503 si BREVO_QUOTA_SECRET_CLIENT contient le placeholder public", async () => {
    vi.stubEnv("BREVO_QUOTA_SECRET_CLIENT", PLACEHOLDER);

    const reponse = await POST(creerRequest());

    expect(reponse.status).toBe(503);
    expect(reserverEnvoiBrevo).not.toHaveBeenCalled();
  });

  // --- Corps de requête -----------------------------------------------------

  it("renvoie 400 { error } quand le corps n'est pas du JSON", async () => {
    const reponse = await POST(creerRequest({ brut: "{pas-json" }));

    expect(reponse.status).toBe(400);
    const corps = await reponse.json();
    expect(corps).toHaveProperty("error");
    expect(enregistrerEchec).toHaveBeenCalledTimes(1);
  });

  it("renvoie 400 { error } quand le clientId n'est pas un UUID", async () => {
    const reponse = await POST(
      creerRequest({ corps: { clientId: "pas-un-uuid" } }),
    );

    expect(reponse.status).toBe(400);
    const corps = await reponse.json();
    expect(corps).toHaveProperty("error");
    expect(reserverEnvoiBrevo).not.toHaveBeenCalled();
  });
});
