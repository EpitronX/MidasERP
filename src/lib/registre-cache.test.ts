import { afterEach, describe, expect, it, vi } from "vitest";
import {
  creerVerificateurRegistre,
  DUREE_CACHE_MS_DEFAUT,
  DUREE_CACHE_MS_MAX,
  DUREE_REPLI_MANUEL_MS,
} from "./registre-cache";

// Extracteur type des consommateurs (vitrine-portfolio, ged-activation) :
// lit un champ booléen du corps de la réponse.
const extraireActif = (corps: unknown): boolean | undefined =>
  (corps as { actif?: boolean }).actif;

const REPLI = "ACTIVE_REPLI_TEST";

function stubReponse(json: unknown, init?: { ok?: boolean; status?: number }) {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      ok: init?.ok ?? true,
      status: init?.status ?? 200,
      json: async () => json,
    }),
  );
}

function fetchMock(): ReturnType<typeof vi.fn> {
  return globalThis.fetch as unknown as ReturnType<typeof vi.fn>;
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("creerVerificateurRegistre", () => {
  // --- 1. URL du registre en https uniquement ---

  it("refuse une URL de registre en http:// et bascule en repli sans appel réseau", async () => {
    vi.stubEnv("REGISTRE_URL", "http://registre.test");
    vi.stubEnv("CLIENT_ID", "client-1");
    vi.stubEnv(REPLI, "true");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ actif: true }),
      }),
    );

    const verifier = creerVerificateurRegistre(extraireActif, REPLI);
    expect(await verifier()).toBe(true);
    expect(fetchMock()).not.toHaveBeenCalled();
  });

  it("refuse une URL de registre malformée", async () => {
    vi.stubEnv("REGISTRE_URL", "registre.test sans protocole");
    vi.stubEnv("CLIENT_ID", "client-1");
    vi.stubEnv(REPLI, "false");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ actif: true }),
      }),
    );

    const verifier = creerVerificateurRegistre(extraireActif, REPLI);
    expect(await verifier()).toBe(false);
    expect(fetchMock()).not.toHaveBeenCalled();
  });

  it("accepte une URL https et renvoie la valeur extraite", async () => {
    vi.stubEnv("REGISTRE_URL", "https://registre.test");
    vi.stubEnv("CLIENT_ID", "client-1");
    stubReponse({ actif: true });

    const verifier = creerVerificateurRegistre(extraireActif, REPLI);
    expect(await verifier()).toBe(true);
    expect(fetchMock()).toHaveBeenCalledTimes(1);
  });

  // --- 2. Validation zod de la réponse ---

  it("rejette un corps dont un champ exploité a un type inattendu", async () => {
    vi.stubEnv("REGISTRE_URL", "https://registre.test");
    vi.stubEnv("CLIENT_ID", "client-1");
    vi.stubEnv(REPLI, "false");
    // `options` devrait être un tableau de chaînes : corps invalide.
    stubReponse({ actif: true, options: "pas-un-tableau" });

    const verifier = creerVerificateurRegistre(extraireActif, REPLI);
    expect(await verifier()).toBe(false);
    expect(fetchMock()).toHaveBeenCalledTimes(1);
  });

  it("rejette un corps qui n'est pas un objet JSON", async () => {
    vi.stubEnv("REGISTRE_URL", "https://registre.test");
    vi.stubEnv("CLIENT_ID", "client-1");
    vi.stubEnv(REPLI, "false");
    stubReponse("tout-va-bien");

    const verifier = creerVerificateurRegistre(extraireActif, REPLI);
    expect(await verifier()).toBe(false);
    expect(fetchMock()).toHaveBeenCalledTimes(1);
  });

  it("rejette un corps null", async () => {
    vi.stubEnv("REGISTRE_URL", "https://registre.test");
    vi.stubEnv("CLIENT_ID", "client-1");
    vi.stubEnv(REPLI, "false");
    stubReponse(null);

    const verifier = creerVerificateurRegistre(extraireActif, REPLI);
    expect(await verifier()).toBe(false);
    expect(fetchMock()).toHaveBeenCalledTimes(1);
  });

  it("conserve les champs inconnus de la réponse pour l'extracteur", async () => {
    vi.stubEnv("REGISTRE_URL", "https://registre.test");
    vi.stubEnv("CLIENT_ID", "client-1");
    stubReponse({ actif: true, traceId: "trace-42" });

    const verifier = creerVerificateurRegistre(
      (corps) => (corps as { traceId?: string }).traceId === "trace-42",
      REPLI,
    );
    expect(await verifier()).toBe(true);
  });

  // --- 3. TTL de cache borné et expiration ---

  it("sert la valeur en cache sans recontacter le registre dans le TTL", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    vi.stubEnv("REGISTRE_URL", "https://registre.test");
    vi.stubEnv("CLIENT_ID", "client-1");
    stubReponse({ actif: false });

    const verifier = creerVerificateurRegistre(extraireActif, REPLI);
    expect(await verifier()).toBe(false);
    vi.setSystemTime(Date.now() + DUREE_CACHE_MS_DEFAUT - 1000);
    expect(await verifier()).toBe(false);
    expect(fetchMock()).toHaveBeenCalledTimes(1);
  });

  it("reinterroge le registre une fois le TTL par défaut expiré", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    vi.stubEnv("REGISTRE_URL", "https://registre.test");
    vi.stubEnv("CLIENT_ID", "client-1");
    stubReponse({ actif: false });

    const verifier = creerVerificateurRegistre(extraireActif, REPLI);
    expect(await verifier()).toBe(false);
    vi.setSystemTime(Date.now() + DUREE_CACHE_MS_DEFAUT + 1);
    expect(await verifier()).toBe(false);
    expect(fetchMock()).toHaveBeenCalledTimes(2);
  });

  it("plafonne une durée de cache demandée au-delà du maximum", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    vi.stubEnv("REGISTRE_URL", "https://registre.test");
    vi.stubEnv("CLIENT_ID", "client-1");
    stubReponse({ actif: false });

    const verifier = creerVerificateurRegistre(
      extraireActif,
      REPLI,
      DUREE_CACHE_MS_MAX * 10,
    );
    expect(await verifier()).toBe(false);
    // Encore dans le plafond : servi depuis le cache.
    vi.setSystemTime(Date.now() + DUREE_CACHE_MS_MAX - 1000);
    expect(await verifier()).toBe(false);
    expect(fetchMock()).toHaveBeenCalledTimes(1);
    // Au-delà du plafond : le TTL expire malgré la demande initiale.
    vi.setSystemTime(Date.now() + 2000);
    expect(await verifier()).toBe(false);
    expect(fetchMock()).toHaveBeenCalledTimes(2);
  });

  it.each([-1000, 0, Number.NaN])(
    "ignore une durée de cache hors bornes (%p) et retombe sur la valeur par défaut",
    async (duree) => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
      vi.stubEnv("REGISTRE_URL", "https://registre.test");
      vi.stubEnv("CLIENT_ID", "client-1");
      stubReponse({ actif: false });

      const verifier = creerVerificateurRegistre(extraireActif, REPLI, duree);
      expect(await verifier()).toBe(false);
      vi.setSystemTime(Date.now() + DUREE_CACHE_MS_DEFAUT - 1000);
      expect(await verifier()).toBe(false);
      expect(fetchMock()).toHaveBeenCalledTimes(1);
      vi.setSystemTime(Date.now() + DUREE_CACHE_MS_DEFAUT + 1);
      expect(await verifier()).toBe(false);
      expect(fetchMock()).toHaveBeenCalledTimes(2);
    },
  );

  // --- 4. Repli sûr (D13) ---

  it("replie sur le réglage manuel si le registre échoue", async () => {
    vi.stubEnv("REGISTRE_URL", "https://registre.test");
    vi.stubEnv("CLIENT_ID", "client-1");
    vi.stubEnv(REPLI, "true");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("injoignable")));

    const verifier = creerVerificateurRegistre(extraireActif, REPLI);
    expect(await verifier()).toBe(true);
  });

  it("échoue en fail-closed sur un refus explicite du registre", async () => {
    vi.stubEnv("REGISTRE_URL", "https://registre.test");
    vi.stubEnv("CLIENT_ID", "client-1");
    stubReponse({ actif: true }, { ok: false, status: 403 });

    const verifier = creerVerificateurRegistre(extraireActif, REPLI);
    expect(await verifier()).toBe(false);
  });

  it("replie sur le réglage manuel sans registre configuré", async () => {
    vi.stubEnv(REPLI, "true");
    vi.stubGlobal("fetch", vi.fn());

    const verifier = creerVerificateurRegistre(extraireActif, REPLI);
    expect(await verifier()).toBe(true);
    expect(fetchMock()).not.toHaveBeenCalled();
  });

  // --- 5. En-tête x-cle-interne (T-048a) ---

  it("envoie l'en-tête x-cle-interne quand la clé est configurée", async () => {
    vi.stubEnv("REGISTRE_URL", "https://registre.test");
    vi.stubEnv("CLIENT_ID", "client-1");
    vi.stubEnv("CLES_API_CLE_INTERNE", "ma-cle-s2s");
    stubReponse({ actif: true });

    const verifier = creerVerificateurRegistre(extraireActif, REPLI);
    expect(await verifier()).toBe(true);

    const options = fetchMock().mock.calls[0][1] as {
      headers?: Record<string, string>;
    };
    expect(options.headers?.["x-cle-interne"]).toBe("ma-cle-s2s");
  });

  it("n'envoie aucun en-tête si la clé est absente", async () => {
    vi.stubEnv("REGISTRE_URL", "https://registre.test");
    vi.stubEnv("CLIENT_ID", "client-1");
    stubReponse({ actif: true });

    const verifier = creerVerificateurRegistre(extraireActif, REPLI);
    expect(await verifier()).toBe(true);

    const options = fetchMock().mock.calls[0][1] as
      | { headers?: Record<string, string> }
      | undefined;
    expect(options?.headers?.["x-cle-interne"]).toBeUndefined();
  });

  // --- 6. Grâce bornée + fail-closed sur indisponibilité ---

  it("réutilise un true en cache pendant la grâce quand le registre devient indisponible, puis fail-closed après expiration", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    vi.stubEnv("REGISTRE_URL", "https://registre.test");
    vi.stubEnv("CLIENT_ID", "client-1");
    stubReponse({ actif: true });

    // TTL court pour forcer une ré-interrogation avant expiration de la grâce (5 min).
    const verifier = creerVerificateurRegistre(extraireActif, REPLI, 60_000);
    expect(await verifier()).toBe(true);

    // Le registre devient injoignable.
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("injoignable")));

    // TTL expiré (t+61s) mais grâce encore active (< 5 min depuis le succès).
    vi.setSystemTime(Date.now() + 61_000);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await verifier()).toBe(true);
    expect(warn).toHaveBeenCalledOnce();

    // Toujours dans la grâce, mais en backoff (pas de nouvel appel réseau).
    vi.setSystemTime(Date.now() + 30_000);
    expect(await verifier()).toBe(true);
    // 1 appel initial (succès) + 1 appel après TTL expiré (indispo) = 2
    expect(fetchMock()).toHaveBeenCalledTimes(1);

    // Au-delà de la grâce (5 min depuis le dernier succès) : fail-closed.
    vi.setSystemTime(new Date("2026-01-01T00:06:00Z"));
    expect(await verifier()).toBe(false);
  });

  it("n'accorde pas de grâce à une valeur false mise en cache lors d'une indisponibilité", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    vi.stubEnv("REGISTRE_URL", "https://registre.test");
    vi.stubEnv("CLIENT_ID", "client-1");
    stubReponse({ actif: false });

    const verifier = creerVerificateurRegistre(extraireActif, REPLI, 60_000);
    expect(await verifier()).toBe(false);

    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("injoignable")));
    vi.setSystemTime(Date.now() + 61_000);
    expect(await verifier()).toBe(false);
  });

  // --- 7. Refus explicite invalide le cache ---

  it("invalide un true en cache sur refus explicite 401 puis recontacte le registre", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    vi.stubEnv("REGISTRE_URL", "https://registre.test");
    vi.stubEnv("CLIENT_ID", "client-1");
    stubReponse({ actif: true });

    const verifier = creerVerificateurRegistre(extraireActif, REPLI, 60_000);
    expect(await verifier()).toBe(true);

    // Refus explicite après expiration du TTL.
    stubReponse({ actif: true }, { ok: false, status: 401 });
    vi.setSystemTime(Date.now() + 61_000);
    expect(await verifier()).toBe(false);

    // Le refus est mis en cache (backoff) : pas de nouvel appel réseau.
    vi.setSystemTime(Date.now() + 30_000);
    expect(await verifier()).toBe(false);
    expect(fetchMock()).toHaveBeenCalledTimes(1);
  });

  // --- 8. Repli manuel borné (fenêtre + avertissement unique) ---

  it("refuse le repli manuel true après expiration de la fenêtre sans réponse du registre", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    vi.stubEnv("REGISTRE_URL", "https://registre.test");
    vi.stubEnv("CLIENT_ID", "client-1");
    vi.stubEnv(REPLI, "true");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("injoignable")));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    const verifier = creerVerificateurRegistre(extraireActif, REPLI, 60_000);
    // Premier appel dans la fenêtre : repli manuel accepté.
    expect(await verifier()).toBe(true);

    // Au-delà de la fenêtre de repli manuel : fail-closed + avertissement unique.
    vi.setSystemTime(Date.now() + DUREE_REPLI_MANUEL_MS + 1);
    expect(await verifier()).toBe(false);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).toContain("réglage manuel expiré");

    // Avertissement non répété aux appels suivants.
    vi.setSystemTime(Date.now() + 61_000);
    expect(await verifier()).toBe(false);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("honore un retour du registre après expiration du repli manuel", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    vi.stubEnv("REGISTRE_URL", "https://registre.test");
    vi.stubEnv("CLIENT_ID", "client-1");
    vi.stubEnv(REPLI, "true");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("injoignable")));

    const verifier = creerVerificateurRegistre(extraireActif, REPLI, 60_000);
    expect(await verifier()).toBe(true);

    // Fenêtre expirée : fail-closed.
    vi.setSystemTime(Date.now() + DUREE_REPLI_MANUEL_MS + 1);
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await verifier()).toBe(false);

    // Le registre redevient disponible : sa réponse fait foi.
    stubReponse({ actif: true });
    vi.setSystemTime(Date.now() + 61_000);
    expect(await verifier()).toBe(true);
  });

  // --- 9. Repli sur réponses invalides / extraction défaillante ---

  it("replie sur JSON invalide (corps non parseable)", async () => {
    vi.stubEnv("REGISTRE_URL", "https://registre.test");
    vi.stubEnv("CLIENT_ID", "client-1");
    vi.stubEnv(REPLI, "false");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => {
          throw new SyntaxError("invalid json");
        },
      }),
    );

    const verifier = creerVerificateurRegistre(extraireActif, REPLI);
    expect(await verifier()).toBe(false);
  });

  it("replie quand l'extracteur lève une exception", async () => {
    vi.stubEnv("REGISTRE_URL", "https://registre.test");
    vi.stubEnv("CLIENT_ID", "client-1");
    vi.stubEnv(REPLI, "false");
    stubReponse({ actif: true });

    const verifier = creerVerificateurRegistre(() => {
      throw new Error("boom");
    }, REPLI);
    expect(await verifier()).toBe(false);
  });

  it("replie quand l'extracteur retourne une valeur non booléenne", async () => {
    vi.stubEnv("REGISTRE_URL", "https://registre.test");
    vi.stubEnv("CLIENT_ID", "client-1");
    vi.stubEnv(REPLI, "false");
    stubReponse({ autre: "champ" });

    const verifier = creerVerificateurRegistre(() => undefined, REPLI);
    expect(await verifier()).toBe(false);
  });

  it("applique un backoff sans spam réseau quand le registre est indisponible et qu'aucune valeur n'est connue", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    vi.stubEnv("REGISTRE_URL", "https://registre.test");
    vi.stubEnv("CLIENT_ID", "client-1");
    vi.stubEnv(REPLI, "true");
    const fetch = vi.fn().mockRejectedValue(new Error("injoignable"));
    vi.stubGlobal("fetch", fetch);

    const verifier = creerVerificateurRegistre(extraireActif, REPLI, 60_000);
    expect(await verifier()).toBe(true);
    // Deuxième appel dans le TTL de backoff : pas de nouvel appel réseau.
    vi.setSystemTime(Date.now() + 30_000);
    expect(await verifier()).toBe(true);
    expect(fetch).toHaveBeenCalledTimes(1);

    // Après expiration du TTL : nouvelle tentative réseau.
    vi.setSystemTime(Date.now() + 31_000);
    expect(await verifier()).toBe(true);
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});
