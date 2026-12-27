import { afterEach, describe, expect, it, vi } from "vitest";

const isEnabled = vi.fn();
const on = vi.fn();
const initialize = vi.fn(() => ({ isEnabled, on }));

vi.mock("unleash-client", () => ({ initialize }));

async function charger() {
  vi.resetModules();
  isEnabled.mockReset();
  initialize.mockClear();
  return import("./feature-flags");
}

describe("fonctionnaliteActive", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("renvoie false sans initialiser Unleash quand UNLEASH_URL est absent", async () => {
    vi.stubEnv("UNLEASH_URL", "");
    const { fonctionnaliteActive } = await charger();

    expect(fonctionnaliteActive("nouvelle-interface")).toBe(false);
    expect(initialize).not.toHaveBeenCalled();
  });

  it("interroge Unleash avec le clientId en contexte quand configuré", async () => {
    vi.stubEnv("UNLEASH_URL", "http://unleash.test/api/");
    vi.stubEnv("CLIENT_ID", "client-1");
    const { fonctionnaliteActive } = await charger();
    isEnabled.mockReturnValue(true);

    expect(fonctionnaliteActive("nouvelle-interface")).toBe(true);
    expect(isEnabled).toHaveBeenCalledWith(
      "nouvelle-interface",
      { properties: { clientId: "client-1" } },
      false,
    );
  });

  it("n'initialise Unleash qu'une seule fois pour plusieurs appels", async () => {
    vi.stubEnv("UNLEASH_URL", "http://unleash.test/api/");
    isEnabled.mockReturnValue(false);
    const { fonctionnaliteActive } = await charger();

    fonctionnaliteActive("a");
    fonctionnaliteActive("b");

    expect(initialize).toHaveBeenCalledTimes(1);
  });
});
