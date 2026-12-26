import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { contacts } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "contacts", "lecture");
  if (refus) return refus;

  const liste = await db.select().from(contacts);
  return NextResponse.json(liste);
}

export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "contacts", "ecriture");
  if (refus) return refus;

  const body = await request.json();

  if (!body.nom) {
    return NextResponse.json({ error: "Nom requis" }, { status: 400 });
  }

  const [cree] = await db
    .insert(contacts)
    .values({
      nom: body.nom,
      email: body.email ?? null,
      telephone: body.telephone ?? null,
      accepteEmails: body.accepteEmails ?? true,
    })
    .returning();

  return NextResponse.json(cree, { status: 201 });
}
