import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { mouvements } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { champVersion, mouvementSchema, validerCorps } from "@/lib/validation";
import { supprimerParId } from "@/lib/api";
import {
  modifierAvecAudit,
  reponseConflitVersion,
} from "@/lib/ecriture-auditee";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "mouvements", "lecture");
  if (refus) return refus;

  const { id } = await params;
  const [mouvement] = await db
    .select()
    .from(mouvements)
    .where(eq(mouvements.id, id))
    .limit(1);

  if (!mouvement) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(mouvement);
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "mouvements", "ecriture");
  if (refus) return refus;

  const { id } = await params;

  const validation = validerCorps(
    mouvementSchema.extend(champVersion),
    await request.json(),
  );
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const d = validation.donnees;
  const resultat = await modifierAvecAudit(
    request,
    mouvements,
    "mouvements",
    id,
    d.version,
    {
      date: d.date,
      poste: d.poste,
      sens: d.sens,
      montant: d.montant.toString(),
      justificatif: d.justificatif ?? null,
      rapproche: d.rapproche ?? false,
      compteNum: d.compteNum ?? null,
      compteLib: d.compteLib ?? null,
      ...(d.compteTresorerieNum ? { compteTresorerieNum: d.compteTresorerieNum } : {}),
      ...(d.compteTresorerieLib ? { compteTresorerieLib: d.compteTresorerieLib } : {}),
      ...(d.journalCode ? { journalCode: d.journalCode } : {}),
      ...(d.journalLib ? { journalLib: d.journalLib } : {}),
      pieceDate: d.pieceDate ?? null,
      ecritureLib: d.ecritureLib ?? null,
    },
  );

  if (resultat.statut === "introuvable") {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }
  if (resultat.statut === "conflit") {
    return reponseConflitVersion(resultat.actuel);
  }

  return NextResponse.json(resultat.donnee);
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return supprimerParId(request, "mouvements", mouvements, id);
}
