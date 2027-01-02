import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { listeAttente, billets } from "@/db/schema-metier";
import { z } from "zod";
import { validerCorps } from "@/lib/validation";

const reclamationSchema = z.object({
  jeton: z.string().trim().min(1),
});

// Réclamation de place (Flash Seat Release), accessible sans session via
// le jeton à usage unique envoyé à la personne en liste d'attente (voir
// POST /api/billets/[id]/annuler et src/proxy.ts). Aucun prix n'est saisi
// ici : le billet créé reprend le tarif du billet annulé transmis par
// l'équipe, à défaut renseigné manuellement ensuite (voir écran Billets).
export async function POST(request: NextRequest) {
  const validation = validerCorps(reclamationSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const [ligne] = await db
    .select()
    .from(listeAttente)
    .where(eq(listeAttente.jeton, validation.donnees.jeton))
    .limit(1);

  if (!ligne) {
    return NextResponse.json({ error: "Lien invalide" }, { status: 404 });
  }
  if (ligne.placeAttribueeLe) {
    return NextResponse.json(
      { error: "Cette place a déjà été attribuée" },
      { status: 409 },
    );
  }
  if (!ligne.expireLe || ligne.expireLe.getTime() < Date.now()) {
    return NextResponse.json(
      { error: "Ce lien a expiré, la vague de libération est terminée" },
      { status: 410 },
    );
  }

  const [billetCree] = await db
    .insert(billets)
    .values({
      evenementId: ligne.evenementId,
      contactId: ligne.contactId ?? null,
      prix: "0",
      source: "liste_attente",
    })
    .returning();

  const [ligneMiseAJour] = await db
    .update(listeAttente)
    .set({ placeAttribueeLe: new Date(), billetId: billetCree.id })
    .where(eq(listeAttente.id, ligne.id))
    .returning();

  return NextResponse.json({
    ligne: ligneMiseAJour,
    billet: billetCree,
    message:
      "Place attribuée. Le tarif du billet devra être confirmé par l'équipe (voir écran Billets).",
  });
}
