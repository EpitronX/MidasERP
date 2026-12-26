import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { contacts } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { contactSchema, validerCorps } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "contacts", "lecture");
  if (refus) return refus;

  const liste = await db.select().from(contacts);
  return NextResponse.json(liste);
}

export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "contacts", "ecriture");
  if (refus) return refus;

  const validation = validerCorps(contactSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const [cree] = await db
    .insert(contacts)
    .values({
      nom: validation.donnees.nom,
      email: validation.donnees.email || null,
      telephone: validation.donnees.telephone ?? null,
      accepteEmails: validation.donnees.accepteEmails ?? true,
    })
    .returning();

  return NextResponse.json(cree, { status: 201 });
}
