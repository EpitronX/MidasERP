import { describe, expect, it } from "vitest";
import { reponseConflitVersion } from "./ecriture-auditee";

describe("reponseConflitVersion", () => {
  it("renvoie 409 avec un message d'explication et l'etat actuel", async () => {
    const reponse = reponseConflitVersion({ id: "a1", version: 3 });
    expect(reponse.status).toBe(409);
    const corps: unknown = await reponse.json();
    expect(corps).toEqual({
      error:
        "Cette fiche a été modifiée entre-temps par quelqu'un d'autre. Rechargez-la avant de réessayer.",
      actuel: { id: "a1", version: 3 },
    });
  });
});
