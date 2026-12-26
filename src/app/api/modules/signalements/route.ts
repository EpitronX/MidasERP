import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { modules, modulesSignalements } from "@/db/schema";
import { verifierDroit } from "@/lib/autorisation";

// File des signalements (administrateur du registre central uniquement).
export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "modules", "lecture");
  if (refus) return refus;

  const liste = await db
    .select({
      id: modulesSignalements.id,
      moduleId: modulesSignalements.moduleId,
      moduleNom: modules.nom,
      motif: modulesSignalements.motif,
      description: modulesSignalements.description,
      emailSignalant: modulesSignalements.emailSignalant,
      statut: modulesSignalements.statut,
      createdAt: modulesSignalements.createdAt,
    })
    .from(modulesSignalements)
    .innerJoin(modules, eq(modules.id, modulesSignalements.moduleId))
    .orderBy(desc(modulesSignalements.createdAt));

  return NextResponse.json(liste);
}
