import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { contacts } from "@/db/schema-metier";
import { verifierDroitApiPublique } from "@/lib/autorisation";
import { verifierDebit } from "@/lib/limiteur-api-publique";

// API publique, lecture seule : nom, e-mail, téléphone sont des données
// personnelles (RGPD). Le scope "contacts:lecture" n'est à accorder qu'à
// une intégration qui en a réellement besoin (voir l'écran de gestion des
// clés). Aucune écriture externe sur cette table dans cette première
// version (D3).
export async function GET(request: NextRequest) {
  const debit = verifierDebit(request, "public:contacts:lecture");
  if (debit) return debit;

  const refus = await verifierDroitApiPublique(request, "contacts", "lecture");
  if (refus) return refus;

  const liste = await db.select().from(contacts);
  return NextResponse.json(liste);
}
