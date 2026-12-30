import { and, eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { commandesModules, lignesCommandeModules } from "@/db/schema";
import { supprimerParId } from "@/lib/api";
import { verifierDroit } from "@/lib/autorisation";
import { validerCorps } from "@/lib/validation";

// Commandes de modules (store.midaserp) : détail par ID (GET/PATCH/DELETE).
//
// La table "commandes" doit être ajoutée à la MATRICE RBAC dans
// src/lib/autorisation.ts pour que verifierDroit ouvre l'accès aux rôles
// (matrice deny-by-default : une table absente = 403 pour tous les rôles).

const commandeStatutMajSchema = z.object({
  statut: z.enum(["en_attente", "payee", "echouee", "remboursee"]),
});

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "commandes", "lecture");
  if (refus) {
    return refus;
  }

  const { id } = await params;

  const clientId = request.nextUrl.searchParams.get("clientId");
  if (!clientId) {
    return NextResponse.json({ error: "clientId manquant" }, { status: 400 });
  }

  const [commande] = await db
    .select({
      id: commandesModules.id,
      clientId: commandesModules.clientId,
      statut: commandesModules.statut,
      montantTotalCentimes: commandesModules.montantTotalCentimes,
      devise: commandesModules.devise,
      createdAt: commandesModules.createdAt,
      payeeLe: commandesModules.payeeLe,
    })
    .from(commandesModules)
    .where(
      and(eq(commandesModules.id, id), eq(commandesModules.clientId, clientId)),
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
      moduleId: lignesCommandeModules.moduleId,
      prixUnitaireCentimes: lignesCommandeModules.prixUnitaireCentimes,
    })
    .from(lignesCommandeModules)
    .where(eq(lignesCommandeModules.commandeId, id));

  return NextResponse.json({ ...commande, lignes });
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "commandes", "ecriture");
  if (refus) {
    return refus;
  }

  const { id } = await params;

  const validation = validerCorps(
    commandeStatutMajSchema,
    await request.json(),
  );
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }
  const { statut } = validation.donnees;

  const [existante] = await db
    .select({ id: commandesModules.id })
    .from(commandesModules)
    .where(eq(commandesModules.id, id))
    .limit(1);
  if (!existante) {
    return NextResponse.json(
      { error: "Commande introuvable" },
      { status: 404 },
    );
  }

  // commandesModules n'a pas de colonne "version" : pas de verrouillage
  // optimiste via modifierAvecAudit, mise à jour directe du statut.
  const [miseAJour] = await db
    .update(commandesModules)
    .set({ statut })
    .where(eq(commandesModules.id, id))
    .returning();

  return NextResponse.json(miseAJour);
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  // supprimerParId verifie le droit "suppression", renvoie 404 / 409 / 204.
  return supprimerParId(request, "commandes", commandesModules, id);
}
