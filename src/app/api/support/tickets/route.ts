import { NextRequest, NextResponse } from "next/server";
import { verifierDroit } from "@/lib/autorisation";
import {
  creerMonTicket,
  listerMesTickets,
  obtenirMonQuotaSav,
} from "@/lib/sav-registre";
import { lireCorps, ticketSchema, validerCorps } from "@/lib/validation";
import { notifierGroupesWhatsapp } from "@/lib/whatsapp";

// Proxy conteneur client -> registre central (REGISTRE_URL/CLIENT_ID,
// D13) : authentifie l'utilisateur local, puis relaie au registre sans
// exposer clientId/REGISTRE_URL au navigateur.
export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "tickets", "lecture");
  if (refus) return refus;

  const [tickets, quota] = await Promise.all([
    listerMesTickets(),
    obtenirMonQuotaSav(),
  ]);

  if (tickets === undefined) {
    return NextResponse.json(
      { error: "Registre central injoignable ou non configuré." },
      { status: 503 },
    );
  }

  return NextResponse.json({ tickets, quota: quota ?? null });
}

export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "tickets", "ecriture");
  if (refus) return refus;

  const lecture = await lireCorps(request);
  if (!lecture.ok) {
    return NextResponse.json({ error: lecture.erreur }, { status: lecture.statut });
  }

  const validation = validerCorps(
    ticketSchema.omit({ clientId: true }),
    lecture.corps,
  );
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const cree = await creerMonTicket(validation.donnees);

  if (cree === undefined) {
    return NextResponse.json(
      { error: "Registre central injoignable ou non configuré." },
      { status: 503 },
    );
  }

  notifierGroupesWhatsapp(
    "ticket_support_ouvert",
    `Nouveau ticket support ouvert : ${validation.donnees.sujet}`,
  ).catch((erreur) => console.error("Notification WhatsApp échouée", erreur));

  return NextResponse.json(cree, { status: 201 });
}
