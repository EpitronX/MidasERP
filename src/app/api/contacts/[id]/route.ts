import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { contacts } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "contacts", "ecriture");
  if (refus) return refus;

  const { id } = await params;
  const body = await request.json();

  const [mis_a_jour] = await db
    .update(contacts)
    .set({
      nom: body.nom,
      email: body.email ?? null,
      telephone: body.telephone ?? null,
      accepteEmails: body.accepteEmails,
    })
    .where(eq(contacts.id, id))
    .returning();

  if (!mis_a_jour) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(mis_a_jour);
}
