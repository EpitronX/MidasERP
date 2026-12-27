import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { contacts } from "@/db/schema-metier";
import { verifierDroitApiPublique } from "@/lib/autorisation";

// API publique, lecture seule : nom, e-mail, téléphone sont des données
// personnelles (RGPD). Le scope "contacts:lecture" n'est à accorder qu'à
// une intégration qui en a réellement besoin (voir l'écran de gestion des
// clés). Aucune écriture externe sur cette table dans cette première
// version (D3).
export async function GET(request: NextRequest) {
  const refus = verifierDroitApiPublique(request, "contacts", "lecture");
  if (refus) return refus;

  const liste = await db.select().from(contacts);
  return NextResponse.json(liste);
}
