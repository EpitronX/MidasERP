import { type NextRequest, NextResponse } from "next/server";
import { verifierDroit } from "@/lib/autorisation";
import { getEcriture } from "@/lib/ledger";
import { idSchema, validerCorps } from "@/lib/validation";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const refus = verifierDroit(request, "ecrituresComptables", "lecture");
  if (refus) return refus;

  const { id } = await params;
  const validation = validerCorps(idSchema, id);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const result = await getEcriture(id);
  if (!result) {
    return NextResponse.json({ error: "Écriture introuvable" }, { status: 404 });
  }

  return NextResponse.json(result);
}