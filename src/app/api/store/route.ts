import { desc, eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { modules } from "@/db/schema";
import { verifierDroit } from "@/lib/autorisation";

// Liste des modules approuvés du store (registre central). Accès réservé
// aux rôles disposant du droit de lecture sur la table modules (MATRICE,
// cf. src/lib/autorisation.ts) : la modération du store est réservée à
// l'administrateur. Pas de pagination pour l'instant (simple liste).
export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "modules", "lecture");
  if (refus) return refus;

  const liste = await db
    .select({
      id: modules.id,
      slug: modules.slug,
      nom: modules.nom,
      description: modules.description,
      categorie: modules.categorie,
      prixMensuelCentimes: modules.prixMensuelCentimes,
    })
    .from(modules)
    .where(eq(modules.statut, "approuve"))
    .orderBy(desc(modules.valideLe));

  return NextResponse.json(liste);
}
