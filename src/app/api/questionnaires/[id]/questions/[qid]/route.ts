import { and, eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { questionsQuestionnaire } from "@/db/schema-metier";
import { supprimerParId } from "@/lib/api";
import { verifierDroit } from "@/lib/autorisation";
import {
  idSchema,
  lireCorps,
  questionQuestionnaireSchema,
  validerCorps,
} from "@/lib/validation";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; qid: string }> },
) {
  const refus = verifierDroit(request, "questionnaires", "ecriture");
  if (refus) return refus;

  const { id, qid } = await params;

  const idValide = idSchema.safeParse(id);
  if (!idValide.success) {
    return NextResponse.json({ error: "Identifiant invalide" }, { status: 400 });
  }
  const qidValide = idSchema.safeParse(qid);
  if (!qidValide.success) {
    return NextResponse.json({ error: "Identifiant invalide" }, { status: 400 });
  }

  const lecture = await lireCorps(request);
  if (!lecture.ok) {
    return NextResponse.json({ error: lecture.erreur }, { status: lecture.statut });
  }

  const validation = validerCorps(
    questionQuestionnaireSchema,
    lecture.corps,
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

  const idValide = idSchema.safeParse(id);
  if (!idValide.success) {
    return NextResponse.json({ error: "Identifiant invalide" }, { status: 400 });
  }
  const qidValide = idSchema.safeParse(qid);
  if (!qidValide.success) {
    return NextResponse.json({ error: "Identifiant invalide" }, { status: 400 });
  }

  // Contrôle IDOR : s'assurer que la question appartient bien au questionnaire
  const [question] = await db
    .select({ id: questionsQuestionnaire.id })
    .from(questionsQuestionnaire)
    .where(
      and(
        eq(questionsQuestionnaire.id, qid),
        eq(questionsQuestionnaire.questionnaireId, id),
      ),
    );

  if (!question) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  // Suppression via helper (droits RBAC + gestion des contraintes FK)
  return supprimerParId(request, "questionnaires", questionsQuestionnaire, qid);
}
