import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { modules } from "@/db/schema";
import { verifierDroit } from "@/lib/autorisation";

// Retire un module du catalogue public (ex. suite à un signalement fondé),
// sans supprimer ses données : réversible via le même endpoint une fois le
// module approuvé à nouveau.
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "modules", "ecriture");
  if (refus) return refus;

  const { id } = await params;

  const [module_] = await db
    .select({ statut: modules.statut })
    .from(modules)
    .where(eq(modules.id, id))
    .limit(1);
  if (!module_) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  const nouveauStatut = module_.statut === "suspendu" ? "approuve" : "suspendu";

  const [mis_a_jour] = await db
    .update(modules)
    .set({ statut: nouveauStatut })
    .where(eq(modules.id, id))
    .returning();

  return NextResponse.json(mis_a_jour);
}
