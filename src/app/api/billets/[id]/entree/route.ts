import { NextRequest, NextResponse } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { billets } from "@/db/schema-metier";
import { obtenirSession, estAutorise, type Role } from "@/lib/autorisation";

// Contrôle d'entrée par scan QR (accès mobile) : un billet ne se marque
// comme scanné qu'une seule fois, jamais écrasé par un second scan.
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = obtenirSession(request);
  if (!session) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }
  if (!estAutorise(session.role as Role, "billets", "ecriture")) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 403 });
  }

  const { id } = await params;

  // Marquage atomique : seule la première requête (scanne_le encore NULL) gagne.
  const [maj] = await db
    .update(billets)
    .set({ scanneLe: new Date(), scannePar: session.userId })
    .where(and(eq(billets.id, id), isNull(billets.scanneLe)))
    .returning();

  if (maj) {
    return NextResponse.json({ dejaScanne: false, scanneLe: maj.scanneLe });
  }

  // Aucun update : soit le billet n'existe pas, soit il a déjà été scanné.
  const [billet] = await db
    .select()
    .from(billets)
    .where(eq(billets.id, id))
    .limit(1);

  if (!billet) {
    return NextResponse.json({ error: "Billet introuvable" }, { status: 404 });
  }

  if (billet.scanneLe) {
    return NextResponse.json(
      { dejaScanne: true, scanneLe: billet.scanneLe },
      { status: 200 },
    );
  }

  // Cas de bord (état inattendu) : pas scanné mais l'update n'a rien retourné.
  return NextResponse.json({ error: "Billet introuvable" }, { status: 404 });
}
