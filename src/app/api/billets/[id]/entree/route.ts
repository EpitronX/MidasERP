import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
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

  const [billet] = await db.select().from(billets).where(eq(billets.id, id)).limit(1);
  if (!billet) {
    return NextResponse.json({ error: "Billet introuvable" }, { status: 404 });
  }

  if (billet.scanneLe) {
    return NextResponse.json(
      { dejaScanne: true, scanneLe: billet.scanneLe },
      { status: 200 },
    );
  }

  const [maj] = await db
    .update(billets)
    .set({ scanneLe: new Date(), scannePar: session.userId })
    .where(eq(billets.id, id))
    .returning();

  return NextResponse.json({ dejaScanne: false, scanneLe: maj.scanneLe });
}
