import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { contacts } from "@/db/schema-metier";
import { obtenirSession } from "@/lib/autorisation";
import { anonymiserContact } from "@/lib/anonymisation-contact";
import { enregistrerConsentementEmail } from "@/lib/consentement-email";

/**
 * Droit à l'effacement (article 17 RGPD) : anonymise la fiche plutôt que
 * de la supprimer physiquement, pour préserver la traçabilité des
 * enregistrements qui y sont rattachés (adhésions, billets, paiements).
 * Réservé à l'administrateur : action peu réversible, distincte de la
 * simple édition d'un contact.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = obtenirSession(request);
  if (!session) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }
  if (session.role !== "administrateur") {
    return NextResponse.json({ error: "Non autorisé" }, { status: 403 });
  }

  const { id } = await params;

  const [mis_a_jour] = await db
    .update(contacts)
    .set(anonymiserContact())
    .where(eq(contacts.id, id))
    .returning();

  if (!mis_a_jour) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  await enregistrerConsentementEmail(mis_a_jour.id, false);

  return NextResponse.json(mis_a_jour);
}
