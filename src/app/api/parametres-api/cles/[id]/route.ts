import { NextRequest, NextResponse } from "next/server";
import { verifierDroit } from "@/lib/autorisation";
import { revoquerMaCleApi } from "@/lib/cles-api-registre";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "clesApi", "suppression");
  if (refus) return refus;

  const { id } = await params;
  const ok = await revoquerMaCleApi(id);
  if (!ok) {
    return NextResponse.json(
      { error: "Révocation impossible (registre injoignable ou clé introuvable)." },
      { status: 503 },
    );
  }

  return new NextResponse(null, { status: 204 });
}
