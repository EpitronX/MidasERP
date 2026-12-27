import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { campagnesProspection, messagesProspection } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { messageProspectionSchema, validerCorps } from "@/lib/validation";
import { calculerDateRelance } from "@/lib/prospection";
import { envoyerEmailProspection } from "@/lib/email-prospection";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "messagesProspection", "lecture");
  if (refus) return refus;

  const { id } = await params;
  const liste = await db
    .select()
    .from(messagesProspection)
    .where(eq(messagesProspection.campagneId, id));

  return NextResponse.json(liste);
}

// Ajoute un destinataire à la campagne. Pour l'e-mail (D1, sans
// contrainte de fenêtre côté plateforme), l'envoi initial part tout de
// suite depuis le connecteur configuré. Pour Instagram et WhatsApp (D2/D3),
// le premier message reste manuel (envoyé par l'utilisateur lui-même
// depuis l'app ou le téléphone) : cet appel enregistre seulement qu'il a
// été envoyé, pour démarrer le suivi et la relance.
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "messagesProspection", "ecriture");
  if (refus) return refus;

  const { id } = await params;

  const validation = validerCorps(messageProspectionSchema, {
    ...((await request.json()) as object),
    campagneId: id,
  });
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const [campagne] = await db
    .select()
    .from(campagnesProspection)
    .where(eq(campagnesProspection.id, id));
  if (!campagne) {
    return NextResponse.json({ error: "Campagne introuvable" }, { status: 404 });
  }

  if (campagne.canal === "email") {
    await envoyerEmailProspection(
      validation.donnees.destinataireIdentifiant,
      campagne.nom,
      campagne.modeleMessage,
    );
  }

  const maintenant = new Date();
  const [cree] = await db
    .insert(messagesProspection)
    .values({
      ...validation.donnees,
      statut: "envoye",
      dateEnvoi: maintenant,
      dateRelancePrevue: calculerDateRelance(
        maintenant,
        campagne.delaiRelanceJours,
      ),
    })
    .returning();

  return NextResponse.json(cree, { status: 201 });
}
