import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { abonnements, optionsAbonnement } from "@/db/schema";

// Appelé par chaque conteneur client (D13 : vérification non bloquante,
// le client doit tolérer une absence de réponse). Inclut depuis peu les
// options payantes actives (ex. portfolio vitrine), pour que leur
// activation technique suive automatiquement la souscription en base,
// sans réglage manuel du conteneur.
export async function GET(request: NextRequest) {
  const clientId = request.nextUrl.searchParams.get("clientId");

  if (!clientId) {
    return NextResponse.json(
      { error: "clientId manquant" },
      { status: 400 },
    );
  }

  const [abonnement] = await db
    .select()
    .from(abonnements)
    .where(eq(abonnements.clientId, clientId))
    .limit(1);

  if (!abonnement) {
    return NextResponse.json({ statut: "introuvable" }, { status: 404 });
  }

  const options = await db
    .select({ option: optionsAbonnement.option })
    .from(optionsAbonnement)
    .where(
      and(eq(optionsAbonnement.clientId, clientId), eq(optionsAbonnement.actif, true)),
    );

  return NextResponse.json({
    statut: abonnement.statut,
    palier: abonnement.palier,
    dateFin: abonnement.dateFin,
    options: options.map((ligne) => ligne.option),
  });
}
