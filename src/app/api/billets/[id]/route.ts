import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { billets } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { billetSchema, champVersion, validerCorps } from "@/lib/validation";
import { supprimerParId } from "@/lib/api";
import {
  modifierAvecAudit,
  reponseConflitVersion,
} from "@/lib/ecriture-auditee";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "billets", "lecture");
  if (refus) return refus;

  const { id } = await params;

  const [billet] = await db
    .select()
    .from(billets)
    .where(eq(billets.id, id))
    .limit(1);

  if (!billet) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(billet);
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "billets", "ecriture");
  if (refus) return refus;

  const { id } = await params;

  const validation = validerCorps(
    billetSchema.extend(champVersion),
    await request.json(),
  );
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const resultat = await modifierAvecAudit(
    request,
    billets,
    "billets",
    id,
    validation.donnees.version,
    {
      evenementId: validation.donnees.evenementId,
      contactId: validation.donnees.contactId ?? null,
      prix: validation.donnees.prix.toString(),
      source: validation.donnees.source ?? null,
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
  return supprimerParId(request, "billets", billets, id);
}
