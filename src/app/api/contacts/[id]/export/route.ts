import { desc, eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import {
  adherents,
  billets,
  consentements,
  contacts,
  echanges,
} from "@/db/schema-metier";
import { obtenirSession, verifierDroit } from "@/lib/autorisation";
import { accesAutorise } from "@/lib/rls";

/**
 * Export de portabilité (article 20 RGPD) : toutes les données liées à un
 * contact, en JSON, pour remise à la personne concernée ou transfert vers
 * un autre système.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "contacts", "lecture");
  if (refus) return refus;

  const { id } = await params;

  const [contact] = await db.select().from(contacts).where(eq(contacts.id, id));
  if (!contact) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  const session = obtenirSession(request);
  if (!accesAutorise(session, contact.responsableId)) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 403 });
  }

  const [
    adhesions,
    historiqueConsentements,
    historiqueEchanges,
    historiqueBillets,
  ] = await Promise.all([
    db.select().from(adherents).where(eq(adherents.contactId, id)),
    db
      .select()
      .from(consentements)
      .where(eq(consentements.contactId, id))
      .orderBy(desc(consentements.date)),
    db
      .select()
      .from(echanges)
      .where(eq(echanges.contactId, id))
      .orderBy(desc(echanges.date)),
    db.select().from(billets).where(eq(billets.contactId, id)),
  ]);

  return NextResponse.json({
    contact,
    adhesions,
    consentements: historiqueConsentements,
    echanges: historiqueEchanges,
    billets: historiqueBillets,
  });
}
