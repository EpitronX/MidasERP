import { eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { modules } from "@/db/schema";
import { verifierDroit } from "@/lib/autorisation";

// Fiche produit publique : uniquement un module approuvé, sinon 404 (même
// comportement qu'une option de vitrine non activée : pas de simple
// masquage côté interface, l'API elle-même refuse).
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  const refus = verifierDroit(request, "modules", "lecture");
  if (refus) return refus;

  const { slug } = await params;

  let module_: typeof modules.$inferSelect | undefined;
  try {
    [module_] = await db
      .select()
      .from(modules)
      .where(eq(modules.slug, slug))
      .limit(1);
  } catch {
    return NextResponse.json(
      { error: "Erreur lors de la lecture du module" },
      { status: 500 },
    );
  }

  if (!module_ || module_.statut !== "approuve") {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(module_);
}
