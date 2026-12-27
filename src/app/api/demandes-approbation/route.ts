import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { demandesApprobation } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "demandesApprobation", "lecture");
  if (refus) return refus;

  const statut = request.nextUrl.searchParams.get("statut");
  const liste = await db
    .select()
    .from(demandesApprobation)
    .where(
      statut
        ? eq(
            demandesApprobation.statut,
            statut as "en_attente" | "approuvee" | "rejetee",
          )
        : undefined,
    )
    .orderBy(desc(demandesApprobation.createdAt));

  return NextResponse.json(liste);
}
