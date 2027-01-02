import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { connecteursProspection } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";

// Déconnexion d'un canal : efface le secret, conserve la ligne (comptePour
// l'historique), même principe que whatsappGroupes.actif = false plutôt
// qu'une suppression physique.
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ canal: string }> },
) {
  const refus = verifierDroit(request, "connecteursProspection", "suppression");
  if (refus) return refus;

  const { canal } = await params;

  const [mis_a_jour] = await db
    .update(connecteursProspection)
    .set({ connecte: false, secretChiffre: null, updatedAt: new Date() })
    .where(eq(connecteursProspection.canal, canal as "email" | "instagram" | "whatsapp"))
    .returning();

  if (!mis_a_jour) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
