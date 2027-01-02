import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { utilisateurs } from "@/db/schema-metier";
import { obtenirSession, verifierDroit } from "@/lib/autorisation";
import { envoyerMonMessage } from "@/lib/sav-registre";
import { idSchema, lireCorps, messageTicketSchema, validerCorps } from "@/lib/validation";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "tickets", "ecriture");
  if (refus) return refus;

  const { id } = await params;
  const idValide = idSchema.safeParse(id);
  if (!idValide.success) {
    return NextResponse.json({ error: "Identifiant invalide" }, { status: 400 });
  }

  const lecture = await lireCorps(request);
  if (!lecture.ok) {
    return NextResponse.json({ error: lecture.erreur }, { status: lecture.statut });
  }

  const validation = validerCorps(
    messageTicketSchema.pick({ contenu: true }),
    lecture.corps,
  );
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const session = obtenirSession(request)!;
  const [utilisateur] = await db
    .select({ nom: utilisateurs.nom })
    .from(utilisateurs)
    .where(eq(utilisateurs.id, session.userId))
    .limit(1);

  const cree = await envoyerMonMessage(idValide.data, {
    contenu: validation.donnees.contenu,
    auteurNom: utilisateur?.nom,
  });

  if (cree === undefined) {
    return NextResponse.json(
      { error: "Registre central injoignable ou non configuré." },
      { status: 503 },
    );
  }

  return NextResponse.json(cree, { status: 201 });
}
