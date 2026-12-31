import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { clients, messagesTicket, tickets } from "@/db/schema";
import { verifierDroit } from "@/lib/autorisation";
import { refuserSiCleInterneInvalide } from "@/lib/cle-interne";
import { obtenirQuotaSav } from "@/lib/sav-quota";
import { ticketSchema, validerCorps } from "@/lib/validation";

// GET : deux appelants possibles.
// - Un conteneur client (D13, appel serveur à serveur comme
//   /api/licence/verifier) : ?clientId=... obligatoire + en-tête
//   x-cle-interne (SAV_S2S_CLE_INTERNE), ne voit que ses propres tickets.
// - L'interface du registre central (page /sav, équipe MIDAS) : pas de
//   clientId, authentifiée par session (rôle editeur/administrateur/gestionnaire),
//   voit tous les clients.
export async function GET(request: NextRequest) {
  const clientId = request.nextUrl.searchParams.get("clientId");

  if (clientId) {
    // Appel conteneur client : vérification clé interne S2S (timing-safe)
    const refus = refuserSiCleInterneInvalide(request, "SAV_S2S_CLE_INTERNE");
    if (refus) return refus;

    // Validation UUID du clientId pour éviter 500 (IDOR trans-locataire)
    const { idSchema } = await import("@/lib/validation");
    if (!idSchema.safeParse(clientId).success) {
      return NextResponse.json({ error: "Identifiant client invalide" }, { status: 400 });
    }

    const liste = await db
      .select()
      .from(tickets)
      .where(eq(tickets.clientId, clientId))
      .orderBy(desc(tickets.createdAt));
    return NextResponse.json(liste);
  }

  // Appel interface centrale : session + RBAC (rôle editeur inclus)
  const refus = verifierDroit(request, "tickets", "lecture");
  if (refus) return refus;

  const liste = await db
    .select({
      id: tickets.id,
      clientId: tickets.clientId,
      clientNom: clients.nom,
      sujet: tickets.sujet,
      statut: tickets.statut,
      priorite: tickets.priorite,
      createdAt: tickets.createdAt,
    })
    .from(tickets)
    .innerJoin(clients, eq(clients.id, tickets.clientId))
    .orderBy(desc(tickets.createdAt));

  return NextResponse.json(liste);
}

// POST : conteneur client (clientId dans le corps) + clé interne S2S.
export async function POST(request: NextRequest) {
  // Vérification clé interne S2S en premier (fail-closed)
  const refus = refuserSiCleInterneInvalide(request, "SAV_S2S_CLE_INTERNE");
  if (refus) return refus;

  const validation = validerCorps(ticketSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }
  const d = validation.donnees;

  const [client] = await db
    .select({ id: clients.id })
    .from(clients)
    .where(eq(clients.id, d.clientId))
    .limit(1);
  if (!client) {
    return NextResponse.json({ error: "Client introuvable" }, { status: 404 });
  }

  const [cree] = await db
    .insert(tickets)
    .values({
      clientId: d.clientId,
      sujet: d.sujet,
      description: d.description ?? null,
      priorite: d.priorite ?? "normale",
    })
    .returning();

  if (d.description) {
    await db.insert(messagesTicket).values({
      ticketId: cree.id,
      auteur: "client",
      contenu: d.description,
    });
  }

  const quota = await obtenirQuotaSav(d.clientId);

  return NextResponse.json({ ...cree, quota }, { status: 201 });
}
