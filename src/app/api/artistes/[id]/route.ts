import { type NextRequest, NextResponse } from "next/server";
import { artistes } from "@/db/schema-metier";
import { supprimerParId } from "@/lib/api";
import { obtenirSession, verifierDroit } from "@/lib/autorisation";
import { modifierAvecAudit, reponseConflitVersion } from "@/lib/ecriture-auditee";
import { clauseResponsable } from "@/lib/rls";
import { artisteSchema, champVersion, validerCorps } from "@/lib/validation";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const refus = verifierDroit(request, "artistes", "ecriture");
  if (refus) return refus;

  const { id } = await params;

  const validation = validerCorps(artisteSchema.extend(champVersion), await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const session = obtenirSession(request);
  const { version, ...valeurs } = validation.donnees;

  const resultat = await modifierAvecAudit(
    request,
    artistes,
    "artistes",
    id,
    version,
    valeurs,
    clauseResponsable(session, artistes.responsableId),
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
  return supprimerParId(request, "artistes", artistes, id);
}
