import { describe, expect, it } from "vitest";
import {
  analyserRequeteListe,
  decoderCurseur,
  encoderCurseur,
  enveloppeListe,
  filtrerChamps,
  LIMITE_PAR_DEFAUT,
  reponseProbleme,
} from "./api-publique-v1";

const OPTIONS = {
  trisAutorises: ["date", "nom"],
  triParDefaut: "-date",
  champsAutorises: ["id", "nom", "date"],
};

describe("API publique v1", () => {
  it("applique les valeurs par defaut sans parametre", () => {
    const resultat = analyserRequeteListe(new URLSearchParams(), OPTIONS);
    expect(resultat).toEqual({
      ok: true,
      limite: LIMITE_PAR_DEFAUT,
      curseur: null,
      tri: { champ: "date", sens: "desc" },
      champs: null,
    });
  });

  it("accepte limite, tri croissant, curseur et champs", () => {
    const curseur = encoderCurseur({ valeur: "2026-12-27", id: "abc" });
    const resultat = analyserRequeteListe(
      new URLSearchParams({ limite: "10", tri: "nom", curseur, champs: "nom" }),
      OPTIONS,
    );
    expect(resultat).toEqual({
      ok: true,
      limite: 10,
      curseur: { valeur: "2026-12-27", id: "abc" },
      tri: { champ: "nom", sens: "asc" },
      champs: ["nom", "id"],
    });
  });

  it("refuse une limite hors bornes ou non numerique", () => {
    for (const limite of ["0", "101", "beaucoup", "-2"]) {
      const resultat = analyserRequeteListe(new URLSearchParams({ limite }), OPTIONS);
      expect(resultat.ok).toBe(false);
      if (!resultat.ok) expect(resultat.statut).toBe(400);
    }
  });

  it("refuse un tri ou des champs hors liste fermee", () => {
    const tri = analyserRequeteListe(new URLSearchParams({ tri: "motDePasse" }), OPTIONS);
    expect(tri.ok).toBe(false);

    const champs = analyserRequeteListe(new URLSearchParams({ champs: "nom,secret" }), OPTIONS);
    expect(champs.ok).toBe(false);
  });

  it("refuse un curseur altere", () => {
    expect(decoderCurseur("pas-du-base64url")).toBeNull();
    expect(decoderCurseur(Buffer.from("{}").toString("base64url"))).toBeNull();
    const resultat = analyserRequeteListe(new URLSearchParams({ curseur: "xxx" }), OPTIONS);
    expect(resultat.ok).toBe(false);
  });

  it("encode puis decode un curseur a l'identique", () => {
    const curseur = { valeur: "Soiree", id: "8c4a" };
    expect(decoderCurseur(encoderCurseur(curseur))).toEqual(curseur);
  });

  it("filtre les champs demandes et conserve id", () => {
    const ligne = { id: "1", nom: "Fete", date: "2026-12-27", interne: "cache" };
    expect(filtrerChamps(ligne, ["nom", "id"])).toEqual({ nom: "Fete", id: "1" });
    expect(filtrerChamps(ligne, null)).toBe(ligne);
  });

  it("emballe la liste et son curseur", () => {
    expect(enveloppeListe([{ id: "1" }], "c2")).toEqual({
      donnees: [{ id: "1" }],
      curseurSuivant: "c2",
    });
  });

  it("produit une erreur RFC 7807 en application/problem+json", async () => {
    const reponse = reponseProbleme(403, "Scope insuffisant", "scope requis: contacts:lecture");
    expect(reponse.status).toBe(403);
    expect(reponse.headers.get("content-type")).toContain("application/problem+json");
    expect(await reponse.json()).toEqual({
      type: "about:blank",
      title: "Scope insuffisant",
      status: 403,
      detail: "scope requis: contacts:lecture",
    });
  });
});
