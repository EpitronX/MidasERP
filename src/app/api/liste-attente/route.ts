import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { listeAttente } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { listeAttenteSchema, validerCorps } from "@/lib/validation";
import { genererJetonReclamation } from "@/lib/liste-attente";

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "listeAttente", "lecture");
  if (refus) return refus;

  const { searchParams } = new URL(request.url);
  const evenementId = searchParams.get("evenementId");

  const liste = evenementId
    ? await db
        .select()
        .from(listeAttente)
        .where(eq(listeAttente.evenementId, evenementId))
    : await db.select().from(listeAttente);

  return NextResponse.json(liste);
}

// Inscription à la liste d'attente d'un événement, dans l'ordre d'arrivée
// (createdAt) : voir la libération éclair sur annulation, POST
// /api/billets/[id]/annuler.
export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "listeAttente", "ecriture");
  if (refus) return refus;

  const validation = validerCorps(listeAttenteSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const d = validation.donnees;
  const [cree] = await db
    .insert(listeAttente)
    .values({
      evenementId: d.evenementId,
      contactId: d.contactId ?? null,
      nom: d.nom,
      email: d.email || null,
      telephone: d.telephone ?? null,
      jeton: genererJetonReclamation(),
    })
    .returning();

  return NextResponse.json(cree, { status: 201 });
}
