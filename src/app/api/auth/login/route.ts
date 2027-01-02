import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { utilisateurs } from "@/db/schema-metier";
import {
  creerJetonSession,
  hasherMotDePasse,
  verifierMotDePasse,
} from "@/lib/auth";
import { identifiantsSchema, validerCorps } from "@/lib/validation";
import { estLimite, enregistrerEchec, reinitialiser } from "@/lib/limiteur";

// Hash factice, calculé une fois, pour que la vérification d'un compte
// inexistant prenne le même temps qu'un mot de passe incorrect (évite de
// révéler par le temps de réponse qu'un email n'a pas de compte).
const HASH_FACTICE = hasherMotDePasse("mot-de-passe-factice-pour-le-timing");

export async function POST(request: NextRequest) {
  const validation = validerCorps(identifiantsSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const { email, motDePasse } = validation.donnees;
  const cle = `${request.headers.get("x-forwarded-for") ?? "local"}:${email}`;

  if (await estLimite(cle)) {
    return NextResponse.json(
      { error: "Trop de tentatives, réessayez plus tard." },
      { status: 429 },
    );
  }

  const [utilisateur] = await db
    .select()
    .from(utilisateurs)
    .where(eq(utilisateurs.email, email))
    .limit(1);

  const motDePasseValide = verifierMotDePasse(
    motDePasse,
    utilisateur?.motDePasseHash ?? HASH_FACTICE,
  );

  if (!utilisateur || !utilisateur.actif || !motDePasseValide) {
    await enregistrerEchec(cle);
    return NextResponse.json(
      { error: "Identifiants invalides" },
      { status: 401 },
    );
  }

  await reinitialiser(cle);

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
