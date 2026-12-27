import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { webhooksAbonnements } from "@/db/schema-webhooks";
import { verifierDroit } from "@/lib/autorisation";
import { validerCorps, webhookAbonnementSchema } from "@/lib/validation";
import { genererSecretWebhook, sansSecret } from "@/lib/webhooks";

// Abonnements aux webhooks sortants (Phase 1, P1.11), reserves a
// l'administrateur (voir MATRICE dans src/lib/autorisation.ts).
export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "webhooksAbonnements", "lecture");
  if (refus) return refus;

  const liste = await db.select().from(webhooksAbonnements);
  // Le secret ne quitte jamais le serveur apres sa creation.
  return NextResponse.json(liste.map((abonnement) => sansSecret(abonnement)));
}

export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "webhooksAbonnements", "ecriture");
  if (refus) return refus;

  const validation = validerCorps(webhookAbonnementSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const [cree] = await db
    .insert(webhooksAbonnements)
    .values({
      url: validation.donnees.url,
      evenements: validation.donnees.evenements,
      actif: validation.donnees.actif ?? true,
      secret: genererSecretWebhook(),
    })
    .returning();

  // Seule reponse ou le secret est renvoye en clair : a copier tout de
  // suite cote client (rotation = supprimer puis recreer l'abonnement).
  return NextResponse.json(cree, { status: 201 });
}
