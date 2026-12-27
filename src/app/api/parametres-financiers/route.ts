import { NextRequest, NextResponse } from "next/server";
import { verifierDroit } from "@/lib/autorisation";
import { parametresFinanciersSchema, validerCorps } from "@/lib/validation";
import {
  enregistrerParametresFinanciers,
  obtenirParametresFinanciers,
} from "@/lib/previsionnel-tresorerie";

// Table à une seule ligne (profil d'organisation simplifié + taux de
// réserve URSSAF/TVA) : voir parametresFinanciers dans
// src/db/schema-metier.ts.
export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "parametresFinanciers", "lecture");
  if (refus) return refus;

  const parametres = await obtenirParametresFinanciers();
  return NextResponse.json(parametres);
}

export async function PUT(request: NextRequest) {
  const refus = verifierDroit(request, "parametresFinanciers", "ecriture");
  if (refus) return refus;

  const validation = validerCorps(parametresFinanciersSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const sauvegardes = await enregistrerParametresFinanciers({
    profilOrganisation: validation.donnees.profilOrganisation,
    tauxReserveUrssaf: validation.donnees.tauxReserveUrssaf ?? null,
    tauxReserveTva: validation.donnees.tauxReserveTva ?? null,
  });

  return NextResponse.json(sauvegardes);
}
