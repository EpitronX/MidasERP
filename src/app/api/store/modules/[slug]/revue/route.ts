import { eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { modules } from "@/db/schema";
import { verifierDroit } from "@/lib/autorisation";
import { lireCorps, revueModuleSchema, validerCorps } from "@/lib/validation";

// Approbation ou rejet d'un module soumis du store, identifie par son slug.
// Seul statut est mis a jour sur la table modules : commentaireRevue est une
// colonne de modulesVersions et versionGuidelineAcceptee n'est pas un champ
// de revueModuleSchema (cf. src/db/schema.ts et src/lib/validation.ts).
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  const refus = verifierDroit(request, "modules", "ecriture");
  if (refus) {
    return refus;
  }

  const { slug } = await params;

  const lecture = await lireCorps(request);
  if (!lecture.ok) {
    return NextResponse.json(
      { error: lecture.erreur },
      { status: lecture.statut },
    );
  }
  const validation = validerCorps(revueModuleSchema, lecture.corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }
  const donnees = validation.donnees;

  const [module_] = await db
    .select()
    .from(modules)
    .where(eq(modules.slug, slug))
    .limit(1);

  if (!module_) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  const [moduleMisAJour] = await db
    .update(modules)
    .set({ statut: donnees.statut })
    .where(eq(modules.id, module_.id))
    .returning();

  if (!moduleMisAJour) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(moduleMisAJour);
}
