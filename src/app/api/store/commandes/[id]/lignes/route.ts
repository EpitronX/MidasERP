import { and, eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { commandesModules, lignesCommandeModules } from "@/db/schema";
import { obtenirSession, verifierDroit } from "@/lib/autorisation";

// Lignes d'une commande de modules (store.midaserp) : GET uniquement.
//
// La table "commandes" doit être ajoutée à la MATRICE RBAC dans
// src/lib/autorisation.ts pour que verifierDroit ouvre l'accès aux rôles
// (matrice deny-by-default : une table absente = 403 pour tous les rôles).
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "commandes", "lecture");
  if (refus) {
    return refus;
  }

  const { id } = await params;

  const session = obtenirSession(request);
  if (!session) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }

  // La commande doit exister et appartenir au client de la session.
  const [commande] = await db
    .select({ id: commandesModules.id })
    .from(commandesModules)
    .where(
      and(
        eq(commandesModules.id, id),
        eq(commandesModules.clientId, session.userId),
      ),
    )
    .limit(1);

  if (!commande) {
    return NextResponse.json(
      { error: "Commande introuvable" },
      { status: 404 },
    );
  }

  const lignes = await db
    .select({
      id: lignesCommandeModules.id,
      commandeId: lignesCommandeModules.commandeId,
      moduleId: lignesCommandeModules.moduleId,
      prixUnitaireCentimes: lignesCommandeModules.prixUnitaireCentimes,
    })
    .from(lignesCommandeModules)
    .where(eq(lignesCommandeModules.commandeId, id));

  return NextResponse.json({ lignes });
}
