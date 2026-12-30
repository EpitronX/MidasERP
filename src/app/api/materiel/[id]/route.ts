import { eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { materiel } from "@/db/schema-metier";
import { supprimerParId } from "@/lib/api";
import { verifierDroit } from "@/lib/autorisation";
import { modifierAvecAudit, reponseConflitVersion } from "@/lib/ecriture-auditee";
import { champVersion, idSchema, lireCorps, materielSchema, validerCorps } from "@/lib/validation";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const refus = verifierDroit(request, "materiel", "lecture");
  if (refus) return refus;

  const { id } = await params;
  const idValide = idSchema.safeParse(id);
  if (!idValide.success) {
    return NextResponse.json({ error: "Identifiant invalide" }, { status: 400 });
  }
  const [item] = await db.select().from(materiel).where(eq(materiel.id, idValide.data)).limit(1);

  if (!item) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(item);
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const refus = verifierDroit(request, "materiel", "ecriture");
  if (refus) return refus;

  const lecture = await lireCorps(request);
  if (!lecture.ok) {
    return NextResponse.json({ error: lecture.erreur }, { status: lecture.statut });
  }
  const corps = lecture.corps;

  // Verrouillage optimiste : le client doit renvoyer le numéro de version lu
  // (champVersion, src/lib/validation.ts). Contrôle d'absence explicite pour
  // renvoyer un message en français ; le message générique de zod ne couvre
  // que les types invalides (« Invalid input: expected number, received … »).
  if (corps === null || typeof corps !== "object" || !("version" in corps)) {
    return NextResponse.json(
      { error: "Le champ version est requis (verrouillage optimiste)." },
      { status: 400 },
    );
  }

  const validation = validerCorps(materielSchema.extend(champVersion), corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const { id } = await params;
  const idValide = idSchema.safeParse(id);
  if (!idValide.success) {
    return NextResponse.json({ error: "Identifiant invalide" }, { status: 400 });
  }

  const { version, ...valeurs } = validation.donnees;
  const resultat = await modifierAvecAudit(request, materiel, "materiel", idValide.data, version, valeurs);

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
  const idValide = idSchema.safeParse(id);
  if (!idValide.success) {
    return NextResponse.json({ error: "Identifiant invalide" }, { status: 400 });
  }
  return supprimerParId(request, "materiel", materiel, idValide.data);
}
