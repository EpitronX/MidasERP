import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { echeances } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { champVersion, echeanceSchema, validerCorps } from "@/lib/validation";
import { supprimerParId } from "@/lib/api";
import {
  modifierAvecAudit,
  reponseConflitVersion,
} from "@/lib/ecriture-auditee";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "echeances", "lecture");
  if (refus) return refus;

  const { id } = await params;
  const [echeance] = await db
    .select()
    .from(echeances)
    .where(eq(echeances.id, id))
    .limit(1);

  if (!echeance) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(echeance);
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "echeances", "ecriture");
  if (refus) return refus;

  const { id } = await params;

  const validation = validerCorps(
    echeanceSchema.extend(champVersion),
    await request.json(),
  );
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const d = validation.donnees;
  const resultat = await modifierAvecAudit(
    request,
    echeances,
    "echeances",
    id,
    d.version,
    {
      libelle: d.libelle,
      dateEcheance: d.dateEcheance,
      montant: d.montant?.toString() ?? null,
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
  return supprimerParId(request, "echeances", echeances, id);
}
