import { describe, expect, it } from "vitest";
import {
  evaluerLock,
  evaluerTache,
  extraireIdTache,
  lireStatutsTaches,
  normaliser,
  tableTachesAbsente,
  type DonneesHeartbeat,
  type DonneesLock,
} from "./locks-exemption";

/** Horodatage fixe pour des décisions déterministes. */
const MAINTENANT = Date.parse("2026-12-30T12:00:00Z");
const UNE_HEURE = 60 * 60 * 1000;
const OWNER = "coord-20261230-144137-efje";

describe("extraireIdTache", () => {
  it("extrait l'ID d'un lock nommé `lock-t049-…`", () => {
    expect(extraireIdTache("lock-t049-commandes-payee.md")).toBe("T-049");
  });

  it("gère la variante lettre (`lock-t048b-…` → `T-048B`)", () => {
    expect(extraireIdTache("lock-t048b-brevo-quota-cle-interne.md")).toBe(
      "T-048B",
    );
  });

  it("gère le lock sans suffixe (`lock-t041.md`)", () => {
    expect(extraireIdTache("lock-t041.md")).toBe("T-041");
  });

  it("est insensible à la casse", () => {
    expect(extraireIdTache("LOCK-T042-DIFFUSION.md")).toBe("T-042");
    expect(extraireIdTache("Lock-T030.md")).toBe("T-030");
  });

  it("fail-closed sur un lock sans ID de tâche (T-T049)", () => {
    expect(extraireIdTache("lock-audit-hdz4-webhooks-lib.md")).toBeUndefined();
    expect(extraireIdTache("lock-coord-git.md")).toBeUndefined();
  });

  it("fail-closed sur un suffixe non standard (`lock-t007bis-…`)", () => {
    expect(extraireIdTache("lock-t007bis-notes.md")).toBeUndefined();
  });
});

describe("lireStatutsTaches", () => {
  it("regroupe TOUS les statuts observés pour un même ID (union fail-closed)", () => {
    const table = lireStatutsTaches(
      [
        "| ID | Priorité | Statut | Owner | Note |",
        "| --- | --- | --- | --- | --- |",
        "| T-049 | P1 | EN_COURS | coord-a | en cours |",
        "| T-049 | P1 | FAIT | coord-b | clôturé |",
      ].join("\n"),
    );
    expect(table.present).toBe(true);
    expect(table.statuts.get("T-049")).toEqual(new Set(["en_cours", "fait"]));
  });

  it("lit un statut `BLOQUE` malgré un complément entre parenthèses", () => {
    const table = lireStatutsTaches("| T-050 | P1 | BLOQUE (fix absent) | x |");
    expect(table.statuts.get("T-050")).toEqual(new Set(["bloque"]));
  });

  it("normalise `ANNULE (claim caduc)` → `annule`", () => {
    const table = lireStatutsTaches("| T-051 | P2 | ANNULE (claim caduc) | x |");
    expect([...(table.statuts.get("T-051") ?? [])]).toEqual(["annule"]);
  });

  it("parse une ligne à 5 colonnes avec ID et statut décorés", () => {
    const table = lireStatutsTaches("| `t-048b` | P1 | `FAIT` | coord | note |");
    expect(table.statuts.get("T-048B")).toEqual(new Set(["fait"]));
  });

  it("retourne une table vide mais lisible sur un contenu vide", () => {
    const table = lireStatutsTaches("");
    expect(table.present).toBe(true);
    expect(table.statuts.size).toBe(0);
  });

  it("tableTachesAbsente signale un fichier absent/illisible (fail-closed)", () => {
    const table = tableTachesAbsente();
    expect(table.present).toBe(false);
    expect(table.statuts.size).toBe(0);
  });
});

describe("evaluerTache", () => {
  const tableEnCours = lireStatutsTaches(
    "| T-049 | P1 | EN_COURS | coord-a | en cours |",
  );

  it("exempte une tâche `EN_COURS` (jamais purgé)", () => {
    const verdict = evaluerTache(
      { fichier: "lock-t049-commandes-payee.md", mtimeMs: 0 },
      tableEnCours,
    );
    expect(verdict.purger).toBe(false);
    expect(verdict.raison).toContain("exempté");
  });

  it("exempte une tâche `BLOQUE` (jamais purgé)", () => {
    const table = lireStatutsTaches("| T-049 | P1 | BLOQUE (dépendance) | x |");
    const verdict = evaluerTache(
      { fichier: "lock-t049-commandes-payee.md", mtimeMs: 0 },
      table,
    );
    expect(verdict.purger).toBe(false);
    expect(verdict.raison).toContain("exempté");
  });

  it("autorise la purge si la tâche est `FAIT` seule", () => {
    const table = lireStatutsTaches("| T-049 | P1 | FAIT | coord-b | ok |");
    const verdict = evaluerTache(
      { fichier: "lock-t049-commandes-payee.md", mtimeMs: 0 },
      table,
    );
    expect(verdict.purger).toBe(true);
    expect(verdict.raison).toContain("T-049");
  });

  it("diffère la purge si un statut parmi plusieurs est inconnu (fail-closed)", () => {
    const table = lireStatutsTaches(
      [
        "| T-049 | P1 | FAIT | coord-b | ok |",
        "| T-049 | P1 | EN ATTENTE | coord-c | arbitrage |",
      ].join("\n"),
    );
    const verdict = evaluerTache(
      { fichier: "lock-t049-commandes-payee.md", mtimeMs: 0 },
      table,
    );
    expect(verdict.purger).toBe(false);
    expect(verdict.raison).toContain("fail-closed");
  });

  it("diffère la purge si coord-tasks.md est absent/illisible", () => {
    const verdict = evaluerTache(
      { fichier: "lock-t049-commandes-payee.md", mtimeMs: 0 },
      tableTachesAbsente(),
    );
    expect(verdict.purger).toBe(false);
    expect(verdict.raison).toContain("coord-tasks.md");
  });

  it("diffère la purge si la tâche est absente du fichier", () => {
    const table = lireStatutsTaches("| T-050 | P1 | FAIT | coord-b | ok |");
    const verdict = evaluerTache(
      { fichier: "lock-t049-commandes-payee.md", mtimeMs: 0 },
      table,
    );
    expect(verdict.purger).toBe(false);
    expect(verdict.raison).toContain("absente de coord-tasks.md");
  });

  it("diffère la purge si l'ID de tâche n'est pas déterminable (T-T049)", () => {
    const verdict = evaluerTache(
      { fichier: "lock-coord-git.md", mtimeMs: 0 },
      tableEnCours,
    );
    expect(verdict.purger).toBe(false);
    expect(verdict.raison).toContain("T-T049");
  });
});

describe("evaluerLock", () => {
  const tableEnCours = lireStatutsTaches(
    "| T-049 | P1 | EN_COURS | coord-a | en cours |",
  );
  const lockEnCours: DonneesLock = {
    fichier: "lock-t049-commandes-payee.md",
    owner: OWNER,
    statut: normaliser("locké"),
    mtimeMs: MAINTENANT - UNE_HEURE,
  };

  it("ne libère JAMAIS le lock d'une tâche EN_COURS (règle COORD1)", () => {
    const verdict = evaluerLock(lockEnCours, tableEnCours, [], MAINTENANT);
    expect(verdict.liberer).toBe(false);
    expect(verdict.raison).toContain("exempté");
  });

  it("reste exempté malgré un heartbeat stale et un lock ancien", () => {
    const heartbeatStale: DonneesHeartbeat = {
      id: OWNER,
      statut: "actif",
      derniereMaj: new Date(MAINTENANT - 20 * 60 * 1000), // > 15 min
    };
    const verdict = evaluerLock(
      lockEnCours,
      tableEnCours,
      [heartbeatStale],
      MAINTENANT,
    );
    expect(verdict.liberer).toBe(false);
    expect(verdict.raison).toContain("exempté");
  });

  it("libère un lock FAIT orphelin (tâche clos, sans heartbeat, mtime ancien)", () => {
    const tableFait = lireStatutsTaches("| T-049 | P1 | FAIT | coord-b | ok |");
    const verdict = evaluerLock(lockEnCours, tableFait, [], MAINTENANT);
    expect(verdict.liberer).toBe(true);
    expect(verdict.raison).toContain("sans heartbeat actif");
  });

  it("qualifie de suspect un lock sans ligne de statut lisible", () => {
    const verdict = evaluerLock(
      { fichier: "lock-t049-commandes-payee.md", mtimeMs: MAINTENANT },
      tableEnCours,
      [],
      MAINTENANT,
    );
    expect(verdict.liberer).toBe(false);
    expect(verdict.suspect).toBe(true);
  });
});
