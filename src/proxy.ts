import { NextRequest, NextResponse } from "next/server";
import { verifierJetonSession } from "@/lib/auth";

const CHEMINS_PUBLICS = ["/login", "/api/auth/login", "/api/licence/verifier"];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (CHEMINS_PUBLICS.some((chemin) => pathname.startsWith(chemin))) {
    return NextResponse.next();
  }

  const jeton = request.cookies.get("session")?.value;
  const session = jeton ? verifierJetonSession(jeton) : null;

  if (!session) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
    }
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
