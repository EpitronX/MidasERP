import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { questionsQuestionnaire } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { questionQuestionnaireSchema, validerCorps } from "@/lib/validation";
import { estViolationContrainteFk } from "@/lib/api";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; qid: string }> },
) {
  const refus = verifierDroit(request, "questionnaires", "ecriture");
  if (refus) return refus;

  const { id, qid } = await params;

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
    .where(
      and(
        eq(questionsQuestionnaire.id, qid),
        eq(questionsQuestionnaire.questionnaireId, id),
      ),
    )
    .returning();

  if (!mis_a_jour) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(mis_a_jour);
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; qid: string }> },
) {
  const refus = await verifierDroit(request, "questionnaires", "suppression");
  if (refus) return refus;

  const { id, qid } = await params;

  try {
    const [supprime] = await db
      .delete(questionsQuestionnaire)
      .where(
        and(
          eq(questionsQuestionnaire.id, qid),
          eq(questionsQuestionnaire.questionnaireId, id),
        ),
      )
      .returning({ id: questionsQuestionnaire.id });

    if (!supprime) {
      return NextResponse.json({ error: "Introuvable" }, { status: 404 });
    }

    return new NextResponse(null, { status: 204 });
  } catch (erreur) {
    if (estViolationContrainteFk(erreur)) {
      return NextResponse.json(
        {
          error:
            "Suppression impossible : cet élément est lié à d'autres données.",
        },
        { status: 409 },
      );
    }
    throw erreur;
  }
}
