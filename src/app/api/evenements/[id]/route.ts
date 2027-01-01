import { eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { evenements } from "@/db/schema-metier";
import { supprimerParId } from "@/lib/api";
import { obtenirSession, verifierDroit } from "@/lib/autorisation";
import { modifierAvecAudit, reponseConflitVersion } from "@/lib/ecriture-auditee";
import { accesAutorise, clauseResponsable } from "@/lib/rls";
import {
  champVersion,
  evenementMajSchema,
  idSchema,
  lireCorps,
  validerCorps,
} from "@/lib/validation";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const refus = verifierDroit(request, "evenements", "lecture");
  if (refus) return refus;

  const { id } = await params;
  if (!idSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Identifiant invalide" }, { status: 400 });
  }

  const [evenement] = await db.select().from(evenements).where(eq(evenements.id, id)).limit(1);

  if (!evenement) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  if (!accesAutorise(obtenirSession(request), evenement.responsableId)) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(evenement);
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const refus = verifierDroit(request, "evenements", "ecriture");
  if (refus) return refus;

  const { id } = await params;
  if (!idSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Identifiant invalide" }, { status: 400 });
  }

  const lecture = await lireCorps(request);
  if (!lecture.ok) {
    return NextResponse.json({ error: lecture.erreur }, { status: lecture.statut });
  }

  const validation = validerCorps(evenementMajSchema.extend(champVersion), lecture.corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const session = obtenirSession(request);
  const d = validation.donnees;

  const resultat = await modifierAvecAudit(
    request,
    evenements,
    "evenements",
    id,
    d.version,
    {
      nom: d.nom,
      date: d.date,
      lieuId: d.lieuId ?? null,
      statut: d.statut,
      archive: d.archive,
      communicationLancee: d.communicationLancee,
      communicationForcee: d.communicationForcee,
      capacite: d.capacite,
      responsableId: d.responsableId,
    },
    clauseResponsable(session, evenements.responsableId),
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
  if (!idSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Identifiant invalide" }, { status: 400 });
  }
  return supprimerParId(request, "evenements", evenements, id);
}
