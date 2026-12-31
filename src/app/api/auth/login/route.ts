import { eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { utilisateurs } from "@/db/schema-metier";
import {
  creerJetonSession,
  hasherMotDePasse,
  verifierMotDePasse,
} from "@/lib/auth";
import { enregistrerEchec, estLimite, reinitialiser } from "@/lib/limiteur";
import { identifiantsSchema, validerCorps } from "@/lib/validation";

// Hash factice, calculé une fois, pour que la vérification d'un compte
// inexistant prenne le même temps qu'un mot de passe incorrect (évite de
// révéler par le temps de réponse qu'un email n'a pas de compte).
const HASH_FACTICE = hasherMotDePasse("mot-de-passe-factice-pour-le-timing");

// IP cliente pour la clé du limiteur (même logique que src/lib/audit.ts) :
// x-forwarded-for peut contenir une liste "client, proxy1, proxy2", on ne
// garde que la première valeur. Repli sur x-real-ip, puis sur une valeur
// neutre pour ne jamais bloquer la connexion faute d'IP identifiable.
function ipCliente(request: NextRequest): string {
  const xForwardedFor = request.headers.get("x-forwarded-for");
  if (xForwardedFor) {
    const premiere = xForwardedFor.split(",")[0]?.trim();
    if (premiere) return premiere;
  }
  return request.headers.get("x-real-ip")?.trim() || "inconnue";
}

export async function POST(request: NextRequest) {
  let corps: unknown;
  try {
    corps = await request.json();
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide" }, { status: 400 });
  }

  const validation = validerCorps(identifiantsSchema, corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const { email, motDePasse } = validation.donnees;
  const cle = `${ipCliente(request)}:${email}`;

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
