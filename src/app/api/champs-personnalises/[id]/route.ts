import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { champsPersonnalisesDefinitions } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import {
  champPersonnaliseDefinitionMajSchema,
  validerCorps,
} from "@/lib/validation";

// Pas de DELETE : une définition se désactive (PATCH actif=false), elle ne
// se supprime jamais, pour que les valeurs déjà saisies dans le JSONB des
// entités restent exploitables (historique, export, audit).
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "champsPersonnalisesDefinitions", "ecriture");
  if (refus) return refus;

  const { id } = await params;

  const validation = validerCorps(
    champPersonnaliseDefinitionMajSchema,
    await request.json(),
  );
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const { entite, cle, type, options, libelle, obligatoire, ordre, actif } =
    validation.donnees;

  const [mis_a_jour] = await db
    .update(champsPersonnalisesDefinitions)
    .set({
      ...(entite !== undefined ? { entite } : {}),
      ...(cle !== undefined ? { cle } : {}),
      ...(libelle !== undefined ? { libelle } : {}),
      ...(type !== undefined ? { type } : {}),
      ...(options !== undefined ? { options } : {}),
      ...(obligatoire !== undefined ? { obligatoire } : {}),
      ...(ordre !== undefined ? { ordre } : {}),
      ...(actif !== undefined ? { actif } : {}),
    })
    .where(eq(champsPersonnalisesDefinitions.id, id))
    .returning();

  if (!mis_a_jour) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(mis_a_jour);
}
