import { NextRequest, NextResponse } from "next/server";
import { verifierDroit } from "@/lib/autorisation";
import { restaurerLigne, trouverEntiteCorbeille } from "@/lib/corbeille";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ entite: string; id: string }> },
) {
  const { entite, id } = await params;

  const def = trouverEntiteCorbeille(entite);
  if (!def) {
    return NextResponse.json({ error: "Entité inconnue" }, { status: 404 });
  }

  // Même droit que la suppression : qui peut retirer une ligne peut la
  // restaurer.
  const refus = verifierDroit(request, def.cle, "suppression");
  if (refus) return refus;

  const restauree = await restaurerLigne(def.table, id);
  if (!restauree) {
    return NextResponse.json(
      { error: "Introuvable dans la corbeille" },
      { status: 404 },
    );
  }

  return NextResponse.json(restauree);
}
