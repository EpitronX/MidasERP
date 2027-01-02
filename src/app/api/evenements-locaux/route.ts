import { NextRequest, NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { evenementsLocauxReference } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { evenementLocalSchema, validerCorps } from "@/lib/validation";

// Référentiel entretenu manuellement par l'équipe (pas d'appel à une API
// externe en temps réel) : voir le commentaire sur evenementsLocauxReference
// dans src/db/schema-metier.ts. Le filtrage par proximité de date se fait
// côté client (voir alerte-evenement-local.tsx), cette route renvoie la
// liste complète.
export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "evenementsLocaux", "lecture");
  if (refus) return refus;

  const liste = await db
    .select()
    .from(evenementsLocauxReference)
    .orderBy(desc(evenementsLocauxReference.dateDebut));

  return NextResponse.json(liste);
}

export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "evenementsLocaux", "ecriture");
  if (refus) return refus;

  const validation = validerCorps(evenementLocalSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const d = validation.donnees;
  const [cree] = await db
    .insert(evenementsLocauxReference)
    .values({
      nom: d.nom,
      ville: d.ville,
      dateDebut: d.dateDebut,
      dateFin: d.dateFin,
      source: d.source ?? null,
    })
    .returning();

  return NextResponse.json(cree, { status: 201 });
}
