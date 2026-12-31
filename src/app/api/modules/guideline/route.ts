import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { guidelineModules } from "@/db/schema";
import { verifierDroit } from "@/lib/autorisation";
import { lireCorps, validerCorps } from "@/lib/validation";

const guidelineSchema = z.object({
  version: z.string().trim().min(1, "La version est requise").max(50),
  contenu: z.string().trim().min(1, "Le contenu est requis").max(20000),
});

// Publie une nouvelle version de la charte : les modules déjà approuvés ne
// sont pas affectés rétroactivement, seules les futures soumissions
// devront accepter cette version (modules.versionGuidelineAcceptee).
export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "modules", "ecriture");
  if (refus) return refus;

  const lecture = await lireCorps(request);
  if (!lecture.ok) {
    return NextResponse.json({ error: lecture.erreur }, { status: lecture.statut });
  }

  const validation = validerCorps(guidelineSchema, lecture.corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const [charte] = await db.insert(guidelineModules).values(validation.donnees).returning();

  return NextResponse.json(charte, { status: 201 });
}
