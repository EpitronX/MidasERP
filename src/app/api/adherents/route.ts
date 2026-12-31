import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { adherents } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { creerAvecAudit } from "@/lib/ecriture-auditee";
import { adherentSchema, lireCorps, validerCorps } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "adherents", "lecture");
  if (refus) return refus;

  const liste = await db.select().from(adherents);
  return NextResponse.json(liste);
}

export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "adherents", "ecriture");
  if (refus) return refus;

  const lecture = await lireCorps(request);
  if (!lecture.ok) {
    return NextResponse.json({ error: lecture.erreur }, { status: lecture.statut });
  }

  const validation = validerCorps(adherentSchema, lecture.corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const d = validation.donnees;
  const cree = await creerAvecAudit(request, adherents, "adherents", {
    contactId: d.contactId ?? null,
    dateAdhesion: d.dateAdhesion,
    alerte: d.alerte ?? false,
  });

  return NextResponse.json(cree, { status: 201 });
}
