import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import {
  questionnaires,
  questionnaireQuestions,
  questionnaireReponses,
  questionnaireReponseValeurs,
} from "@/db/schema-metier";
import { obtenirSession, verifierDroit } from "@/lib/autorisation";
import { questionnaireReponseSchema, validerCorps } from "@/lib/validation";

// Liste des réponses individuelles (pas les statistiques agrégées, voir
// /statistiques) : réservée au rôle pilotage.
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "questionnaires", "pilotage");
  if (refus) return refus;

  const { id } = await params;
  const liste = await db
    .select()
    .from(questionnaireReponses)
    .where(eq(questionnaireReponses.questionnaireId, id));

  return NextResponse.json(liste);
}

// Soumission d'une réponse : ouverte à tout utilisateur connecté (pas de
// droit de table dédié), le seul garde-fou étant que le questionnaire soit
// publié.
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = obtenirSession(request);
  if (!session) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }

  const { id } = await params;

  const [questionnaire] = await db
    .select()
    .from(questionnaires)
    .where(eq(questionnaires.id, id))
    .limit(1);

  if (!questionnaire) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  if (questionnaire.statut !== "publie") {
    return NextResponse.json(
      { error: "Ce questionnaire n'accepte pas de réponses actuellement." },
      { status: 409 },
    );
  }

  const validation = validerCorps(
    questionnaireReponseSchema,
    await request.json(),
  );
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const questions = await db
    .select({ id: questionnaireQuestions.id, obligatoire: questionnaireQuestions.obligatoire })
    .from(questionnaireQuestions)
    .where(eq(questionnaireQuestions.questionnaireId, id));

  const valeursParQuestion = new Map(
    validation.donnees.valeurs.map((v) => [v.questionId, v.valeur]),
  );
  const manquante = questions.some(
    (q) =>
      q.obligatoire &&
      !(valeursParQuestion.get(q.id) ?? "").trim(),
  );
  if (manquante) {
    return NextResponse.json(
      { error: "Une ou plusieurs questions obligatoires sont sans réponse." },
      { status: 400 },
    );
  }

  const [reponse] = await db
    .insert(questionnaireReponses)
    .values({ questionnaireId: id, utilisateurId: session.userId })
    .returning();

  const valeursAInserer = validation.donnees.valeurs.filter(
    (v) => v.valeur !== undefined && v.valeur !== null && v.valeur !== "",
  );
  if (valeursAInserer.length > 0) {
    await db.insert(questionnaireReponseValeurs).values(
      valeursAInserer.map((v) => ({
        reponseId: reponse.id,
        questionId: v.questionId,
        valeur: v.valeur ?? null,
      })),
    );
  }

  return NextResponse.json(reponse, { status: 201 });
}
