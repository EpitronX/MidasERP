import { type NextRequest, NextResponse } from "next/server";
import { verifierDroit, obtenirSession } from "@/lib/autorisation";
import { validerEcriture } from "@/lib/ledger";
import { idSchema, validerCorps } from "@/lib/validation";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const refus = verifierDroit(request, "ecrituresComptables", "ecriture");
  if (refus) return refus;

  const { id } = await params;
  const validation = validerCorps(idSchema, id);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const session = obtenirSession(request);
  if (!session) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }

  try {
    await validerEcriture(id, session.userId);
    return NextResponse.json({ success: true });
  } catch (erreur) {
    return NextResponse.json({ error: (erreur as Error).message }, { status: 400 });
  }
}