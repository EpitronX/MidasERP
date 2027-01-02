import { eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { contacts } from "@/db/schema-metier";
import { anonymiserContact } from "@/lib/anonymisation-contact";
import { verifierDroit } from "@/lib/autorisation";
import { enregistrerConsentementEmail } from "@/lib/consentement-email";

const idSchema = z.string().uuid("Identifiant de contact invalide");

/**
 * Anonymisation RGPD d'un contact (droit à l'effacement, art. 17).
 * Réservée aux administrateurs : opération irréversible sur les données personnelles.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "contacts", "suppression");
  if (refus) return refus;

  const { id } = await params;
  const idValide = idSchema.safeParse(id);
  if (!idValide.success) {
    return NextResponse.json(
      { error: "Identifiant de contact invalide" },
      { status: 400 },
    );
  }

  try {
    const [mis_a_jour] = await db
      .update(contacts)
      .set(anonymiserContact())
      .where(eq(contacts.id, idValide.data))
      .returning();

    if (!mis_a_jour) {
      return NextResponse.json({ error: "Introuvable" }, { status: 404 });
    }

    try {
      await enregistrerConsentementEmail(mis_a_jour.id, false);
    } catch {
      // Non bloquant: l'anonymisation du contact est déjà effective.
    }

    // Ne pas renvoyer les données personnelles résiduelles après effacement.
    return NextResponse.json({
      id: mis_a_jour.id,
      nom: mis_a_jour.nom,
      email: null,
      telephone: null,
      adresse: null,
      siret: null,
      tvaIntracommunautaire: null,
      accepteEmails: false,
    });
  } catch {
    return NextResponse.json(
      { error: "Impossible d'anonymiser le contact" },
      { status: 500 },
    );
  }
}
