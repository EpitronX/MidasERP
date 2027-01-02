import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { soldesComptesBancaires } from "@/db/schema-metier";
import { verifierDroit, obtenirSession } from "@/lib/autorisation";
import { soldeCompteBancaireSchema, validerCorps } from "@/lib/validation";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "comptesBancaires", "lecture");
  if (refus) return refus;

  const { id } = await params;
  const liste = await db
    .select()
    .from(soldesComptesBancaires)
    .where(eq(soldesComptesBancaires.compteId, id))
    .orderBy(desc(soldesComptesBancaires.date));

  return NextResponse.json(liste);
}

// Choix D4 : saisie manuelle périodique, aucune connexion bancaire
// automatique. saisiParId trace qui a relevé le solde, comme saisiParId
// ailleurs dans l'application.
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "comptesBancaires", "ecriture");
  if (refus) return refus;

  const session = obtenirSession(request)!;
  const { id } = await params;

  const validation = validerCorps(soldeCompteBancaireSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const d = validation.donnees;
  const [cree] = await db
    .insert(soldesComptesBancaires)
    .values({
      compteId: id,
      date: d.date,
      solde: d.solde.toString(),
      saisiParId: session.userId,
    })
    .returning();

  return NextResponse.json(cree, { status: 201 });
}
