import { NextRequest, NextResponse } from "next/server";
import { verifierDroit } from "@/lib/autorisation";
import { consulterMonTicket } from "@/lib/sav-registre";
import { idSchema } from "@/lib/validation";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "tickets", "lecture");
  if (refus) return refus;

  const { id } = await params;

  // Id non-uuid refusé avant tout appel registre (cohérent avec les autres
  // routes [id] métier) : pas de requête sortante sur un identifiant invalide.
  const idValide = idSchema.safeParse(id);
  if (!idValide.success) {
    return NextResponse.json({ error: "Identifiant invalide" }, { status: 400 });
  }

  // Lecture discriminée (D13) : le registre central distingue un ticket
  // réellement absent (404/403 central) d'un registre injoignable (timeout,
  // non configuré, 401 de session, 5xx). On propage cette distinction au
  // lieu d'un 404 systématique : 404 local seulement si le ticket est
  // introuvable, 503 sinon.
  const resultat = await consulterMonTicket(idValide.data);

  if (resultat.statut === "indisponible") {
    return NextResponse.json(
      { error: "service indisponible" },
      { status: 503 },
    );
  }

  if (resultat.statut === "introuvable") {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(resultat.ticket);
}
