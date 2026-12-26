import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { utilisateurs } from "@/db/schema-metier";
import { creerJetonSession, verifierMotDePasse } from "@/lib/auth";

export async function POST(request: NextRequest) {
  const { email, motDePasse } = await request.json();

  if (!email || !motDePasse) {
    return NextResponse.json(
      { error: "Email et mot de passe requis" },
      { status: 400 },
    );
  }

  const [utilisateur] = await db
    .select()
    .from(utilisateurs)
    .where(eq(utilisateurs.email, email))
    .limit(1);

  if (
    !utilisateur ||
    !utilisateur.actif ||
    !verifierMotDePasse(motDePasse, utilisateur.motDePasseHash)
  ) {
    return NextResponse.json(
      { error: "Identifiants invalides" },
      { status: 401 },
    );
  }

  const jeton = creerJetonSession(utilisateur.id, utilisateur.role);

  const response = NextResponse.json({ ok: true, role: utilisateur.role });
  response.cookies.set("session", jeton, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
  return response;
}
