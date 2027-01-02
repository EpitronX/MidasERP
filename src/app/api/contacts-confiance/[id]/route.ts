import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { contactsConfiance } from "@/db/schema-metier";
import { verifierDroit, obtenirSession } from "@/lib/autorisation";
import { contactConfianceSchema, validerCorps } from "@/lib/validation";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "contactsConfiance", "ecriture");
  if (refus) return refus;

  const session = obtenirSession(request)!;
  const { id } = await params;

  const validation = validerCorps(contactConfianceSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const d = validation.donnees;
  const [mis_a_jour] = await db
    .update(contactsConfiance)
    .set({
      contactUtilisateurId: d.contactUtilisateurId,
      delaiCarenceHeures: d.delaiCarenceHeures ?? 72,
      actif: d.actif ?? true,
    })
    .where(
      and(eq(contactsConfiance.id, id), eq(contactsConfiance.titulaireId, session.userId)),
    )
    .returning();

  if (!mis_a_jour) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(mis_a_jour);
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "contactsConfiance", "suppression");
  if (refus) return refus;

  const session = obtenirSession(request)!;
  const { id } = await params;

  const [supprime] = await db
    .delete(contactsConfiance)
    .where(
      and(eq(contactsConfiance.id, id), eq(contactsConfiance.titulaireId, session.userId)),
    )
    .returning();

  if (!supprime) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return new NextResponse(null, { status: 204 });
}
