import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { forumFilsCommunaute, forumMessagesCommunaute } from "@/db/schema";
import {
  obtenirSessionCommunaute,
  verifierSessionCommunaute,
} from "@/lib/communaute-auth";
import { filCommunauteSchema, validerCorps } from "@/lib/validation";

// Liste publique des fils de discussion générale, triés par activité.
// Les fils liés à une contribution ne sont pas listés ici : on y accède
// depuis la fiche de la contribution (un fil par contribution).
export async function GET() {
  const liste = await db
    .select()
    .from(forumFilsCommunaute)
    .where(eq(forumFilsCommunaute.type, "general"))
    .orderBy(desc(forumFilsCommunaute.dernierMessageLe));
  return NextResponse.json(liste);
}

// Crée un fil de discussion générale avec son premier message.
export async function POST(request: NextRequest) {
  const refus = verifierSessionCommunaute(request);
  if (refus) return refus;
  const session = obtenirSessionCommunaute(request)!;

  const validation = validerCorps(filCommunauteSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const [fil] = await db
    .insert(forumFilsCommunaute)
    .values({
      type: "general",
      contributeurId: session.contributeurId,
      titre: validation.donnees.titre,
    })
    .returning();

  await db.insert(forumMessagesCommunaute).values({
    filId: fil.id,
    contributeurId: session.contributeurId,
    contenu: validation.donnees.message,
  });

  return NextResponse.json(fil, { status: 201 });
}
