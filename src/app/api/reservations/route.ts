import { NextRequest, NextResponse } from "next/server";
import { and, eq, gte, ne } from "drizzle-orm";
import { db } from "@/db";
import { billets, contacts, evenements } from "@/db/schema-metier";
import { verifierSolutionAltcha } from "@/lib/altcha";
import { contactSchema, validerCorps } from "@/lib/validation";
import { z } from "zod";

export const dynamic = "force-dynamic";

// Formulaire public de réservation (/vitrine/reserver), sans connexion.
// Protection anti-robot : preuve de travail ALTCHA (src/lib/altcha.ts),
// vérifiée côté serveur avant toute écriture. Le billet est créé avec un
// prix à 0 : le tarif réel reste saisi par l'équipe depuis /billets, cette
// réservation n'encaisse rien en ligne.
const reservationSchema = z.object({
  evenementId: z.string().uuid("Événement requis"),
  contact: contactSchema,
  altchaPayload: z.string().min(1, "Vérification anti-robot manquante"),
});

export async function POST(request: NextRequest) {
  const corps = await request.json().catch(() => null);
  const validation = validerCorps(reservationSchema, corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const solutionValide = await verifierSolutionAltcha(validation.donnees.altchaPayload);
  if (!solutionValide) {
    return NextResponse.json(
      { error: "Vérification anti-robot invalide ou expirée." },
      { status: 400 },
    );
  }

  const aujourdhui = new Date().toISOString().slice(0, 10);
  const [evenement] = await db
    .select({ id: evenements.id })
    .from(evenements)
    .where(
      and(
        eq(evenements.id, validation.donnees.evenementId),
        eq(evenements.archive, false),
        ne(evenements.statut, "annule"),
        gte(evenements.date, aujourdhui),
      ),
    )
    .limit(1);
  if (!evenement) {
    return NextResponse.json({ error: "Événement introuvable." }, { status: 404 });
  }

  const [contactCree] = await db
    .insert(contacts)
    .values({
      nom: validation.donnees.contact.nom,
      email: validation.donnees.contact.email || null,
      telephone: validation.donnees.contact.telephone || null,
      accepteEmails: validation.donnees.contact.accepteEmails ?? false,
      dateConsentement: validation.donnees.contact.accepteEmails ? new Date() : null,
    })
    .returning({ id: contacts.id });

  const [billet] = await db
    .insert(billets)
    .values({
      evenementId: evenement.id,
      contactId: contactCree.id,
      prix: "0",
      source: "vitrine",
    })
    .returning({ id: billets.id });

  return NextResponse.json({ id: billet.id }, { status: 201 });
}
