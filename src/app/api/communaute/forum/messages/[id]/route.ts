import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { forumMessagesCommunaute } from "@/db/schema";
import { verifierModerateur } from "@/lib/communaute-auth";
import { masquageMessageCommunauteSchema, validerCorps } from "@/lib/validation";

// Masquer/démasquer un message : réservé à un modérateur. Le message n'est
// jamais supprimé, seul son affichage change (voir contenuVisibleMessage).
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierModerateur(request);
  if (refus) return refus;

  const { id } = await params;
  const validation = validerCorps(
    masquageMessageCommunauteSchema,
    await request.json(),
  );
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const [miseAJour] = await db
    .update(forumMessagesCommunaute)
    .set({
      masque: validation.donnees.masque,
      masqueMotif: validation.donnees.masque
        ? validation.donnees.motif || null
        : null,
    })
    .where(eq(forumMessagesCommunaute.id, id))
    .returning();

  if (!miseAJour) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(miseAJour);
}
