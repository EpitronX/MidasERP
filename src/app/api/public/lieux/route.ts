import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { lieux } from "@/db/schema-metier";
import { verifierDroitApiPublique } from "@/lib/autorisation";

// API publique, lecture seule (D3 : pas de scope "lieux:ecriture" dans la
// liste fermée des scopes, voir src/lib/api-publique-scopes.ts).
export async function GET(request: NextRequest) {
  const refus = verifierDroitApiPublique(request, "lieux", "lecture");
  if (refus) return refus;

  const liste = await db.select().from(lieux);
  return NextResponse.json(liste);
}
