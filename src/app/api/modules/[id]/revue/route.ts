import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { modules, modulesVersions } from "@/db/schema";
import { verifierDroit, obtenirSession } from "@/lib/autorisation";
import { revueModuleSchema, validerCorps } from "@/lib/validation";

// Décision de revue (administrateur du registre central) sur la dernière
// version soumise d'un module : seule une approbation fait passer le
// module en catalogue public (GET /api/store/modules).
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "modules", "ecriture");
  if (refus) return refus;

  const { id } = await params;
  const session = obtenirSession(request);

  const validation = validerCorps(revueModuleSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }
  const donnees = validation.donnees;

  const [derniereVersion] = await db
    .select({ id: modulesVersions.id })
    .from(modulesVersions)
    .where(and(eq(modulesVersions.moduleId, id), eq(modulesVersions.statut, "en_revue")))
    .orderBy(desc(modulesVersions.soumisLe))
    .limit(1);

  if (!derniereVersion) {
    return NextResponse.json(
      { error: "Aucune version de ce module n'est en attente de revue." },
      { status: 404 },
    );
  }

  const maintenant = new Date();

  await db
    .update(modulesVersions)
    .set({
      statut: donnees.statut,
      commentaireRevue: donnees.commentaireRevue ?? null,
      revuPar: session?.userId,
      revuLe: maintenant,
    })
    .where(eq(modulesVersions.id, derniereVersion.id));

  const [module_] = await db
    .update(modules)
    .set({
      statut: donnees.statut,
      valideLe: donnees.statut === "approuve" ? maintenant : null,
    })
    .where(eq(modules.id, id))
    .returning();

  if (!module_) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(module_);
}
