import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { tickets, messagesTicket } from "@/db/schema";
import { verifierDroit } from "@/lib/autorisation";
import { messageTicketSchema, validerCorps } from "@/lib/validation";

// POST : un message de conversation, posté soit par le conteneur client
// (clientId dans le corps, prouvant qu'il a bien ce ticket), soit par
// l'interface centrale (session administrateur/gestionnaire, auteur
// "editeur"). Jamais les deux à la fois.
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  const validation = validerCorps(messageTicketSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }
  const d = validation.donnees;

  const [ticket] = await db
    .select({ id: tickets.id, clientId: tickets.clientId, statut: tickets.statut })
    .from(tickets)
    .where(eq(tickets.id, id))
    .limit(1);
  if (!ticket) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  let auteur: "client" | "editeur";
  let auteurNom: string | null;

  if (d.clientId) {
    if (ticket.clientId !== d.clientId) {
      return NextResponse.json({ error: "Non autorisé" }, { status: 403 });
    }
    auteur = "client";
    auteurNom = d.auteurNom ?? null;
  } else {
    const refus = verifierDroit(request, "tickets", "ecriture");
    if (refus) return refus;
    auteur = "editeur";
    auteurNom = d.auteurNom ?? "MIDAS";
  }

  const [cree] = await db
    .insert(messagesTicket)
    .values({ ticketId: id, auteur, auteurNom, contenu: d.contenu })
    .returning();

  // Un ticket fermé/résolu qui reçoit un nouveau message (relance client
  // ou réponse éditeur) repasse "en cours" : évite qu'un échange continue
  // de s'afficher comme clos.
  if (ticket.statut === "resolu" || ticket.statut === "ferme") {
    await db.update(tickets).set({ statut: "en_cours" }).where(eq(tickets.id, id));
  }

  return NextResponse.json(cree, { status: 201 });
}
