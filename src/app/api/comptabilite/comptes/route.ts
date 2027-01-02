import { type NextRequest, NextResponse } from "next/server";
import { verifierDroit } from "@/lib/autorisation";
import { getComptes } from "@/lib/ledger";

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "comptesComptables", "lecture");
  if (refus) return refus;

  const comptes = await getComptes();
  return NextResponse.json(comptes);
}