import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { clients, abonnements, deploiements } from "@/db/schema";
import { verifierDroit } from "@/lib/autorisation";
import { clientSchema, validerCorps } from "@/lib/validation";
import { supprimerParId } from "@/lib/api";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "clients", "lecture");
  if (refus) return refus;

  const { id } = await params;
  const [client] = await db
    .select()
    .from(clients)
    .where(eq(clients.id, id))
    .limit(1);

  if (!client) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  const [abonnement] = await db
    .select()
    .from(abonnements)
    .where(eq(abonnements.clientId, id))
    .limit(1);

  const liste_deploiements = await db
    .select()
    .from(deploiements)
    .where(eq(deploiements.clientId, id));

  return NextResponse.json({
    client,
    abonnement: abonnement ?? null,
    deploiements: liste_deploiements,
  });
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "clients", "ecriture");
  if (refus) return refus;

  const { id } = await params;

  const validation = validerCorps(clientSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const [mis_a_jour] = await db
    .update(clients)
    .set({
      nom: validation.donnees.nom,
      typeStructure: validation.donnees.typeStructure,
      email: validation.donnees.email,
      chiffreAffairesAnnuel:
        validation.donnees.chiffreAffairesAnnuel != null
          ? String(validation.donnees.chiffreAffairesAnnuel)
          : null,
    })
    .where(eq(clients.id, id))
    .returning();

  if (!mis_a_jour) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(mis_a_jour);
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return supprimerParId(request, "clients", clients, id);
}
