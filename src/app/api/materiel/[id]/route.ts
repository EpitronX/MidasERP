import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { materiel } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { champVersion, materielSchema, validerCorps } from "@/lib/validation";
import { supprimerParId } from "@/lib/api";
import {
  modifierAvecAudit,
  reponseConflitVersion,
} from "@/lib/ecriture-auditee";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "materiel", "lecture");
  if (refus) return refus;

  const { id } = await params;
  const [item] = await db
    .select()
    .from(materiel)
    .where(eq(materiel.id, id))
    .limit(1);

  if (!item) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(item);
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "materiel", "ecriture");
  if (refus) return refus;

  const { id } = await params;

  const validation = validerCorps(
    materielSchema.extend(champVersion),
    await request.json(),
  );
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const { version, ...valeurs } = validation.donnees;
  const resultat = await modifierAvecAudit(
    request,
    materiel,
    "materiel",
    id,
    version,
    valeurs,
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
  return supprimerParId(request, "materiel", materiel, id);
}
