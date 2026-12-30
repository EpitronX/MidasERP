import { eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { commandesModules } from "@/db/schema";
import { obtenirSession, verifierDroit } from "@/lib/autorisation";

// Remboursement d'une commande de modules (store.midaserp).
// POST passe le statut de "payee" à "remboursee".

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "commandes", "ecriture");
  if (refus) {
    return refus;
  }

  const { id } = await params;

  const session = obtenirSession(request);
  if (!session) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }

  const [commande] = await db
    .select({
      id: commandesModules.id,
      clientId: commandesModules.clientId,
      statut: commandesModules.statut,
      montantTotalCentimes: commandesModules.montantTotalCentimes,
    })
    .from(commandesModules)
    .where(eq(commandesModules.id, id))
    .limit(1);

  if (!commande) {
    return NextResponse.json(
      { error: "Commande introuvable" },
      { status: 404 },
    );
  }

  if (commande.clientId !== session.userId) {
    return NextResponse.json(
      { error: "Cette commande n'appartient pas à votre compte" },
      { status: 403 },
    );
  }

  if (commande.statut !== "payee") {
    return NextResponse.json(
      { error: "La commande n'est pas payée, impossible de la rembourser" },
      { status: 409 },
    );
  }

  const [miseAJour] = await db
    .update(commandesModules)
    .set({ statut: "remboursee" })
    .where(eq(commandesModules.id, id))
    .returning({
      id: commandesModules.id,
      statut: commandesModules.statut,
      montantTotalCentimes: commandesModules.montantTotalCentimes,
    });

  return NextResponse.json(miseAJour);
}
