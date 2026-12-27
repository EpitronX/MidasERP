import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { nouveautesVues } from "@/db/schema-metier";
import { obtenirSession } from "@/lib/autorisation";
import { NOUVEAUTES, derniereVersion } from "@/lib/nouveautes";

// Ouvert à tout rôle authentifié (widget discret dans la barre de
// navigation, pas de droit table-wide dédié : même logique que
// /api/moi/evenements pour le rôle artiste).
export async function GET(request: NextRequest) {
  const session = obtenirSession(request);
  if (!session) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }

  const [ligne] = await db
    .select({ derniereVersionVue: nouveautesVues.derniereVersionVue })
    .from(nouveautesVues)
    .where(eq(nouveautesVues.utilisateurId, session.userId))
    .limit(1);

  return NextResponse.json({
    entrees: NOUVEAUTES,
    nonLues: (ligne?.derniereVersionVue ?? null) !== derniereVersion(),
  });
}

// Marque la version la plus récente comme vue pour l'utilisateur connecté
// (ouverture du widget). Idempotent : un deuxième appel sur la même
// version ne fait que mettre à jour vuLe.
export async function POST(request: NextRequest) {
  const session = obtenirSession(request);
  if (!session) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }

  await db
    .insert(nouveautesVues)
    .values({
      utilisateurId: session.userId,
      derniereVersionVue: derniereVersion(),
    })
    .onConflictDoUpdate({
      target: nouveautesVues.utilisateurId,
      set: { derniereVersionVue: derniereVersion(), vuLe: new Date() },
    });

  return NextResponse.json({ ok: true });
}
