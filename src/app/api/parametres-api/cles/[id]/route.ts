import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifierDroit } from "@/lib/autorisation";
import { revoquerMaCleApi } from "@/lib/cles-api-registre";

const idSchema = z.string().uuid("Identifiant de clé invalide");

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "clesApi", "suppression");
  if (refus) return refus;

  const { id } = await params;
  const idValide = idSchema.safeParse(id);
  if (!idValide.success) {
    return NextResponse.json({ error: "Identifiant de clé invalide." }, { status: 400 });
  }

  const ok = await revoquerMaCleApi(idValide.data);
  if (!ok) {
    return NextResponse.json(
      { error: "Révocation impossible (registre injoignable ou clé introuvable)." },
      { status: 503 },
    );
  }

  return new NextResponse(null, { status: 204 });
}
