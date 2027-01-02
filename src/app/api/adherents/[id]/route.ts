import { eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { adherents } from "@/db/schema-metier";
import { supprimerParId } from "@/lib/api";
import { verifierDroit } from "@/lib/autorisation";
import { modifierAvecAudit, reponseConflitVersion } from "@/lib/ecriture-auditee";
import { adherentSchema, champVersion, idSchema, lireCorps, validerCorps } from "@/lib/validation";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const refus = verifierDroit(request, "adherents", "lecture");
  if (refus) return refus;

  const { id } = await params;
  const validationId = idSchema.safeParse(id);
  if (!validationId.success) {
    return NextResponse.json({ error: "Identifiant invalide" }, { status: 400 });
  }
  const [adherent] = await db.select().from(adherents).where(eq(adherents.id, id)).limit(1);

  if (!adherent) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(adherent);
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const refus = verifierDroit(request, "adherents", "ecriture");
  if (refus) return refus;

  const { id } = await params;
  const validationId = idSchema.safeParse(id);
  if (!validationId.success) {
    return NextResponse.json({ error: "Identifiant invalide" }, { status: 400 });
  }

  const lecture = await lireCorps(request);
  if (!lecture.ok) {
    return NextResponse.json({ error: lecture.erreur }, { status: lecture.statut });
  }
  const validation = validerCorps(adherentSchema.extend(champVersion), lecture.corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const d = validation.donnees;
  const resultat = await modifierAvecAudit(request, adherents, "adherents", id, d.version, {
    contactId: d.contactId ?? null,
    dateAdhesion: d.dateAdhesion,
    alerte: d.alerte ?? false,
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
  const validationId = idSchema.safeParse(id);
  if (!validationId.success) {
    return NextResponse.json({ error: "Identifiant invalide" }, { status: 400 });
  }
  return supprimerParId(request, "adherents", adherents, id);
}
