import { describe, expect, it } from "vitest";
import { ErreurConfiguration, lireEnv } from "./env";

describe("validation de l'environnement", () => {
  it("accepte un environnement minimal et ignore les variables optionnelles vides", () => {
    const env = lireEnv({
      DATABASE_URL: "postgres://midaserp:motdepasse@localhost:5432/midaserp",
      SESSION_SECRET: "valeur-de-test-suffisamment-longue-123456",
      PLAFOND_CONTACTS_EMAIL: "",
      SENTRY_TRACES_SAMPLE_RATE: "1.0",
      MASQUER_BADGE_MIDASERP: "false",
    });

    expect(env.DATABASE_URL).toBe(
      "postgres://midaserp:motdepasse@localhost:5432/midaserp",
    );
    expect(env.PLAFOND_CONTACTS_EMAIL).toBeUndefined();
    expect(env.SENTRY_TRACES_SAMPLE_RATE).toBe("1.0");
    expect(env.MASQUER_BADGE_MIDASERP).toBe("false");
  });

  it("refuse un entier positif mal forme en nommant la variable", () => {
    expect(() => lireEnv({ PLAFOND_CONTACTS_EMAIL: "beaucoup" })).toThrow(
      ErreurConfiguration,
    );
    expect(() => lireEnv({ PLAFOND_CONTACTS_EMAIL: "beaucoup" })).toThrow(
      /PLAFOND_CONTACTS_EMAIL/,
    );
  });

  it("refuse un booleen autre que true ou false", () => {
    expect(() => lireEnv({ VITRINE_PORTFOLIO_ACTIVE: "oui" })).toThrow(
      /VITRINE_PORTFOLIO_ACTIVE/,
    );
  });

  it("refuse une URL de base non PostgreSQL", () => {
    expect(() =>
      lireEnv({ DATABASE_URL: "mysql://localhost/midaserp" }),
    ).toThrow(/DATABASE_URL/);
  });

  it("refuse un taux d'echantillonnage hors de l'intervalle 0 a 1", () => {
    expect(() => lireEnv({ SENTRY_TRACES_SAMPLE_RATE: "1.5" })).toThrow(
      /SENTRY_TRACES_SAMPLE_RATE/,
    );
  });
});
