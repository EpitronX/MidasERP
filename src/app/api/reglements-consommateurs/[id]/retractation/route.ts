import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { reglementsConsommateurs } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { exerciceRetractationSchema, validerCorps } from "@/lib/validation";

// Exercice du droit de rétractation sous 14 jours (choix D3). Refuse si le
// délai est dépassé, si l'exécution immédiate a été acceptée (pas de droit
// à exercer), ou si déjà exercée.
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "reglementsConsommateurs", "ecriture");
  if (refus) return refus;

  const { id } = await params;

  const validation = validerCorps(exerciceRetractationSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const [reglement] = await db
    .select()
    .from(reglementsConsommateurs)
    .where(eq(reglementsConsommateurs.id, id))
    .limit(1);

  if (!reglement) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  if (reglement.statutRetractation !== "en_cours") {
    return NextResponse.json(
      { error: "Le droit de rétractation n'est plus ouvert pour ce règlement." },
      { status: 409 },
    );
  }

  const aujourdhui = new Date().toISOString().slice(0, 10);
  if (
    reglement.delaiRetractationExpireLe &&
    aujourdhui > reglement.delaiRetractationExpireLe
  ) {
    await db
      .update(reglementsConsommateurs)
      .set({ statutRetractation: "expiree" })
      .where(eq(reglementsConsommateurs.id, id));
    return NextResponse.json(
      { error: "Le délai de rétractation de 14 jours est dépassé." },
      { status: 409 },
    );
  }

  const [mis_a_jour] = await db
    .update(reglementsConsommateurs)
    .set({
      statutRetractation: "exercee",
      dateExerciceRetractation: aujourdhui,
      motifRetractation: validation.donnees.motifRetractation ?? null,
    })
    .where(eq(reglementsConsommateurs.id, id))
    .returning();

  return NextResponse.json(mis_a_jour);
}
