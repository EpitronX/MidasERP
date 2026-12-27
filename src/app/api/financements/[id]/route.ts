import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { financements } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { champVersion, financementSchema, validerCorps } from "@/lib/validation";
import { supprimerParId } from "@/lib/api";
import {
  modifierAvecAudit,
  reponseConflitVersion,
} from "@/lib/ecriture-auditee";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "financements", "lecture");
  if (refus) return refus;

  const { id } = await params;
  const [financement] = await db
    .select()
    .from(financements)
    .where(eq(financements.id, id))
    .limit(1);

  if (!financement) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(financement);
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "financements", "ecriture");
  if (refus) return refus;

  const { id } = await params;

  const validation = validerCorps(
    financementSchema.extend(champVersion),
    await request.json(),
  );
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const d = validation.donnees;
  const resultat = await modifierAvecAudit(
    request,
    financements,
    "financements",
    id,
    d.version,
    {
      organisme: d.organisme,
      montantDemande: d.montantDemande?.toString() ?? null,
      montantObtenu: d.montantObtenu?.toString() ?? null,
      statut: d.statut ?? "demande",
      alerte: d.alerte ?? false,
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
  return supprimerParId(request, "financements", financements, id);
}
