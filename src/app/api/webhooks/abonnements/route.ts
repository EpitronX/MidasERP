import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { webhooksAbonnements } from "@/db/schema-webhooks";
import { verifierDroit } from "@/lib/autorisation";
import { validerCorps, webhookAbonnementSchema } from "@/lib/validation";
import { creerAvecAudit } from "@/lib/ecriture-auditee";
import { genererSecretWebhook } from "@/lib/webhooks";
import { sansSecret } from "@/lib/webhooks-sans-secret";

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "webhooksAbonnements", "lecture");
  if (refus) return refus;

  const liste = await db.select().from(webhooksAbonnements);
  // Le secret ne quitte jamais le serveur après sa création : seul un nouvel
  // abonnement (ou une rotation, à faire via DELETE + recréation) le révèle.
  return NextResponse.json(liste.map(sansSecret));
}

export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "webhooksAbonnements", "ecriture");
  if (refus) return refus;

  const validation = validerCorps(webhookAbonnementSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const secret = genererSecretWebhook();
  const cree = await creerAvecAudit(
    request,
    webhooksAbonnements,
    "webhooksAbonnements",
    {
      url: validation.donnees.url,
      evenements: validation.donnees.evenements,
      actif: validation.donnees.actif ?? true,
      secret,
    },
  );

  // Seule réponse où le secret est renvoyé en clair : à copier tout de
  // suite côté client (Ctrl+C), il ne sera plus jamais affiché.
  return NextResponse.json(cree, { status: 201 });
}
