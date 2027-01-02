import { NextRequest, NextResponse } from "next/server";
import { creerJetonSession, verifierJetonSession } from "@/lib/auth";

// Session dédiée à l'espace communautaire, séparée du cookie "session" des
// conteneurs clients : un compte contributeur n'est pas un utilisateur
// d'un client (table `utilisateurs` de schema-metier.ts), il vit au niveau
// du registre central (voir schema.ts, contributeursCommunaute).
const COOKIE_SESSION_COMMUNAUTE = "session_communaute";

export const ROLES_COMMUNAUTE = ["contributeur", "moderateur"] as const;

export type RoleCommunaute = (typeof ROLES_COMMUNAUTE)[number];

const ROLES_COMMUNAUTE_SET: ReadonlySet<string> = new Set<string>(
  ROLES_COMMUNAUTE,
);

function estRoleCommunaute(role: string): role is RoleCommunaute {
  return ROLES_COMMUNAUTE_SET.has(role);
}

export type SessionCommunaute = {
  contributeurId: string;
  role: RoleCommunaute;
};

export function creerJetonSessionCommunaute(
  contributeurId: string,
  role: RoleCommunaute,
): string {
  // Garde runtime (fail-closed) : TypeScript est effacé à l'exécution.
  if (!estRoleCommunaute(role)) {
    throw new Error("Rôle communauté invalide");
  }
  return creerJetonSession(contributeurId, role);
}

/**
 * Vérifie un jeton de session communauté : signature HMAC-SHA256, durée 12 h
 * et payload fail-closed (délégués à `verifierJetonSession`), puis contrôle
 * que le rôle appartient bien à l'espace communauté (contributeur/moderateur).
 */
export function verifierJetonSessionCommunaute(
  jeton: string,
): SessionCommunaute | null {
  const session = verifierJetonSession(jeton);
  if (!session) return null;
  if (!estRoleCommunaute(session.role)) return null;
  return { contributeurId: session.userId, role: session.role };
}

export function obtenirSessionCommunaute(
  request: NextRequest,
): SessionCommunaute | null {
  const jeton = request.cookies.get(COOKIE_SESSION_COMMUNAUTE)?.value;
  if (!jeton) return null;
  return verifierJetonSessionCommunaute(jeton);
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
