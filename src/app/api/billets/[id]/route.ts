import { eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { billets } from "@/db/schema-metier";
import { supprimerParId } from "@/lib/api";
import { verifierDroit } from "@/lib/autorisation";
import { modifierAvecAudit, reponseConflitVersion } from "@/lib/ecriture-auditee";
import { billetSchema, champVersion, validerCorps } from "@/lib/validation";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const refus = verifierDroit(request, "billets", "lecture");
  if (refus) return refus;

  const { id } = await params;

  const [billet] = await db.select().from(billets).where(eq(billets.id, id)).limit(1);

  if (!billet) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(billet);
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const refus = verifierDroit(request, "billets", "ecriture");
  if (refus) return refus;

  const { id } = await params;

  const validation = validerCorps(billetSchema.extend(champVersion), await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const d = validation.donnees;
  const resultat = await modifierAvecAudit(request, billets, "billets", id, d.version, {
    evenementId: d.evenementId,
    contactId: d.contactId ?? null,
    prix: d.prix.toString(),
    source: d.source ?? null,
  });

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
