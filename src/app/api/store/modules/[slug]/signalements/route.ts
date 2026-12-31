import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { modules, modulesSignalements } from "@/db/schema";
import {
  lireCorps,
  signalementModuleSchema,
  validerCorps,
} from "@/lib/validation";

// Signaler un module publié : public, pas de session requise (n'importe
// quel visiteur du store doit pouvoir signaler un module problématique).
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;

  const [module_] = await db
    .select({ id: modules.id })
    .from(modules)
    .where(eq(modules.slug, slug))
    .limit(1);
  if (!module_) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  const lecture = await lireCorps(request);
  if (!lecture.ok) {
    return NextResponse.json(
      { error: lecture.erreur },
      { status: lecture.statut },
    );
  }

  const validation = validerCorps(signalementModuleSchema, lecture.corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }
  const donnees = validation.donnees;

  const [signalement] = await db
    .insert(modulesSignalements)
    .values({
      moduleId: module_.id,
      emailSignalant: donnees.emailSignalant || null,
      motif: donnees.motif,
      description: donnees.description ?? null,
    })
    .returning();

  return NextResponse.json(signalement, { status: 201 });
}
