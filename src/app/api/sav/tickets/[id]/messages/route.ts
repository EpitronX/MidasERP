import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { tickets, messagesTicket } from "@/db/schema";
import { verifierDroit } from "@/lib/autorisation";
import { refuserSiCleInterneInvalide } from "@/lib/cle-interne";
import { messageTicketSchema, validerCorps } from "@/lib/validation";
import { idSchema } from "@/lib/validation";

// POST : un message de conversation, posté soit par le conteneur client
// (clientId dans le corps + clé interne S2S, prouvant qu'il a bien ce
// ticket), soit par l'interface centrale (session administrateur/gestionnaire/editeur,
// auteur "editeur"). Jamais les deux à la fois.
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  // Validation UUID pour éviter 500 (IDOR trans-locataire)
  if (!idSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Identifiant invalide" }, { status: 400 });
  }

  const validation = validerCorps(messageTicketSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }
  const d = validation.donnees;

  let auteur: "client" | "editeur";
  let auteurNom: string | null;

  if (d.clientId) {
    // Appel conteneur client : vérification clé interne S2S EN PREMIER
    const refus = refuserSiCleInterneInvalide(request, "SAV_S2S_CLE_INTERNE");
    if (refus) return refus;

    if (!idSchema.safeParse(d.clientId).success) {
      return NextResponse.json({ error: "Identifiant client invalide" }, { status: 400 });
    }

    const [ticket] = await db
      .select({ id: tickets.id, clientId: tickets.clientId, statut: tickets.statut })
      .from(tickets)
      .where(eq(tickets.id, id))
      .limit(1);
    if (!ticket) {
      return NextResponse.json({ error: "Introuvable" }, { status: 404 });
    }

    if (ticket.clientId !== d.clientId) {
      return NextResponse.json({ error: "Non autorisé" }, { status: 403 });
    }
    auteur = "client";
    auteurNom = d.auteurNom ?? null;
  } else {
    // Appel interface centrale : session + RBAC (rôle editeur inclus)
    const refus = verifierDroit(request, "tickets", "ecriture");
    if (refus) return refus;

    const [ticket] = await db
      .select({ id: tickets.id, clientId: tickets.clientId, statut: tickets.statut })
      .from(tickets)
      .where(eq(tickets.id, id))
      .limit(1);
    if (!ticket) {
      return NextResponse.json({ error: "Introuvable" }, { status: 404 });
    }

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
  if (d.clientId) {
    // Pour l'appel client, on a déjà chargé le ticket plus haut
    // Il faut le recharger ou utiliser une variable partagée
    // Simplification : on rechargera le statut si besoin
  }
  // Note: on ne peut pas accéder à `ticket` ici car il est dans les blocs if/else
  // Pour éviter la duplication, on recharge si le ticket était fermé/résolu
  const [ticketMaj] = await db
    .select({ statut: tickets.statut })
    .from(tickets)
    .where(eq(tickets.id, id))
    .limit(1);
  if (ticketMaj && (ticketMaj.statut === "resolu" || ticketMaj.statut === "ferme")) {
    await db.update(tickets).set({ statut: "en_cours" }).where(eq(tickets.id, id));
  }

  return NextResponse.json(cree, { status: 201 });
}
