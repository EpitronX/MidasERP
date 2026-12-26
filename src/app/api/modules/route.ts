import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { auteursModules, modules } from "@/db/schema";
import { verifierDroit } from "@/lib/autorisation";

// Vue interne (administrateur du registre central) : tous les modules,
// quel que soit leur statut, avec l'auteur — pour la file de modération.
export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "modules", "lecture");
  if (refus) return refus;

  const liste = await db
    .select({
      id: modules.id,
      nom: modules.nom,
      slug: modules.slug,
      statut: modules.statut,
      prixMensuelCentimes: modules.prixMensuelCentimes,
      soumisLe: modules.soumisLe,
      auteurNom: auteursModules.nom,
      auteurEmail: auteursModules.email,
    })
    .from(modules)
    .leftJoin(auteursModules, eq(auteursModules.id, modules.auteurId))
    .orderBy(desc(modules.createdAt));

  return NextResponse.json(liste);
}
