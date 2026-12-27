import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { notifications } from "@/db/schema-metier";
import { obtenirSession } from "@/lib/autorisation";

export async function POST(request: NextRequest) {
  const session = obtenirSession(request);
  if (!session) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }

  await db
    .update(notifications)
    .set({ lu: true })
    .where(
      and(
        eq(notifications.utilisateurId, session.userId),
        eq(notifications.lu, false),
      ),
    );

  return NextResponse.json({ ok: true });
}
