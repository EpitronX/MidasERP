import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { lieux } from "@/db/schema-metier";
import { verifierDroitApiPublique } from "@/lib/autorisation";
import { verifierDebit } from "@/lib/limiteur-api-publique";

// API publique, lecture seule (D3 : pas de scope "lieux:ecriture" dans la
// liste fermée des scopes, voir src/lib/api-publique-scopes.ts).
export async function GET(request: NextRequest) {
  const debit = verifierDebit(request, "public:lieux:lecture");
  if (debit) return debit;

  const refus = await verifierDroitApiPublique(request, "lieux", "lecture");
  if (refus) return refus;

  const liste = await db.select().from(lieux);
  return NextResponse.json(liste);
}
