import { NextRequest, NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { consentements } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { consentementSchema, validerCorps } from "@/lib/validation";
import { creerAvecAudit } from "@/lib/ecriture-auditee";

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "consentements", "lecture");
  if (refus) return refus;

  const liste = await db
    .select()
    .from(consentements)
    .orderBy(desc(consentements.date));
  return NextResponse.json(liste);
}

export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "consentements", "ecriture");
  if (refus) return refus;

  const validation = validerCorps(consentementSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const cree = await creerAvecAudit(
    request,
    consentements,
    "consentements",
    validation.donnees,
  );

  return NextResponse.json(cree, { status: 201 });
}
