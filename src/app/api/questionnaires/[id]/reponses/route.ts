import { NextRequest, NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  questionnaires,
  questionsQuestionnaire,
  reponsesQuestionnaire,
  reponsesValeurs,
} from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import {
  idSchema,
  lireCorps,
  reponseQuestionnaireSchema,
  validerCorps,
} from "@/lib/validation";

// Soumission publique (sans session, cf. src/proxy.ts) : n'accepte que les
// questionnaires publiés ET marqués accès public, pour qu'un questionnaire
// resté en brouillon ou interne ne soit jamais joignable en devinant son id.
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  // POST public (aucun contrôle d'autorisation ici) : l'id est validé AVANT
  // la requête DB, sinon un id non-uuid déclencherait une erreur PG 22P02 → 500.
  const idValide = idSchema.safeParse(id);
  if (!idValide.success) {
    return NextResponse.json({ error: "Identifiant invalide" }, { status: 400 });
  }

  const [questionnaire] = await db
    .select()
    .from(questionnaires)
    .where(eq(questionnaires.id, id));

  if (
    !questionnaire ||
    questionnaire.statut !== "publie" ||
    !questionnaire.accesPublic
  ) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  const lecture = await lireCorps(request);
  if (!lecture.ok) {
    return NextResponse.json({ error: lecture.erreur }, { status: lecture.statut });
  }
  const validation = validerCorps(reponseQuestionnaireSchema, lecture.corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const questions = await db
    .select()
    .from(questionsQuestionnaire)
    .where(eq(questionsQuestionnaire.questionnaireId, id))
    .orderBy(asc(questionsQuestionnaire.ordre));

  const { reponses } = validation.donnees;
  for (const question of questions) {
    const valeur = reponses[question.id];
    if (question.obligatoire && (valeur === undefined || valeur === "" || (Array.isArray(valeur) && valeur.length === 0))) {
      return NextResponse.json(
        { error: `La question "${question.libelle}" est obligatoire.` },
        { status: 400 },
      );
    }
  }

  const [reponse] = await db
    .insert(reponsesQuestionnaire)
    .values({
      questionnaireId: id,
      repondantNom: validation.donnees.repondantNom || null,
      repondantEmail: validation.donnees.repondantEmail || null,
    })
    .returning();

  const lignes = questions
    .map((question) => {
      const valeur = reponses[question.id];
      if (valeur === undefined || valeur === "") return null;
      return {
        reponseId: reponse.id,
        questionId: question.id,
        valeur: Array.isArray(valeur) ? valeur.join("\n") : valeur,
      };
    })
    .filter((ligne): ligne is NonNullable<typeof ligne> => ligne !== null);

  if (lignes.length > 0) {
    await db.insert(reponsesValeurs).values(lignes);
  }

  return NextResponse.json({ id: reponse.id }, { status: 201 });
}

// Lecture des réponses (admin/gestionnaire/mc/pilotage, cf. MATRICE) :
// utilisée par la page de statistiques et un export détaillé éventuel.
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "questionnaires", "lecture");
  if (refus) return refus;

  const { id } = await params;

  const idValide = idSchema.safeParse(id);
  if (!idValide.success) {
    return NextResponse.json({ error: "Identifiant invalide" }, { status: 400 });
  }

  const liste = await db
    .select()
    .from(reponsesQuestionnaire)
    .where(eq(reponsesQuestionnaire.questionnaireId, id));
  return NextResponse.json(liste);
}
