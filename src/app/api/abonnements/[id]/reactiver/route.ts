import { eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { abonnements } from "@/db/schema";
import { verifierDroit } from "@/lib/autorisation";
import { idSchema, lireCorps, validerCorps } from "@/lib/validation";
import { z } from "zod";

const reactiverSchema = z.object({
  cycleFacturation: z.enum(["mensuel", "annuel"]).optional(),
});

function calculerDateFin(dateDebut: Date, cycleFacturation: "mensuel" | "annuel"): Date {
  const fin = new Date(dateDebut);
  if (cycleFacturation === "annuel") {
    fin.setFullYear(fin.getFullYear() + 1);
  } else {
    fin.setMonth(fin.getMonth() + 1);
  }
  return fin;
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "abonnements", "ecriture");
  if (refus) return refus;

  const { id } = await params;
  if (!idSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  const lecture = await lireCorps(request);
  if (!lecture.ok) {
    return NextResponse.json({ error: lecture.erreur }, { status: lecture.statut });
  }

  const validation = validerCorps(reactiverSchema, lecture.corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const [abonnement] = await db
    .select()
    .from(abonnements)
    .where(eq(abonnements.id, id))
    .limit(1);

  if (!abonnement) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  if (abonnement.statut !== "expire" && abonnement.statut !== "annule") {
    return NextResponse.json(
      { error: "Seuls les abonnements expirés ou annulés peuvent être réactivés" },
      { status: 400 },
    );
  }

  const cycle = validation.donnees.cycleFacturation ?? abonnement.cycleFacturation ?? "mensuel";
  const nouvelleDateFin = calculerDateFin(new Date(), cycle);

  const [reactive] = await db
    .update(abonnements)
    .set({
      statut: "actif",
      cycleFacturation: cycle,
      dateDebut: new Date(),
      dateFin: nouvelleDateFin,
    })
    .where(eq(abonnements.id, id))
    .returning();

  return NextResponse.json(reactive);
}