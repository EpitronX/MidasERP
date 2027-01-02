import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { contributeursCommunaute } from "@/db/schema";
import { hasherMotDePasse, verifierMotDePasse } from "@/lib/auth";
import {
  creerJetonSessionCommunaute,
  definirCookieSessionCommunaute,
} from "@/lib/communaute-auth";
import { identifiantsSchema, validerCorps } from "@/lib/validation";
import { estLimite, enregistrerEchec, reinitialiser } from "@/lib/limiteur";

// Même défense anti-bourrage que /api/auth/login (voir ce fichier).
const HASH_FACTICE = hasherMotDePasse("mot-de-passe-factice-pour-le-timing");

export async function POST(request: NextRequest) {
  const validation = validerCorps(identifiantsSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const { email, motDePasse } = validation.donnees;
  const cle = `communaute:${request.headers.get("x-forwarded-for") ?? "local"}:${email}`;

  if (await estLimite(cle)) {
    return NextResponse.json(
      { error: "Trop de tentatives, réessayez plus tard." },
      { status: 429 },
    );
  }

  const [contributeur] = await db
    .select()
    .from(contributeursCommunaute)
    .where(eq(contributeursCommunaute.email, email))
    .limit(1);

  const motDePasseValide = verifierMotDePasse(
    motDePasse,
    contributeur?.motDePasseHash ?? HASH_FACTICE,
  );

  if (!contributeur || !contributeur.actif || !motDePasseValide) {
    await enregistrerEchec(cle);
    return NextResponse.json(
      { error: "Identifiants invalides" },
      { status: 401 },
    );
  }

  await reinitialiser(cle);

  const jeton = creerJetonSessionCommunaute(contributeur.id, contributeur.role);
  const response = NextResponse.json({
    ok: true,
    role: contributeur.role,
    nomAffiche: contributeur.nomAffiche,
  });
  definirCookieSessionCommunaute(response, jeton);
  return response;
}
