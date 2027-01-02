import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { contactsConfiance, demandesAccesUrgence } from "@/db/schema-metier";
import { obtenirSession } from "@/lib/autorisation";
import { revoquerAccesUrgence } from "@/lib/acces-urgence";

// Le titulaire peut révoquer l'accès délégué à tout moment, y compris une
// fois actif (voir revoquerAccesUrgence) : le contact perdra le rôle
// délégué à sa prochaine connexion.
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = obtenirSession(request);
  if (!session) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }

  const { id } = await params;

  const [demande] = await db
    .select({ titulaireId: contactsConfiance.titulaireId })
    .from(demandesAccesUrgence)
    .innerJoin(
      contactsConfiance,
      eq(demandesAccesUrgence.contactConfianceId, contactsConfiance.id),
    )
    .where(eq(demandesAccesUrgence.id, id))
    .limit(1);

  if (!demande || demande.titulaireId !== session.userId) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  const mise_a_jour = await revoquerAccesUrgence(id);
  if (!mise_a_jour) {
    return NextResponse.json(
      { error: "Cette demande ne peut plus être révoquée." },
      { status: 409 },
    );
  }

  return NextResponse.json(mise_a_jour);
}
