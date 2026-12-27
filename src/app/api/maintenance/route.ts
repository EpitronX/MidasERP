import { NextRequest, NextResponse } from "next/server";
import { and, gt, isNull } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { maintenancesPlanifiees } from "@/db/schema-metier";
import { obtenirSession, verifierDroit } from "@/lib/autorisation";
import { validerCorps } from "@/lib/validation";

const planifierSchema = z.object({
  debutPrevuLe: z.string().datetime({ offset: true }),
  message: z.string().trim().min(1, "Le message est requis").max(500),
});

// Lecture ouverte à tout utilisateur connecté (le bandeau de maintenance
// est une alerte, pas une donnée métier à restreindre par rôle) : seules
// les annonces à venir et non annulées, les plus proches d'abord.
export async function GET(request: NextRequest) {
  const session = obtenirSession(request);
  if (!session) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }

  const liste = await db
    .select()
    .from(maintenancesPlanifiees)
    .where(
      and(
        gt(maintenancesPlanifiees.debutPrevuLe, new Date()),
        isNull(maintenancesPlanifiees.annuleeLe),
      ),
    )
    .orderBy(maintenancesPlanifiees.debutPrevuLe);

  return NextResponse.json({ annonces: liste });
}

export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "maintenancesPlanifiees", "ecriture");
  if (refus) return refus;

  const session = obtenirSession(request)!;
  const validation = validerCorps(planifierSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const [annonce] = await db
    .insert(maintenancesPlanifiees)
    .values({
      debutPrevuLe: new Date(validation.donnees.debutPrevuLe),
      message: validation.donnees.message,
      creeParId: session.userId,
    })
    .returning();

  return NextResponse.json(annonce, { status: 201 });
}
