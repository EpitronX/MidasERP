import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { modules } from "@/db/schema";

// Fiche produit publique : uniquement un module approuvé, sinon 404 (même
// comportement qu'une option de vitrine non activée : pas de simple
// masquage côté interface, l'API elle-même refuse).
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;

  const [module_] = await db
    .select()
    .from(modules)
    .where(eq(modules.slug, slug))
    .limit(1);

  if (!module_ || module_.statut !== "approuve") {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(module_);
}
