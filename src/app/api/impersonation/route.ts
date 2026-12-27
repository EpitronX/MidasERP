import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { impersonations, utilisateurs } from "@/db/schema-metier";
import { obtenirSession, obtenirImpersonationActive } from "@/lib/autorisation";
import { creerJetonImpersonation } from "@/lib/auth";
import { consignerAudit } from "@/lib/audit";
import { validerCorps } from "@/lib/validation";

const demarrerSchema = z.object({
  utilisateurCibleId: z.string().uuid(),
});

// Usurpation temporaire de session (choix D5 du 27/12/2026) : seul un
// administrateur peut l'ouvrir, jamais vers un autre administrateur, et
// elle expire d'elle-même après 30 minutes (voir src/lib/auth.ts).
// Logique propre à cette route (pas un CRUD sur une table métier) :
// contrôle du rôle fait ici directement plutôt que via verifierDroit.
export async function POST(request: NextRequest) {
  if (obtenirImpersonationActive(request)) {
    return NextResponse.json(
      { error: "Une usurpation est déjà en cours ; terminez-la avant d'en ouvrir une autre." },
      { status: 409 },
    );
  }

  const session = obtenirSession(request);
  if (!session) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }
  if (session.role !== "administrateur") {
    return NextResponse.json({ error: "Non autorisé" }, { status: 403 });
  }

  const validation = validerCorps(demarrerSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const [cible] = await db
    .select()
    .from(utilisateurs)
    .where(eq(utilisateurs.id, validation.donnees.utilisateurCibleId))
    .limit(1);

  if (!cible) {
    return NextResponse.json({ error: "Utilisateur introuvable" }, { status: 404 });
  }
  if (cible.role === "administrateur") {
    return NextResponse.json(
      { error: "Impossible d'usurper un autre compte administrateur" },
      { status: 403 },
    );
  }

  const [impersonation] = await db
    .insert(impersonations)
    .values({
      administrateurId: session.userId,
      utilisateurCibleId: cible.id,
      expireLe: new Date(Date.now() + 30 * 60_000),
    })
    .returning();

  await consignerAudit(db, request, {
    action: "modification",
    table: "utilisateurs",
    entiteId: cible.id,
    avant: { impersonation: "inactive" },
    apres: {
      impersonation: "debut",
      impersonationId: impersonation.id,
      administrateurId: session.userId,
    },
  });

  const jeton = creerJetonImpersonation({
    impersonationId: impersonation.id,
    administrateurId: session.userId,
    utilisateurCibleId: cible.id,
    role: cible.role,
  });

  const response = NextResponse.json({ ok: true });
  response.cookies.set("impersonation", jeton, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 30 * 60,
  });
  return response;
}
