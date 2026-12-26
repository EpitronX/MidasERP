import { describe, it, expect, beforeAll } from "vitest";
import { NextRequest, NextResponse } from "next/server";
import {
  creerJetonSessionCommunaute,
  definirCookieSessionCommunaute,
  obtenirSessionCommunaute,
  verifierModerateur,
  verifierSessionCommunaute,
} from "./communaute-auth";

beforeAll(() => {
  process.env.SESSION_SECRET = "secret-de-test-pas-pour-la-production";
});

function requeteAvecSession(role: "contributeur" | "moderateur" | null) {
  const request = new NextRequest("https://exemple.test/api/communaute/x");
  if (role) {
    const jeton = creerJetonSessionCommunaute("contributeur-id-simule", role);
    const reponse = NextResponse.json({});
    definirCookieSessionCommunaute(reponse, jeton);
    const cookie = reponse.cookies.get("session_communaute")?.value;
    request.cookies.set("session_communaute", cookie!);
  }
  return request;
}

describe("session communauté", () => {
  it("lit la session d'un contributeur", () => {
    const session = obtenirSessionCommunaute(requeteAvecSession("contributeur"));
    expect(session).toEqual({
      contributeurId: "contributeur-id-simule",
      role: "contributeur",
    });
  });

  it("renvoie null sans cookie", () => {
    expect(obtenirSessionCommunaute(requeteAvecSession(null))).toBeNull();
  });
});

describe("verifierSessionCommunaute", () => {
  it("refuse sans session (401)", () => {
    const refus = verifierSessionCommunaute(requeteAvecSession(null));
    expect(refus?.status).toBe(401);
  });

  it("laisse passer un contributeur connecté", () => {
    expect(verifierSessionCommunaute(requeteAvecSession("contributeur"))).toBeNull();
  });
});

describe("verifierModerateur", () => {
  it("refuse un contributeur simple (403)", () => {
    const refus = verifierModerateur(requeteAvecSession("contributeur"));
    expect(refus?.status).toBe(403);
  });

  it("refuse sans session (401)", () => {
    const refus = verifierModerateur(requeteAvecSession(null));
    expect(refus?.status).toBe(401);
  });

  it("laisse passer un modérateur", () => {
    expect(verifierModerateur(requeteAvecSession("moderateur"))).toBeNull();
  });
});
