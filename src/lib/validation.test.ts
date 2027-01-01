import { describe, it, expect } from "vitest";
import {
  evenementSchema,
  lieuSchema,
  artisteSchema,
  contactSchema,
  billetSchema,
  soumissionModuleSchema,
  commandeModuleSchema,
  executionModuleClientSchema,
  echeanceSchema,
  idSchema,
  lireCorps,
  TAILLE_CORPS_JSON_MAX,
  validerCorps,
} from "./validation";

describe("validerCorps", () => {
  it("accepte un événement valide", () => {
    const resultat = validerCorps(evenementSchema, {
      nom: "Soirée stand-up simulée",
      date: "2027-01-15",
    });
    expect(resultat.succes).toBe(true);
  });

  it("rejette un événement sans date", () => {
    const resultat = validerCorps(evenementSchema, {
      nom: "Soirée stand-up simulée",
    });
    expect(resultat.succes).toBe(false);
  });

  it("rejette une date mal formée", () => {
    const resultat = validerCorps(evenementSchema, {
      nom: "Soirée",
      date: "15/01/2027",
    });
    expect(resultat.succes).toBe(false);
  });

  it("rejette un lieu sans nom", () => {
    const resultat = validerCorps(lieuSchema, { ville: "Strasbourg" });
    expect(resultat.succes).toBe(false);
  });

  it("rejette un email invalide pour un artiste", () => {
    const resultat = validerCorps(artisteSchema, {
      nom: "Artiste simulé",
      email: "pas-un-email",
    });
    expect(resultat.succes).toBe(false);
  });

  it("accepte un contact sans email", () => {
    const resultat = validerCorps(contactSchema, { nom: "Contact simulé" });
    expect(resultat.succes).toBe(true);
  });

  it("rejette un billet avec un prix négatif", () => {
    const resultat = validerCorps(billetSchema, {
      evenementId: "00000000-0000-0000-0000-000000000000",
      prix: -5,
    });
    expect(resultat.succes).toBe(false);
  });

  it("accepte une soumission de module valide", () => {
    const resultat = validerCorps(soumissionModuleSchema, {
      nomAuteur: "Auteur simulé",
      emailAuteur: "auteur@exemple.test",
      nom: "Module simulé",
      slug: "module-simule",
      description: "Un module de démonstration.",
      numeroVersion: "1.0.0",
      versionGuidelineAcceptee: "1",
    });
    expect(resultat.succes).toBe(true);
  });

  it("rejette un slug avec des majuscules ou des espaces", () => {
    const resultat = validerCorps(soumissionModuleSchema, {
      nomAuteur: "Auteur simulé",
      emailAuteur: "auteur@exemple.test",
      nom: "Module simulé",
      slug: "Module Simulé",
      description: "Un module de démonstration.",
      numeroVersion: "1.0.0",
      versionGuidelineAcceptee: "1",
    });
    expect(resultat.succes).toBe(false);
  });

  it("rejette un panier vide", () => {
    const resultat = validerCorps(commandeModuleSchema, {
      sousDomaine: "moncollectif",
      moduleIds: [],
    });
    expect(resultat.succes).toBe(false);
  });

  it("rejette un appel d'exécution sans clientId valide", () => {
    const resultat = validerCorps(executionModuleClientSchema, {
      clientId: "pas-un-uuid",
      fonctionExportee: "transformer",
    });
    expect(resultat.succes).toBe(false);
  });

  it("accepte un appel d'exécution valide sans entrée", () => {
    const resultat = validerCorps(executionModuleClientSchema, {
      clientId: "00000000-0000-0000-0000-000000000000",
      fonctionExportee: "transformer",
    });
    expect(resultat.succes).toBe(true);
  });
});

// T-041 : les champs du prévisionnel de trésorerie envoyés par le
// formulaire /echeances ne doivent pas être stripés à la validation,
// sinon les routes ne les persistent jamais.
describe("echeanceSchema (T-041, champs du prévisionnel)", () => {
  it("conserve sens, recurrence et actif (non stripés)", () => {
    const resultat = validerCorps(echeanceSchema, {
      libelle: "Cotisation trimestrielle",
      dateEcheance: "2027-03-15",
      montant: 120,
      alerte: true,
      sens: "entree",
      recurrence: "trimestrielle",
      actif: false,
    });
    expect(resultat.succes).toBe(true);
    if (!resultat.succes) return;
    expect(resultat.donnees.sens).toBe("entree");
    expect(resultat.donnees.recurrence).toBe("trimestrielle");
    expect(resultat.donnees.actif).toBe(false);
  });

  it("accepte un corps historique sans ces champs (compatibilité API)", () => {
    const resultat = validerCorps(echeanceSchema, {
      libelle: "Loyer",
      dateEcheance: "2027-01-05",
      montant: 800,
    });
    expect(resultat.succes).toBe(true);
    if (!resultat.succes) return;
    expect(resultat.donnees.sens).toBeUndefined();
    expect(resultat.donnees.recurrence).toBeUndefined();
    expect(resultat.donnees.actif).toBeUndefined();
  });

  it("accepte recurrence null explicite (échéance ponctuelle)", () => {
    const resultat = validerCorps(echeanceSchema, {
      libelle: "Loyer",
      dateEcheance: "2027-01-05",
      recurrence: null,
    });
    expect(resultat.succes).toBe(true);
  });

  it("rejette un sens inconnu", () => {
    const resultat = validerCorps(echeanceSchema, {
      libelle: "Loyer",
      dateEcheance: "2027-01-05",
      sens: "contrepied",
    });
    expect(resultat.succes).toBe(false);
  });

  it("rejette une récurrence inconnue", () => {
    const resultat = validerCorps(echeanceSchema, {
      libelle: "Loyer",
      dateEcheance: "2027-01-05",
      recurrence: "hebdomadaire",
    });
    expect(resultat.succes).toBe(false);
  });
});

// T-063 : lecture de corps JSON bornée (P1-C15/ReDoS) — aucune exception
// propagée, aucun réseau ni base : une `Request` locale suffit.
describe("lireCorps (T-063)", () => {
  const url = "http://localhost/api/exemple";

  it("retourne le corps analysé pour un JSON valide", async () => {
    const request = new Request(url, {
      method: "POST",
      body: JSON.stringify({ nom: "Soirée stand-up simulée" }),
    });
    const resultat = await lireCorps(request);
    expect(resultat.ok).toBe(true);
    if (!resultat.ok) return;
    expect(resultat.corps).toEqual({ nom: "Soirée stand-up simulée" });
  });

  it("retourne 400 pour un corps non JSON", async () => {
    const request = new Request(url, { method: "POST", body: "pas du json" });
    const resultat = await lireCorps(request);
    expect(resultat).toEqual({
      ok: false,
      statut: 400,
      erreur: "Corps JSON invalide",
    });
  });

  it("retourne 400 pour un corps absent", async () => {
    const request = new Request(url, { method: "POST" });
    const resultat = await lireCorps(request);
    expect(resultat).toEqual({
      ok: false,
      statut: 400,
      erreur: "Corps JSON invalide",
    });
  });

  it("retourne 413 sans lire le corps si content-length dépasse la borne", async () => {
    const request = new Request(url, {
      method: "POST",
      headers: { "content-length": String(TAILLE_CORPS_JSON_MAX + 1) },
    });
    const resultat = await lireCorps(request);
    expect(resultat).toEqual({
      ok: false,
      statut: 413,
      erreur: "Corps trop volumineux",
    });
  });

  it("retourne 413 pour un corps plus long que la borne", async () => {
    // Corps plus grand que la borne, sans en-tête content-length fiable :
    // la lecture doit s'interrompre (tronçons) plutôt que tout charger.
    const grosCorps = new Uint8Array(TAILLE_CORPS_JSON_MAX + 1024).fill(0x61);
    const request = new Request(url, { method: "POST", body: grosCorps });
    const resultat = await lireCorps(request);
    expect(resultat).toEqual({
      ok: false,
      statut: 413,
      erreur: "Corps trop volumineux",
    });
  });
});

// T-063 : identifiant d'URL (segment [id]) — aligné sur z.string().uuid()
// déjà utilisé dans les schémas de corps du dépôt.
describe("idSchema (T-063)", () => {
  it("accepte un UUID v4 valide", () => {
    expect(idSchema.safeParse("550e8400-e29b-41d4-a716-446655440000").success).toBe(true);
  });

  it("rejette un identifiant non UUID", () => {
    expect(idSchema.safeParse("abc").success).toBe(false);
  });

  it("rejette un identifiant vide", () => {
    expect(idSchema.safeParse("").success).toBe(false);
  });
});

// P0 RSI ③a : la capacité d'événement (jauge anti-surréservation) doit être
// exposée en validation (optionnelle, entière, >= 0, nullable).
describe("evenementSchema — capacite (P0 anti-surréservation)", () => {
  it("accepte un événement sans capacite (jauge non configurée)", () => {
    const resultat = validerCorps(evenementSchema, {
      nom: "Soirée",
      date: "2027-01-15",
    });
    expect(resultat.succes).toBe(true);
  });

  it("accepte une capacite nulle (pas de limite)", () => {
    const resultat = validerCorps(evenementSchema, {
      nom: "Soirée",
      date: "2027-01-15",
      capacite: null,
    });
    expect(resultat.succes).toBe(true);
  });

  it("accepte une capacite entière positive", () => {
    const resultat = validerCorps(evenementSchema, {
      nom: "Soirée",
      date: "2027-01-15",
      capacite: 150,
    });
    expect(resultat.succes).toBe(true);
  });

  it("accepte une capacite à 0 (liste d'attente immédiate)", () => {
    const resultat = validerCorps(evenementSchema, {
      nom: "Soirée",
      date: "2027-01-15",
      capacite: 0,
    });
    expect(resultat.succes).toBe(true);
  });

  it("rejette une capacite négative", () => {
    const resultat = validerCorps(evenementSchema, {
      nom: "Soirée",
      date: "2027-01-15",
      capacite: -1,
    });
    expect(resultat.succes).toBe(false);
    if (!resultat.succes) {
      expect(resultat.erreur).toContain("négative");
    }
  });

  it("rejette une capacite décimale", () => {
    const resultat = validerCorps(evenementSchema, {
      nom: "Soirée",
      date: "2027-01-15",
      capacite: 10.5,
    });
    expect(resultat.succes).toBe(false);
  });
});
