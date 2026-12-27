import { NextRequest, NextResponse } from "next/server";
import { isNull } from "drizzle-orm";
import { db } from "@/db";
import { adherents } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { adherentSchema, validerCorps } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "adherents", "lecture");
  if (refus) return refus;

  const liste = await db.select().from(adherents).where(isNull(adherents.supprimeLe));
  return NextResponse.json(liste);
}

export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "adherents", "ecriture");
  if (refus) return refus;

  const validation = validerCorps(adherentSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const d = validation.donnees;
  const [cree] = await db
    .insert(adherents)
    .values({
      contactId: d.contactId ?? null,
      dateAdhesion: d.dateAdhesion,
      alerte: d.alerte ?? false,
    })
    .returning();

  return NextResponse.json(cree, { status: 201 });
}
