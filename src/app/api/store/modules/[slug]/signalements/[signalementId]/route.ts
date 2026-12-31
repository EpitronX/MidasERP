import { eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { modulesSignalements } from "@/db/schema";
import { obtenirSession, verifierDroit } from "@/lib/autorisation";
import {
  idSchema,
  lireCorps,
  traitementSignalementSchema,
  validerCorps,
} from "@/lib/validation";

// Traiter un signalement de module : changement de statut
// (en_cours / resolu / rejete) par un gestionnaire du store.
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string; signalementId: string }> },
) {
  const refus = verifierDroit(request, "modulesSignalements", "ecriture");
  if (refus) return refus;

  const { signalementId } = await params;

  // signalementId = uuid en base (modules_signalements.id, cf. schema.ts) :
  // validé après le contrôle d'autorisation. `slug` est un identifiant
  // textuel (pas un uuid) et n'intervient pas dans la requête : non validé.
  const idValide = idSchema.safeParse(signalementId);
  if (!idValide.success) {
    return NextResponse.json(
      { error: "Identifiant invalide" },
      { status: 400 },
    );
  }

  const lecture = await lireCorps(request);
  if (!lecture.ok) {
    return NextResponse.json(
      { error: lecture.erreur },
      { status: lecture.statut },
    );
  }

  const validation = validerCorps(
    traitementSignalementSchema,
    lecture.corps,
  );
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }
  const donnees = validation.donnees;

  const [signalement] = await db
    .select()
    .from(modulesSignalements)
    .where(eq(modulesSignalements.id, signalementId))
    .limit(1);
  if (!signalement) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  const session = obtenirSession(request);
  if (!session) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }

  const [mis_a_jour] = await db
    .update(modulesSignalements)
    .set({
      statut: donnees.statut,
      traitePar: session.userId,
      traiteLe: new Date(),
    })
    .where(eq(modulesSignalements.id, signalementId))
    .returning();

  return NextResponse.json(mis_a_jour);
}
