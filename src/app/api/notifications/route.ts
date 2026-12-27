import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { notifications } from "@/db/schema-metier";
import { obtenirSession } from "@/lib/autorisation";

// Centre de notifications in-app (cloche + compteur non lu) : les 30
// dernières notifications de l'utilisateur connecté, plus le nombre total
// non lu (utilisé pour le badge, y compris au-delà des 30 affichées).
export async function GET(request: NextRequest) {
  const session = obtenirSession(request);
  if (!session) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }

  const [liste, [{ nonLues }]] = await Promise.all([
    db
      .select()
      .from(notifications)
      .where(eq(notifications.utilisateurId, session.userId))
      .orderBy(desc(notifications.createdAt))
      .limit(30),
    db
      .select({ nonLues: sql<number>`count(*)::int` })
      .from(notifications)
      .where(
        and(
          eq(notifications.utilisateurId, session.userId),
          eq(notifications.lu, false),
        ),
      ),
  ]);

  return NextResponse.json({ notifications: liste, nonLues });
}
