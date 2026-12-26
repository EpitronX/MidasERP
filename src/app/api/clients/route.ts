import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { clients, abonnements } from "@/db/schema";
import { verifierDroit } from "@/lib/autorisation";
import { clientSchema, validerCorps } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "clients", "lecture");
  if (refus) return refus;

  const liste = await db.select().from(clients);
  return NextResponse.json(liste);
}

// Crée un client et son abonnement initial (toujours à l'essai : le
// passage à un statut payant se fait ensuite depuis la fiche client).
export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "clients", "ecriture");
  if (refus) return refus;

  const corps = await request.json();
  const validation = validerCorps(clientSchema, corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const palier = corps.palier;
  if (
    palier !== "decouverte" &&
    palier !== "essentiel" &&
    palier !== "pro" &&
    palier !== "custom"
  ) {
    return NextResponse.json({ error: "Palier requis" }, { status: 400 });
  }

  const [client] = await db
    .insert(clients)
    .values({
      nom: validation.donnees.nom,
      typeStructure: validation.donnees.typeStructure,
      email: validation.donnees.email,
      chiffreAffairesAnnuel:
        validation.donnees.chiffreAffairesAnnuel != null
          ? String(validation.donnees.chiffreAffairesAnnuel)
          : null,
    })
    .returning();

  const [abonnement] = await db
    .insert(abonnements)
    .values({
      clientId: client.id,
      palier,
      statut: "essai",
    })
    .returning();

  return NextResponse.json({ client, abonnement }, { status: 201 });
}
