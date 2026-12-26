import { NextRequest, NextResponse } from "next/server";
import { verifierDroit } from "@/lib/autorisation";
import { obtenirMonTicket } from "@/lib/sav-registre";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "tickets", "lecture");
  if (refus) return refus;

  const { id } = await params;
  const ticket = await obtenirMonTicket(id);

  if (ticket === undefined) {
    return NextResponse.json(
      { error: "Registre central injoignable, non configuré, ou ticket introuvable." },
      { status: 503 },
    );
  }

  return NextResponse.json(ticket);
}
