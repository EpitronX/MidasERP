import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { echanges } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { champVersion, echangeSchema, validerCorps } from "@/lib/validation";
import { supprimerParId } from "@/lib/api";
import {
  modifierAvecAudit,
  reponseConflitVersion,
} from "@/lib/ecriture-auditee";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "echanges", "lecture");
  if (refus) return refus;

  const { id } = await params;
  const [echange] = await db
    .select()
    .from(echanges)
    .where(eq(echanges.id, id))
    .limit(1);

  if (!echange) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(echange);
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "echanges", "ecriture");
  if (refus) return refus;

  const { id } = await params;

  const validation = validerCorps(
    echangeSchema.extend(champVersion),
    await request.json(),
  );
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const d = validation.donnees;
  const resultat = await modifierAvecAudit(
    request,
    echanges,
    "echanges",
    id,
    d.version,
    {
      contactId: d.contactId ?? null,
      canal: d.canal ?? null,
      resume: d.resume ?? null,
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
  return supprimerParId(request, "echanges", echanges, id);
}
