import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { contacts } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { contactSchema, validerCorps } from "@/lib/validation";
import { supprimerParId } from "@/lib/api";
import { enregistrerConsentementEmail } from "@/lib/consentement-email";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "contacts", "ecriture");
  if (refus) return refus;

  const { id } = await params;

  const validation = validerCorps(contactSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const [mis_a_jour] = await db
    .update(contacts)
    .set({
      nom: validation.donnees.nom,
      email: validation.donnees.email || null,
      telephone: validation.donnees.telephone ?? null,
      siret: validation.donnees.siret || null,
      adresse: validation.donnees.adresse ?? null,
      tvaIntracommunautaire: validation.donnees.tvaIntracommunautaire || null,
      accepteEmails: validation.donnees.accepteEmails,
    })
    .where(eq(contacts.id, id))
    .returning();

  if (!mis_a_jour) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  await enregistrerConsentementEmail(mis_a_jour.id, mis_a_jour.accepteEmails);

  return NextResponse.json(mis_a_jour);
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return supprimerParId(request, "contacts", contacts, id);
}
