import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { questionsQuestionnaire } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { questionQuestionnaireSchema, validerCorps } from "@/lib/validation";
import { supprimerParId } from "@/lib/api";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ qid: string }> },
) {
  const refus = verifierDroit(request, "questionnaires", "ecriture");
  if (refus) return refus;

  const { qid } = await params;

  const validation = validerCorps(
    questionQuestionnaireSchema,
    await request.json(),
  );
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const [mis_a_jour] = await db
    .update(questionsQuestionnaire)
    .set({
      type: validation.donnees.type,
      libelle: validation.donnees.libelle,
      obligatoire: validation.donnees.obligatoire ?? false,
      ordre: validation.donnees.ordre,
      options: validation.donnees.options || null,
    })
    .where(eq(questionsQuestionnaire.id, qid))
    .returning();

  if (!mis_a_jour) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(mis_a_jour);
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ qid: string }> },
) {
  const { qid } = await params;
  return supprimerParId(request, "questionnaires", questionsQuestionnaire, qid);
}
