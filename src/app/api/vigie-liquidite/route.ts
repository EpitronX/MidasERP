import { NextRequest, NextResponse } from "next/server";
import { verifierDroit } from "@/lib/autorisation";
import { calculerVigieLiquidite } from "@/lib/vigie-liquidite";

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "comptesBancaires", "lecture");
  if (refus) return refus;

  const alertes = await calculerVigieLiquidite();
  return NextResponse.json(alertes);
}
