import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  genererMotDePasseDemo,
  verifierAutorisationSeedDemo,
} from "../lib/donnees-demo";

describe("verifierAutorisationSeedDemo (garde seed demo)", () => {
  const envOriginal = { ...process.env };

  beforeEach(() => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("DEMO_AUTORISER_PRODUCTION", undefined);
  });

  afterEach(() => {
    // Restaurer l'environnement original
    for (const key of Object.keys(process.env)) {
      if (!(key in envOriginal)) {
        vi.stubEnv(key, undefined);
      }
    }
    for (const [key, value] of Object.entries(envOriginal)) {
      vi.stubEnv(key, value);
    }
  });

  it("autorise en developpement (NODE_ENV=development)", () => {
    vi.stubEnv("NODE_ENV", "development");
    const resultat = verifierAutorisationSeedDemo(process.env);
    expect(resultat.autorise).toBe(true);
    expect(resultat.raison).toContain("non-production");
  });

  it("autorise en test (NODE_ENV=test)", () => {
    vi.stubEnv("NODE_ENV", "test");
    const resultat = verifierAutorisationSeedDemo(process.env);
    expect(resultat.autorise).toBe(true);
    expect(resultat.raison).toContain("non-production");
  });

  it("autorise quand NODE_ENV n'est pas defini", () => {
    vi.stubEnv("NODE_ENV", undefined);
    const resultat = verifierAutorisationSeedDemo(process.env);
    expect(resultat.autorise).toBe(true);
    expect(resultat.raison).toContain("non-production");
  });

  it("refuse en production sans autorisation explicite", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DEMO_AUTORISER_PRODUCTION", undefined);
    const resultat = verifierAutorisationSeedDemo(process.env);
    expect(resultat.autorise).toBe(false);
    expect(resultat.raison).toContain("refuse en production");
  });

  it("refuse en production avec DEMO_AUTORISER_PRODUCTION=fausse valeur", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DEMO_AUTORISER_PRODUCTION", "oui"); // ancienne valeur, non valide
    const resultat = verifierAutorisationSeedDemo(process.env);
    expect(resultat.autorise).toBe(false);
    expect(resultat.raison).toContain("refuse en production");
  });

  it("refuse en production avec DEMO_AUTORISER_PRODUCTION=false", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DEMO_AUTORISER_PRODUCTION", "false");
    const resultat = verifierAutorisationSeedDemo(process.env);
    expect(resultat.autorise).toBe(false);
    expect(resultat.raison).toContain("refuse en production");
  });

  it("autorise en production avec DEMO_AUTORISER_PRODUCTION=true explicite", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DEMO_AUTORISER_PRODUCTION", "true");
    const resultat = verifierAutorisationSeedDemo(process.env);
    expect(resultat.autorise).toBe(true);
    expect(resultat.raison).toContain("autorisee via DEMO_AUTORISER_PRODUCTION=true");
  });
});

describe("genererMotDePasseDemo (generation mot de passe aleatoire)", () => {
  it("genere un mot de passe non vide", () => {
    const mdp = genererMotDePasseDemo();
    expect(mdp).toBeTruthy();
    expect(mdp.length).toBeGreaterThan(0);
  });

  it("genere un mot de passe d'au moins 16 caracteres", () => {
    const mdp = genererMotDePasseDemo();
    expect(mdp.length).toBeGreaterThanOrEqual(16);
  });

  it("genere des mots de passes differents a chaque appel (aleatoire)", () => {
    const mdp1 = genererMotDePasseDemo();
    const mdp2 = genererMotDePasseDemo();
    // Tres faible probabilite de collision avec 24 octets aleatoires
    expect(mdp1).not.toBe(mdp2);
  });

  it("genere uniquement des caracteres valides base64url (sans +, /, =)", () => {
    const mdp = genererMotDePasseDemo();
    expect(mdp).not.toMatch(/[+/=]/);
    // Doit matcher le pattern base64url
    expect(mdp).toMatch(/^[A-Za-z0-9_-]+$/);
  });
});