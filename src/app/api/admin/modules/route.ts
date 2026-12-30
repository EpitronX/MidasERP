import { desc } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { modules } from "@/db/schema";
import { verifierDroit } from "@/lib/autorisation";

// Vue admin des modules (registre central) : tous les modules, tous
// statuts, triés par date de soumission décroissante — pour la file de
// modération sans filtre de statut.
export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "modules", "lecture");
  if (refus) return refus;

  const liste = await db
    .select({
      id: modules.id,
      slug: modules.slug,
      nom: modules.nom,
      statut: modules.statut,
      soumisLe: modules.soumisLe,
      valideLe: modules.valideLe,
    })
    .from(modules)
    .orderBy(desc(modules.soumisLe));

  return NextResponse.json(liste);
}
