import { type NextRequest, NextResponse } from "next/server";
import { revoquerSession } from "@/lib/auth";

export async function POST(request: NextRequest) {
  // T-007bis : révoquer le jeton AVANT de vider le cookie, pour qu'un vol de
  // cookie (rejeu du jeton) soit refusé par `verifierJetonSession` sur ce
  // processus, même si le cookie lui-même réapparaît côté client.
  const jeton = request.cookies.get("session")?.value;
  try {
    if (jeton) revoquerSession(jeton);
  } catch {
    // SESSION_SECRET absent : la révocation est impossible, mais la
    // déconnexion doit rester fonctionnelle (le cookie est supprimé quand
    // même) — dégradation silencieuse, réponse inchangée.
  }
  const response = NextResponse.json({ ok: true });
  response.cookies.delete("session");
  return response;
}
