import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { contactsConfiance, demandesAccesUrgence } from "@/db/schema-metier";
import { obtenirSession } from "@/lib/autorisation";
import { opposerDemandeAccesUrgence } from "@/lib/acces-urgence";

// Seul le titulaire du compte peut s'opposer à une demande, tant que le
// délai de carence n'est pas expiré (opposerDemandeAccesUrgence refuse
// sinon, le statut n'étant plus "en_attente").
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

  const mise_a_jour = await opposerDemandeAccesUrgence(id);
  if (!mise_a_jour) {
    return NextResponse.json(
      { error: "Cette demande n'est plus en attente." },
      { status: 409 },
    );
  }

  return NextResponse.json(mise_a_jour);
}
