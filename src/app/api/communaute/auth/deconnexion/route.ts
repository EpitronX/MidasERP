import { type NextRequest, NextResponse } from "next/server";
import { revoquerSession } from "@/lib/auth";
import { supprimerCookieSessionCommunaute } from "@/lib/communaute-auth";

// Nom du cookie identique à `COOKIE_SESSION_COMMUNAUTE` (non exporté de
// src/lib/communaute-auth.ts) : la révocation a besoin du jeton brut, que
// `obtenirSessionCommunaute` ne restitue pas.
const COOKIE_SESSION_COMMUNAUTE = "session_communaute";

export async function POST(request: NextRequest) {
  // T-007bis : révoquer le jeton AVANT de vider le cookie (même logique que
  // /api/auth/logout) — un jeton volé est ensuite refusé à la lecture.
  const jeton = request.cookies.get(COOKIE_SESSION_COMMUNAUTE)?.value;
  try {
    if (jeton) revoquerSession(jeton);
  } catch {
    // SESSION_SECRET absent : révocation impossible, la déconnexion reste
    // fonctionnelle (le cookie est supprimé quand même).
  }
  const response = NextResponse.json({ ok: true });
  supprimerCookieSessionCommunaute(response);
  return response;
}
