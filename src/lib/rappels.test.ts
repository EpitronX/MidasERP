import { describe, expect, it } from "vitest";
import {
  SEUIL_ALERTE_QUOTA,
  ajouterJours,
  calculerDateDemain,
  chargerClesDedupDepuisJson,
  cleDedupAlerteQuota,
  cleDedupRappelJ1,
  construireMessageAlerteQuota,
  construireMessageConfirmationBillet,
  construireMessageRappelJ1,
  dejaAlerteQuotaAujourdhui,
  dejaRappele,
  doitAlerterQuota,
  estEvenementARappeler,
  filtrerEvenementsJ1,
  formaterDateIso,
  joursEntre,
  lirePlafondEnv,
  projeterDateLimiteQuota,
  serialiserClesDedup,
  tauxUsage,
} from "./rappels";

describe("rappels J-1 - dates", () => {
  it("calcule la date de demain (UTC) au format AAAA-MM-JJ", () => {
    expect(calculerDateDemain(new Date("2027-01-02T12:00:00Z"))).toBe("2027-01-03");
    expect(calculerDateDemain(new Date("2027-01-31T23:59:59Z"))).toBe("2027-02-01");
  });

  it("ajoute des jours en conservant le format AAAA-MM-JJ", () => {
    expect(ajouterJours("2027-01-02", 1)).toBe("2027-01-03");
    expect(ajouterJours("2027-01-02", 10)).toBe("2027-01-12");
  });

  it("calcule l'écart en jours", () => {
    expect(joursEntre("2027-01-01", "2027-01-04")).toBe(3);
    expect(joursEntre("2027-01-04", "2027-01-04")).toBe(0);
  });

  it("formate une date ISO", () => {
    expect(formaterDateIso(new Date("2027-03-05T00:00:00Z"))).toBe("2027-03-05");
  });
});

describe("rappels J-1 - filtrage", () => {
  const reference = new Date("2027-01-02T09:00:00Z"); // demain = 2027-01-03

  it("inclut un événement non archivé, non annulé, dont la date est exactement demain", () => {
    const evenements = [
      { id: "e1", nom: "Concert", date: "2027-01-03", statut: "prevu", archive: false, lieuNom: "Salle A" },
    ];
    expect(filtrerEvenementsJ1(evenements, reference).map((e) => e.id)).toEqual(["e1"]);
  });

  it("exclut les événements archivés", () => {
    const e = { id: "e1", nom: "Concert", date: "2027-01-03", statut: "prevu", archive: true };
    expect(estEvenementARappeler(e, "2027-01-03")).toBe(false);
    expect(filtrerEvenementsJ1([e], reference)).toEqual([]);
  });

  it("exclut les événements annulés", () => {
    const e = { id: "e1", nom: "Concert", date: "2027-01-03", statut: "annule", archive: false };
    expect(estEvenementARappeler(e, "2027-01-03")).toBe(false);
    expect(filtrerEvenementsJ1([e], reference)).toEqual([]);
  });

  it("exclut les événements terminés", () => {
    const e = { id: "e1", nom: "Concert", date: "2027-01-03", statut: "termine", archive: false };
    expect(estEvenementARappeler(e, "2027-01-03")).toBe(false);
  });

  it("exclut les événements qui ne sont pas demain (J-2, J+1, autre)", () => {
    const evenements = [
      { id: "j2", nom: "J-2", date: "2027-01-04", statut: "prevu", archive: false },
      { id: "jplus1", nom: "Hier", date: "2027-01-02", statut: "prevu", archive: false },
      { id: "loin", nom: "Loin", date: "2027-02-01", statut: "prevu", archive: false },
    ];
    expect(filtrerEvenementsJ1(evenements, reference)).toEqual([]);
  });

  it("combine les filtres (seul le J-1 éligible passe)", () => {
    const evenements = [
      { id: "ok", nom: "OK", date: "2027-01-03", statut: "confirme", archive: false },
      { id: "archive", nom: "Arch", date: "2027-01-03", statut: "prevu", archive: true },
      { id: "annule", nom: "Ann", date: "2027-01-03", statut: "annule", archive: false },
      { id: "autre-jour", nom: "Autre", date: "2027-01-04", statut: "prevu", archive: false },
    ];
    expect(filtrerEvenementsJ1(evenements, reference).map((e) => e.id)).toEqual(["ok"]);
  });
});

describe("rappels J-1 - dédup journalière (horizon)", () => {
  it("génère une clé de dédup stable par événement et date de rappel", () => {
    expect(cleDedupRappelJ1("evt-1", "2027-01-03")).toBe("rappel-j1:evt-1:2027-01-03");
  });

  it("signale déjà rappelé quand la clé est présente (idempotence journalière)", () => {
    const cles = new Set([cleDedupRappelJ1("evt-1", "2027-01-03")]);
    expect(dejaRappele("evt-1", "2027-01-03", cles)).toBe(true);
    expect(dejaRappele("evt-2", "2027-01-03", cles)).toBe(false);
    // même événement mais autre jour (horizon différent) => pas dédupliqué
    expect(dejaRappele("evt-1", "2027-01-04", cles)).toBe(false);
  });

  it("sérialise/charge les clés de dédup (best-effort fichier)", () => {
    const cles = new Set(["a", "b"]);
    const json = serialiserClesDedup(cles);
    const recharge = chargerClesDedupDepuisJson(json);
    expect([...recharge].sort()).toEqual(["a", "b"]);
    expect(chargerClesDedupDepuisJson("pas du json")).toEqual(new Set());
    expect(chargerClesDedupDepuisJson("{}")).toEqual(new Set());
  });
});

describe("rappels J-1 - message", () => {
  it("construit un message sobre FR avec événement, date, lieu", () => {
    const msg = construireMessageRappelJ1({
      nom: "Scène ouverte",
      date: "2027-01-03",
      lieuNom: "Le Cabaret",
    });
    expect(msg.sujet).toContain("Scène ouverte");
    expect(msg.texte).toContain("Scène ouverte");
    expect(msg.texte).toContain("2027-01-03");
    expect(msg.texte).toContain("Le Cabaret");
  });

  it("gère un lieu absent", () => {
    const msg = construireMessageRappelJ1({ nom: "Concert", date: "2027-01-03", lieuNom: null });
    expect(msg.texte).toContain("Lieu non renseigné");
  });
});

describe("confirmation billet - message", () => {
  it("construit un template sobre FR (événement, billet, date, lieu, nom)", () => {
    const msg = construireMessageConfirmationBillet({
      nomEvenement: "Gala",
      dateEvenement: "2027-02-10",
      lieuNom: "Théâtre",
      nomContact: "Alice",
      montantEuros: 25.5,
    });
    expect(msg.sujet).toContain("Gala");
    expect(msg.texte).toContain("Bonjour Alice");
    expect(msg.texte).toContain("Gala");
    expect(msg.texte).toContain("2027-02-10");
    expect(msg.texte).toContain("Théâtre");
    expect(msg.texte).toContain("25.50 €");
  });

  it("reste sobre sans nom ni montant", () => {
    const msg = construireMessageConfirmationBillet({
      nomEvenement: "Gala",
      dateEvenement: "2027-02-10",
      lieuNom: null,
      nomContact: null,
      montantEuros: null,
    });
    expect(msg.texte).toContain("Bonjour,");
    expect(msg.texte).toContain("Lieu non renseigné");
    expect(msg.texte).not.toContain("Montant");
  });

  it("mentionne la quantité quand plusieurs billets sont confirmés (T2-b1)", () => {
    const msg = construireMessageConfirmationBillet({
      nomEvenement: "Gala",
      dateEvenement: "2027-02-10",
      lieuNom: "Théâtre",
      nomContact: "Alice",
      montantEuros: 75,
      quantite: 3,
    });
    expect(msg.sujet).toContain("Confirmation de billets");
    expect(msg.sujet).toContain("(3)");
    expect(msg.texte).toContain("3 billet(s)");
    expect(msg.texte).toContain("Quantité : 3 billet(s)");
    expect(msg.texte).toContain("Vos 3 billet(s) sont confirmés");
    expect(msg.texte).toContain("75.00 €");
  });

  it("mentionne le libellé du tarif quand fourni (T2-b1)", () => {
    const msg = construireMessageConfirmationBillet({
      nomEvenement: "Gala",
      dateEvenement: "2027-02-10",
      lieuNom: "Théâtre",
      nomContact: "Alice",
      montantEuros: 50,
      quantite: 2,
      tarifLibelle: "Tarif réduit",
    });
    expect(msg.texte).toContain("Tarif : Tarif réduit");
    expect(msg.texte).toContain("2 billet(s)");
  });

  it("rétrocompat : quantite absente/1 => message legacy sans ligne quantité", () => {
    const msg = construireMessageConfirmationBillet({
      nomEvenement: "Gala",
      dateEvenement: "2027-02-10",
      lieuNom: "Théâtre",
      nomContact: "Alice",
      montantEuros: 25.5,
      quantite: 1,
    });
    expect(msg.sujet).toBe("[MIDAS ERP] Confirmation de billet — Gala");
    expect(msg.texte).toContain("Votre billet est confirmé");
    expect(msg.texte).not.toContain("Quantité :");
  });
});

describe("alerte quota 80 % - calcul", () => {
  it("lit un plafond env positif", () => {
    expect(lirePlafondEnv("150")).toBe(150);
    expect(lirePlafondEnv("0")).toBeNull();
    expect(lirePlafondEnv("-1")).toBeNull();
    expect(lirePlafondEnv("abc")).toBeNull();
    expect(lirePlafondEnv(undefined)).toBeNull();
    expect(lirePlafondEnv("")).toBeNull();
  });

  it("calcule le taux d'usage", () => {
    expect(tauxUsage(80, 100)).toBeCloseTo(0.8);
    expect(tauxUsage(0, 100)).toBe(0);
    expect(tauxUsage(10, 0)).toBeNull();
  });

  it("alerte à partir de 80 % (seuil)", () => {
    expect(SEUIL_ALERTE_QUOTA).toBe(0.8);
    expect(doitAlerterQuota(79, 100)).toBe(false);
    expect(doitAlerterQuota(80, 100)).toBe(true);
    expect(doitAlerterQuota(100, 100)).toBe(true);
  });

  it("n'alerte pas sous le floor 25 % (garde bruit RampSend)", () => {
    expect(doitAlerterQuota(10, 100)).toBe(false); // 10 %
    expect(doitAlerterQuota(24, 100)).toBe(false);
  });

  it("ne déclenche pas sur plafond invalide", () => {
    expect(doitAlerterQuota(10, 0)).toBe(false);
    expect(doitAlerterQuota(10, -1)).toBe(false);
  });
});

describe("alerte quota 80 % - projection linéaire (gardes RampSend)", () => {
  it("projette une date limite quand >= 3 jours écoulés (garde min 3 jours)", () => {
    // 80 utilisés en 4 jours => 20/jour, reste 20 => 1 jour => 2027-01-06
    const date = projeterDateLimiteQuota({
      actuel: 80,
      plafond: 100,
      joursEcoules: 4,
      dateReferenceIso: "2027-01-05",
    });
    expect(date).toBe("2027-01-06");
  });

  it("ne projette pas si moins de 3 jours écoulés (garde RampSend)", () => {
    expect(
      projeterDateLimiteQuota({
        actuel: 80,
        plafond: 100,
        joursEcoules: 2,
        dateReferenceIso: "2027-01-05",
      }),
    ).toBeNull();
    expect(
      projeterDateLimiteQuota({
        actuel: 80,
        plafond: 100,
        joursEcoules: 0,
        dateReferenceIso: "2027-01-05",
      }),
    ).toBeNull();
  });

  it("retourne la date de référence si la limite est déjà atteinte", () => {
    expect(
      projeterDateLimiteQuota({
        actuel: 100,
        plafond: 100,
        joursEcoules: 10,
        dateReferenceIso: "2027-01-05",
      }),
    ).toBe("2027-01-05");
  });

  it("retourne null si usage nul (pas de rythme mesurable)", () => {
    expect(
      projeterDateLimiteQuota({
        actuel: 0,
        plafond: 100,
        joursEcoules: 10,
        dateReferenceIso: "2027-01-05",
      }),
    ).toBeNull();
  });
});

describe("alerte quota 80 % - dédup quotidienne", () => {
  it("déduplique par type et jour", () => {
    const cles = new Set([cleDedupAlerteQuota("contacts_email", "2027-01-02")]);
    expect(dejaAlerteQuotaAujourdhui("contacts_email", "2027-01-02", cles)).toBe(true);
    expect(dejaAlerteQuotaAujourdhui("pages_publiques", "2027-01-02", cles)).toBe(false);
    expect(dejaAlerteQuotaAujourdhui("contacts_email", "2027-01-03", cles)).toBe(false);
  });
});

describe("alerte quota 80 % - message", () => {
  it("construit un message avec pourcentage et projection", () => {
    const msg = construireMessageAlerteQuota({
      libelle: "Contacts email (annuaire)",
      actuel: 120,
      plafond: 150,
      dateLimiteEstimee: "2027-01-20",
    });
    expect(msg.sujet).toContain("80 %");
    expect(msg.texte).toContain("120 / 150");
    expect(msg.texte).toContain("2027-01-20");
    expect(msg.texte).toContain("Au rythme actuel");
  });

  it("indique la limite atteinte", () => {
    const msg = construireMessageAlerteQuota({
      libelle: "Pages publiques",
      actuel: 3,
      plafond: 3,
      dateLimiteEstimee: "2027-01-02",
    });
    expect(msg.texte).toContain("La limite est atteinte");
  });
});
