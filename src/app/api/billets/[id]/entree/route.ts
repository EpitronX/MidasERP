import { and, eq, isNull } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { billets } from "@/db/schema-metier";
import { estAutorise, obtenirSession, type Role } from "@/lib/autorisation";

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

  try {
    const [maj] = await db
      .update(billets)
      .set({ scanneLe: new Date(), scannePar: session.userId })
      .where(and(eq(billets.id, id), isNull(billets.scanneLe)))
      .returning({ id: billets.id });

    if (maj) {
      return NextResponse.json({
        dejaScanne: false,
        scanneLe: new Date(),
      });
    }

    const [billet] = await db
      .select()
      .from(billets)
      .where(eq(billets.id, id))
      .limit(1);

    if (!billet) {
      return NextResponse.json({ error: "Introuvable" }, { status: 404 });
    }

    if (billet.scanneLe) {
      return NextResponse.json(
        { dejaScanne: true, scanneLe: billet.scanneLe },
        { status: 200 },
      );
    }

    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  } catch {
    return NextResponse.json(
      { error: "Erreur lors du scan du billet" },
      { status: 500 },
    );
  }
}
