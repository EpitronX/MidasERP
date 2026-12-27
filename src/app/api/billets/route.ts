import { NextRequest, NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { billets } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { billetSchema, validerCorps } from "@/lib/validation";
import { notifier } from "@/lib/push";
import { reserverBilletAvecGestionCapacite } from "@/lib/billetterie-anti-surreservation";

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "billets", "lecture");
  if (refus) return refus;

  const liste = await db
    .select()
    .from(billets)
    .orderBy(desc(billets.dateAchat));

  return NextResponse.json(liste);
}

export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "billets", "ecriture");
  if (refus) return refus;

  const validation = validerCorps(billetSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const resultat = await reserverBilletAvecGestionCapacite({
    evenementId: validation.donnees.evenementId,
    contactId: validation.donnees.contactId ?? null,
    prix: validation.donnees.prix,
    source: validation.donnees.source ?? null,
  });

  if (!resultat) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  await notifier("billetterie", {
    titre: resultat.misEnListeAttente ? "Billet mis en liste d'attente" : "Nouveau billet vendu",
    corps: `Billet à ${resultat.billet.prix} € enregistré.`,
    url: `/billets/${resultat.billet.id}`,
  });

  return NextResponse.json(
    { ...resultat.billet, misEnListeAttente: resultat.misEnListeAttente },
    { status: 201 },
  );
}
