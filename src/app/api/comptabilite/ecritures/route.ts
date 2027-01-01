import { type NextRequest, NextResponse } from "next/server";
import { verifierDroit } from "@/lib/autorisation";
import { validerCorps, listEcrituresQuerySchema, creerEcritureSchema } from "@/lib/validation";
import { listerEcritures, creerEcriture, type ListEcrituresFilters } from "@/lib/ledger";
import { avecIdempotence } from "@/lib/idempotence";

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "ecrituresComptables", "lecture");
  if (refus) return refus;

  const searchParams = Object.fromEntries(request.nextUrl.searchParams.entries());
  const validation = validerCorps(listEcrituresQuerySchema, searchParams);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const filters: ListEcrituresFilters = validation.donnees;
  const result = await listerEcritures(filters);
  return NextResponse.json(result);
}

async function postEcriture(request: NextRequest) {
  const refus = verifierDroit(request, "ecrituresComptables", "ecriture");
  if (refus) return refus;

  const validation = validerCorps(creerEcritureSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  try {
    const ecritureId = await creerEcriture(validation.donnees);
    return NextResponse.json({ id: ecritureId }, { status: 201 });
  } catch (erreur) {
    return NextResponse.json({ error: (erreur as Error).message }, { status: 400 });
  }
}

export const POST = avecIdempotence(postEcriture, { requis: true });