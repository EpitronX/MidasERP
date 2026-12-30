import { and, eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { commandesModules } from "@/db/schema";
import { obtenirSession, verifierDroit } from "@/lib/autorisation";
import { commandeModuleSchema, validerCorps } from "@/lib/validation";

// Confirmation de paiement d'une commande de modules (store.midaserp).
// POST passe le statut de "en_attente" à "payee" et horodate payeeLe.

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

  const validation = validerCorps(commandeModuleSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const [commande] = await db
    .select({
      id: commandesModules.id,
      clientId: commandesModules.clientId,
      statut: commandesModules.statut,
      montantTotalCentimes: commandesModules.montantTotalCentimes,
      payeeLe: commandesModules.payeeLe,
    })
    .from(commandesModules)
    .where(and(eq(commandesModules.id, id)))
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

  if (commande.statut === "payee") {
    return NextResponse.json({ error: "Commande déjà payée" }, { status: 409 });
  }

  const [miseAJour] = await db
    .update(commandesModules)
    .set({ statut: "payee", payeeLe: new Date() })
    .where(eq(commandesModules.id, id))
    .returning({
      id: commandesModules.id,
      statut: commandesModules.statut,
      payeeLe: commandesModules.payeeLe,
      montantTotalCentimes: commandesModules.montantTotalCentimes,
    });

  return NextResponse.json(miseAJour);
}
