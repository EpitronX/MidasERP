import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { notifications } from "@/db/schema-metier";
import { obtenirSession } from "@/lib/autorisation";

// Marque une notification comme lue. Un utilisateur ne peut marquer que
// ses propres notifications (filtre utilisateurId en plus de l'id).
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = obtenirSession(request);
  if (!session) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }

  const { id } = await params;

  await db
    .update(notifications)
    .set({ lu: true })
    .where(
      and(eq(notifications.id, id), eq(notifications.utilisateurId, session.userId)),
    );

  return NextResponse.json({ ok: true });
}
