import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { abonnementsModules, modules } from "@/db/schema";

// Appelé par le conteneur d'un client (même principe que
// /api/store/modules/[slug]/executer et /api/licence/verifier, D13) :
// REGISTRE_URL + CLIENT_ID connus du conteneur, pas de session. Liste les
// modules réellement souscrits et toujours approuvés, pour que le
// conteneur sache lesquels proposer sans dupliquer le catalogue en local.
export async function GET(request: NextRequest) {
  const clientId = request.nextUrl.searchParams.get("clientId");

  if (!clientId) {
    return NextResponse.json({ error: "clientId manquant" }, { status: 400 });
  }

  const liste = await db
    .select({
      slug: modules.slug,
      nom: modules.nom,
      description: modules.description,
      categorie: modules.categorie,
    })
    .from(abonnementsModules)
    .innerJoin(modules, eq(abonnementsModules.moduleId, modules.id))
    .where(
      and(
        eq(abonnementsModules.clientId, clientId),
        eq(abonnementsModules.actif, true),
        eq(modules.statut, "approuve"),
      ),
    );

  return NextResponse.json(liste);
}
