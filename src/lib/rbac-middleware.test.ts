import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { verifierRbacCentralise } from "./rbac-middleware";

function requete(methode: string, chemin: string): NextRequest {
  return new NextRequest(`http://localhost${chemin}`, { method: methode });
}

describe("RBAC centralise (filet du middleware)", () => {
  it("laisse passer un role autorise en lecture", () => {
    expect(verifierRbacCentralise(requete("GET", "/api/evenements"), "mc")).toBeNull();
  });

  it("refuse en 403 un role non autorise pour la methode demandee", async () => {
    const refus = verifierRbacCentralise(requete("POST", "/api/evenements"), "mc");
    expect(refus?.status).toBe(403);
    const corps: unknown = await refus?.json();
    expect(corps).toEqual({ error: "Non autorisé" });
  });

  it("applique la regle sur les sous-chemins et la methode DELETE", () => {
    expect(
      verifierRbacCentralise(requete("DELETE", "/api/evenements/123"), "gestionnaire")?.status,
    ).toBe(403);
    expect(
      verifierRbacCentralise(requete("DELETE", "/api/evenements/123"), "administrateur"),
    ).toBeNull();
  });

  it("reserve les abonnements webhooks a l'administrateur", () => {
    expect(
      verifierRbacCentralise(requete("GET", "/api/webhooks/abonnements"), "gestionnaire")?.status,
    ).toBe(403);
    expect(
      verifierRbacCentralise(requete("GET", "/api/webhooks/abonnements"), "administrateur"),
    ).toBeNull();
  });

  it("applique le RBAC sur /api/diffusion (table diffusion, miroir evenements)", () => {
    // GET -> lecture : autorisé pour administrateur, gestionnaire, mc, pilotage
    expect(verifierRbacCentralise(requete("GET", "/api/diffusion"), "administrateur")).toBeNull();
    expect(verifierRbacCentralise(requete("GET", "/api/diffusion"), "gestionnaire")).toBeNull();
    expect(verifierRbacCentralise(requete("GET", "/api/diffusion"), "mc")).toBeNull();
    expect(verifierRbacCentralise(requete("GET", "/api/diffusion"), "pilotage")).toBeNull();
    // Refusé pour artiste, editeur
    expect(verifierRbacCentralise(requete("GET", "/api/diffusion"), "artiste")?.status).toBe(403);
    expect(verifierRbacCentralise(requete("GET", "/api/diffusion"), "editeur")?.status).toBe(403);

    // PATCH -> écriture : autorisé pour administrateur, gestionnaire
    expect(verifierRbacCentralise(requete("PATCH", "/api/diffusion/123"), "administrateur")).toBeNull();
    expect(verifierRbacCentralise(requete("PATCH", "/api/diffusion/123"), "gestionnaire")).toBeNull();
    // Refusé pour mc, pilotage, artiste, editeur
    expect(verifierRbacCentralise(requete("PATCH", "/api/diffusion/123"), "mc")?.status).toBe(403);
    expect(verifierRbacCentralise(requete("PATCH", "/api/diffusion/123"), "pilotage")?.status).toBe(403);
    expect(verifierRbacCentralise(requete("PATCH", "/api/diffusion/123"), "artiste")?.status).toBe(403);
    expect(verifierRbacCentralise(requete("PATCH", "/api/diffusion/123"), "editeur")?.status).toBe(403);

    // DELETE -> suppression : autorisé seulement pour administrateur
    expect(verifierRbacCentralise(requete("DELETE", "/api/diffusion/123"), "administrateur")).toBeNull();
    expect(verifierRbacCentralise(requete("DELETE", "/api/diffusion/123"), "gestionnaire")?.status).toBe(403);
    expect(verifierRbacCentralise(requete("DELETE", "/api/diffusion/123"), "mc")?.status).toBe(403);
  });

  it("exclut les routes a acces scope (mentions, fichier de document)", () => {
    expect(
      verifierRbacCentralise(requete("GET", "/api/utilisateurs/mentionnables"), "mc"),
    ).toBeNull();
    expect(
      verifierRbacCentralise(requete("GET", "/api/documents/abc/fichier"), "artiste"),
    ).toBeNull();
  });

  it("ignore les chemins hors matrice et les methodes non couvertes", () => {
    expect(verifierRbacCentralise(requete("GET", "/api/moi/evenements"), "artiste")).toBeNull();
    expect(verifierRbacCentralise(requete("OPTIONS", "/api/evenements"), "mc")).toBeNull();
    expect(verifierRbacCentralise(requete("GET", "/api/public/evenements"), "artiste")).toBeNull();
  });

  it("refuse un role inconnu sur un chemin couvert", () => {
    expect(verifierRbacCentralise(requete("GET", "/api/evenements"), "inconnu")?.status).toBe(403);
  });
});