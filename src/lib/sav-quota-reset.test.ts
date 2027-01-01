import { describe, it, expect } from "vitest";
import {
  construireLogsResetSav,
  debutMois,
  debutMoisPrecedent,
  libelleMois,
  resetQuotasSav,
  resetSavQuotasMensuel,
  type SnapshotQuotaSavClient,
} from "./sav-quota-reset";

describe("sav-quota-reset - debutMois", () => {
  it("retourne le 1er du mois UTC à minuit", () => {
    const d = debutMois(new Date("2026-03-15T14:30:00.000Z"));
    expect(d.toISOString()).toBe("2026-03-01T00:00:00.000Z");
  });

  it("reste stable si déjà le 1er du mois", () => {
    const d = debutMois(new Date("2026-01-01T00:00:00.000Z"));
    expect(d.toISOString()).toBe("2026-01-01T00:00:00.000Z");
  });

  it("gère une année bissextile (février)", () => {
    const d = debutMois(new Date("2024-02-29T23:59:59.000Z"));
    expect(d.toISOString()).toBe("2024-02-01T00:00:00.000Z");
  });
});

describe("sav-quota-reset - debutMoisPrecedent", () => {
  it("retourne le 1er du mois précédent", () => {
    const d = debutMoisPrecedent(new Date("2026-03-15T14:30:00.000Z"));
    expect(d.toISOString()).toBe("2026-02-01T00:00:00.000Z");
  });

  it("bascule sur l'année précédente en janvier", () => {
    const d = debutMoisPrecedent(new Date("2026-01-10T08:00:00.000Z"));
    expect(d.toISOString()).toBe("2025-12-01T00:00:00.000Z");
  });

  it("gère le passage mars -> février en année bissextile", () => {
    const d = debutMoisPrecedent(new Date("2024-03-01T00:00:00.000Z"));
    expect(d.toISOString()).toBe("2024-02-01T00:00:00.000Z");
  });
});

describe("sav-quota-reset - libelleMois", () => {
  it("formate AAAA-MM", () => {
    expect(libelleMois(new Date("2026-03-15T00:00:00.000Z"))).toBe("2026-03");
  });

  it("pad le mois sur 2 chiffres", () => {
    expect(libelleMois(new Date("2026-01-05T00:00:00.000Z"))).toBe("2026-01");
  });

  it("gère décembre", () => {
    expect(libelleMois(new Date("2025-12-31T23:59:59.000Z"))).toBe("2025-12");
  });
});

describe("sav-quota-reset - resetSavQuotasMensuel", () => {
  const snapshots: SnapshotQuotaSavClient[] = [
    { clientId: "client-a", ticketsMoisPrecedent: 3 },
    { clientId: "client-b", ticketsMoisPrecedent: 0 },
    { clientId: "client-c", ticketsMoisPrecedent: 12 },
  ];

  it("retourne un résultat vide pour une liste vide", () => {
    expect(resetSavQuotasMensuel([])).toEqual({
      reset: 0,
      clients: [],
      erreurs: [],
    });
  });

  it("réinitialise tous les clients quand aucun filtre", () => {
    const resultat = resetSavQuotasMensuel(snapshots);
    expect(resultat).toEqual({
      reset: 3,
      clients: ["client-a", "client-b", "client-c"],
      erreurs: [],
    });
  });

  it("filtre sur un clientId ciblé", () => {
    const resultat = resetSavQuotasMensuel(snapshots, "client-b");
    expect(resultat).toEqual({
      reset: 1,
      clients: ["client-b"],
      erreurs: [],
    });
  });

  it("retourne une erreur si le clientId ciblé est introuvable", () => {
    const resultat = resetSavQuotasMensuel(snapshots, "inconnu");
    expect(resultat.reset).toBe(0);
    expect(resultat.clients).toEqual([]);
    expect(resultat.erreurs).toEqual([
      'Client "inconnu" introuvable dans les instantanés fournis',
    ]);
  });

  it("accepte un clientId ciblé avec espaces (trim)", () => {
    const resultat = resetSavQuotasMensuel(snapshots, "  client-a  ");
    expect(resultat).toEqual({
      reset: 1,
      clients: ["client-a"],
      erreurs: [],
    });
  });

  it("ignore un snapshot avec clientId vide et rapporte une erreur", () => {
    const resultat = resetSavQuotasMensuel([
      { clientId: "", ticketsMoisPrecedent: 2 },
      { clientId: "client-ok", ticketsMoisPrecedent: 1 },
    ]);
    expect(resultat.reset).toBe(1);
    expect(resultat.clients).toEqual(["client-ok"]);
    expect(resultat.erreurs).toEqual(["Instantané ignoré : clientId manquant"]);
  });

  it("ignore un snapshot avec clientId espaces uniquement", () => {
    const resultat = resetSavQuotasMensuel([
      { clientId: "   ", ticketsMoisPrecedent: 0 },
    ]);
    expect(resultat.reset).toBe(0);
    expect(resultat.erreurs).toHaveLength(1);
    expect(resultat.erreurs[0]).toContain("clientId manquant");
  });

  it("signale un compteur négatif et n'incrémente pas reset", () => {
    const resultat = resetSavQuotasMensuel([
      { clientId: "client-neg", ticketsMoisPrecedent: -1 },
    ]);
    expect(resultat.reset).toBe(0);
    expect(resultat.clients).toEqual([]);
    expect(resultat.erreurs).toEqual([
      'Client "client-neg" : compteur ticketsMoisPrecedent invalide (-1)',
    ]);
  });

  it("signale un compteur NaN", () => {
    const resultat = resetSavQuotasMensuel([
      { clientId: "client-nan", ticketsMoisPrecedent: Number.NaN },
    ]);
    expect(resultat.reset).toBe(0);
    expect(resultat.erreurs[0]).toContain("invalide");
  });

  it("signale un compteur Infinity", () => {
    const resultat = resetSavQuotasMensuel([
      { clientId: "client-inf", ticketsMoisPrecedent: Number.POSITIVE_INFINITY },
    ]);
    expect(resultat.reset).toBe(0);
    expect(resultat.erreurs[0]).toContain("invalide");
  });

  it("signale un doublon et conserve le premier", () => {
    const resultat = resetSavQuotasMensuel([
      { clientId: "client-a", ticketsMoisPrecedent: 2 },
      { clientId: "client-a", ticketsMoisPrecedent: 9 },
    ]);
    expect(resultat.reset).toBe(1);
    expect(resultat.clients).toEqual(["client-a"]);
    expect(resultat.erreurs).toEqual([
      'Client "client-a" en doublon : entrée ignorée',
    ]);
  });

  it("accepte un compteur à 0 (client sans ticket le mois précédent)", () => {
    const resultat = resetSavQuotasMensuel([
      { clientId: "client-zero", ticketsMoisPrecedent: 0 },
    ]);
    expect(resultat).toEqual({
      reset: 1,
      clients: ["client-zero"],
      erreurs: [],
    });
  });

  it("combine erreurs et succès dans le même lot", () => {
    const resultat = resetSavQuotasMensuel([
      { clientId: "client-ok", ticketsMoisPrecedent: 4 },
      { clientId: "", ticketsMoisPrecedent: 1 },
      { clientId: "client-bad", ticketsMoisPrecedent: -2 },
      { clientId: "client-ok2", ticketsMoisPrecedent: 0 },
    ]);
    expect(resultat.reset).toBe(2);
    expect(resultat.clients).toEqual(["client-ok", "client-ok2"]);
    expect(resultat.erreurs).toHaveLength(2);
  });

  it("ne traite pas les autres clients quand un filtre est fourni", () => {
    const resultat = resetSavQuotasMensuel(
      [
        { clientId: "client-a", ticketsMoisPrecedent: -1 }, // invalide mais hors cible
        { clientId: "client-b", ticketsMoisPrecedent: 5 },
      ],
      "client-b",
    );
    expect(resultat).toEqual({
      reset: 1,
      clients: ["client-b"],
      erreurs: [],
    });
  });

  it("traite un clientId non trimme dans les snapshots quand le filtre trimme correspond", () => {
    // Le snapshot a un id exact "client-a", filtre " client-a " => cible "client-a" match
    const resultat = resetSavQuotasMensuel(
      [{ clientId: "client-a", ticketsMoisPrecedent: 1 }],
      " client-a ",
    );
    expect(resultat.reset).toBe(1);
    expect(resultat.clients).toEqual(["client-a"]);
  });

  it("supporte la signature mission resetSavQuotasMensuel(clientId?) sans snapshots => erreur ciblée", () => {
    const resultat = resetSavQuotasMensuel("client-x");
    expect(resultat).toEqual({
      reset: 0,
      clients: [],
      erreurs: ['Client "client-x" introuvable dans les instantanés fournis'],
    });
  });

  it("supporte la signature mission resetSavQuotasMensuel() sans argument", () => {
    const resultat = resetSavQuotasMensuel();
    expect(resultat).toEqual({ reset: 0, clients: [], erreurs: [] });
  });

  it("supporte resetSavQuotasMensuel(undefined, snapshots) (filtre absent)", () => {
    const resultat = resetSavQuotasMensuel(undefined, [
      { clientId: "client-a", ticketsMoisPrecedent: 2 },
    ]);
    expect(resultat).toEqual({
      reset: 1,
      clients: ["client-a"],
      erreurs: [],
    });
  });

  it("supporte resetSavQuotasMensuel(clientId, snapshots) (forme inversée)", () => {
    const resultat = resetSavQuotasMensuel("client-a", [
      { clientId: "client-a", ticketsMoisPrecedent: 2 },
      { clientId: "client-b", ticketsMoisPrecedent: 1 },
    ]);
    expect(resultat).toEqual({
      reset: 1,
      clients: ["client-a"],
      erreurs: [],
    });
  });
});

describe("sav-quota-reset - alias resetQuotasSav", () => {
  it("expose l'alias resetQuotasSav pointant vers la même fonction", () => {
    expect(resetQuotasSav).toBe(resetSavQuotasMensuel);
  });

  it("resetQuotasSav fonctionne comme resetSavQuotasMensuel", () => {
    const resultat = resetQuotasSav([{ clientId: "client-a", ticketsMoisPrecedent: 4 }]);
    expect(resultat).toEqual({ reset: 1, clients: ["client-a"], erreurs: [] });
  });
});

describe("sav-quota-reset - construireLogsResetSav", () => {
  const reference = new Date("2026-04-01T00:00:00.000Z");

  it("construit un log JSON structuré par client traité", () => {
    const snapshots: SnapshotQuotaSavClient[] = [
      { clientId: "client-a", ticketsMoisPrecedent: 5, palier: "Essentiel" },
      { clientId: "client-b", ticketsMoisPrecedent: 0, palier: "Pro" },
    ];
    const resultat = resetSavQuotasMensuel(snapshots);
    const logs = construireLogsResetSav(snapshots, resultat, reference);

    expect(logs).toEqual([
      {
        action: "sav-quota-reset",
        clientId: "client-a",
        palier: "Essentiel",
        quotasAvant: { ticketsMoisPrecedent: 5 },
        quotasApres: { ticketsMoisPrecedent: 0 },
        timestamp: "2026-04-01T00:00:00.000Z",
      },
      {
        action: "sav-quota-reset",
        clientId: "client-b",
        palier: "Pro",
        quotasAvant: { ticketsMoisPrecedent: 0 },
        quotasApres: { ticketsMoisPrecedent: 0 },
        timestamp: "2026-04-01T00:00:00.000Z",
      },
    ]);
  });

  it("n'émet pas de log pour les clients en erreur/non traités", () => {
    const snapshots: SnapshotQuotaSavClient[] = [
      { clientId: "", ticketsMoisPrecedent: 2 },
      { clientId: "client-ok", ticketsMoisPrecedent: 3, palier: null },
    ];
    const resultat = resetSavQuotasMensuel(snapshots);
    const logs = construireLogsResetSav(snapshots, resultat, reference);

    expect(logs).toHaveLength(1);
    expect(logs[0].clientId).toBe("client-ok");
    expect(logs[0].palier).toBeNull();
  });

  it("met palier à null quand absent du snapshot", () => {
    const snapshots: SnapshotQuotaSavClient[] = [
      { clientId: "client-a", ticketsMoisPrecedent: 1 },
    ];
    const resultat = resetSavQuotasMensuel(snapshots);
    const logs = construireLogsResetSav(snapshots, resultat, reference);

    expect(logs[0].palier).toBeNull();
    expect(logs[0].quotasAvant).toEqual({ ticketsMoisPrecedent: 1 });
    expect(logs[0].quotasApres).toEqual({ ticketsMoisPrecedent: 0 });
  });

  it("retourne un tableau vide quand aucun client traité", () => {
    const logs = construireLogsResetSav([], { reset: 0, clients: [], erreurs: [] }, reference);
    expect(logs).toEqual([]);
  });
});
