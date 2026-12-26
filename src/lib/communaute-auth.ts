import { NextRequest, NextResponse } from "next/server";
import { creerJetonSession, verifierJetonSession } from "@/lib/auth";

// Session dédiée à l'espace communautaire, séparée du cookie "session" des
// conteneurs clients : un compte contributeur n'est pas un utilisateur
// d'un client (table `utilisateurs` de schema-metier.ts), il vit au niveau
// du registre central (voir schema.ts, contributeursCommunaute).
const COOKIE_SESSION_COMMUNAUTE = "session_communaute";

export type RoleCommunaute = "contributeur" | "moderateur";

export function creerJetonSessionCommunaute(
  contributeurId: string,
  role: RoleCommunaute,
): string {
  return creerJetonSession(contributeurId, role);
}

export function obtenirSessionCommunaute(request: NextRequest) {
  const jeton = request.cookies.get(COOKIE_SESSION_COMMUNAUTE)?.value;
  const session = jeton ? verifierJetonSession(jeton) : null;
  if (!session) return null;
  return { contributeurId: session.userId, role: session.role as RoleCommunaute };
}

export function definirCookieSessionCommunaute(
  response: NextResponse,
  jeton: string,
): void {
  response.cookies.set(COOKIE_SESSION_COMMUNAUTE, jeton, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
}

export function supprimerCookieSessionCommunaute(response: NextResponse): void {
  response.cookies.delete(COOKIE_SESSION_COMMUNAUTE);
}

export function verifierSessionCommunaute(
  request: NextRequest,
): NextResponse | null {
  const session = obtenirSessionCommunaute(request);
  if (!session) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }
  return null;
}

export function verifierModerateur(request: NextRequest): NextResponse | null {
  const session = obtenirSessionCommunaute(request);
  if (!session) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }
  if (session.role !== "moderateur") {
    return NextResponse.json({ error: "Non autorisé" }, { status: 403 });
  }
  return null;
}
