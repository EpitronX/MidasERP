import { NextRequest, NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { messagesTicket, tickets } from "@/db/schema";
import { verifierDroit } from "@/lib/autorisation";
import { refuserSiCleInterneInvalide } from "@/lib/cle-interne";
import { ticketMajSchema, validerCorps } from "@/lib/validation";
import { idSchema } from "@/lib/validation";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const clientId = request.nextUrl.searchParams.get("clientId");

  // Validation UUID pour éviter 500 (IDOR trans-locataire)
  if (!idSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Identifiant invalide" }, { status: 400 });
  }

  // Appel conteneur client (D13) : doit porter sur son propre ticket + clé S2S.
  // Appel interface centrale : authentifié par session à la place.
  if (clientId) {
    // Vérification clé interne S2S EN PREMIER (avant tout accès DB)
    const refus = refuserSiCleInterneInvalide(request, "SAV_S2S_CLE_INTERNE");
    if (refus) return refus;

    if (!idSchema.safeParse(clientId).success) {
      return NextResponse.json({ error: "Identifiant client invalide" }, { status: 400 });
    }

    const [ticket] = await db
      .select()
      .from(tickets)
      .where(eq(tickets.id, id))
      .limit(1);
    if (!ticket) {
      return NextResponse.json({ error: "Introuvable" }, { status: 404 });
    }

    if (ticket.clientId !== clientId) {
      return NextResponse.json({ error: "Non autorisé" }, { status: 403 });
    }

    const messages = await db
      .select()
      .from(messagesTicket)
      .where(eq(messagesTicket.ticketId, id))
      .orderBy(asc(messagesTicket.createdAt));

    return NextResponse.json({ ...ticket, messages });
  } else {
    const refus = verifierDroit(request, "tickets", "lecture");
    if (refus) return refus;

    const [ticket] = await db
      .select()
      .from(tickets)
      .where(eq(tickets.id, id))
      .limit(1);
    if (!ticket) {
      return NextResponse.json({ error: "Introuvable" }, { status: 404 });
    }

    const messages = await db
      .select()
      .from(messagesTicket)
      .where(eq(messagesTicket.ticketId, id))
      .orderBy(asc(messagesTicket.createdAt));

    return NextResponse.json({ ...ticket, messages });
  }
}

// Changement de statut/priorité : réservé à l'équipe MIDAS (interface
// centrale), jamais au client — un client ne clôt pas lui-même son ticket,
// il échange seulement des messages (POST .../messages).
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "tickets", "ecriture");
  if (refus) return refus;

  const { id } = await params;
  const validation = validerCorps(ticketMajSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const d = validation.donnees;
  if (d.statut === undefined && d.priorite === undefined) {
    return NextResponse.json({ error: "Rien à mettre à jour" }, { status: 400 });
  }

  if (!idSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Identifiant invalide" }, { status: 400 });
  }

  const [mis_a_jour] = await db
    .update(tickets)
    .set({
      ...(d.statut !== undefined ? { statut: d.statut } : {}),
      ...(d.priorite !== undefined ? { priorite: d.priorite } : {}),
    })
    .where(eq(tickets.id, id))
    .returning();

  if (!mis_a_jour) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(mis_a_jour);
}
