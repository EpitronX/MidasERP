import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { abonnements } from "@/db/schema";

export async function GET(request: NextRequest) {
  const clientId = request.nextUrl.searchParams.get("clientId");

  if (!clientId) {
    return NextResponse.json(
      { error: "clientId manquant" },
      { status: 400 },
    );
  }

  const [abonnement] = await db
    .select()
    .from(abonnements)
    .where(eq(abonnements.clientId, clientId))
    .limit(1);

  if (!abonnement) {
    return NextResponse.json({ statut: "introuvable" }, { status: 404 });
  }

  return NextResponse.json({
    statut: abonnement.statut,
    palier: abonnement.palier,
    dateFin: abonnement.dateFin,
  });
}
