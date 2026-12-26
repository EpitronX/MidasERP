import { NextRequest, NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { questionnaires, questionnaireQuestions } from "@/db/schema-metier";
import { obtenirSession, verifierDroit } from "@/lib/autorisation";
import { questionnaireSchema, validerCorps } from "@/lib/validation";
import { trouverModeleQuestionnaire } from "@/lib/questionnaire-modeles";

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "questionnaires", "lecture");
  if (refus) return refus;

  const liste = await db
    .select()
    .from(questionnaires)
    .orderBy(desc(questionnaires.createdAt));
  return NextResponse.json(liste);
}

export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "questionnaires", "ecriture");
  if (refus) return refus;

  const session = obtenirSession(request);
  const corps = await request.json();

  // Création à partir d'un modèle prédéfini : titre/description repris du
  // modèle (modifiables ensuite), questions créées dans la foulée.
  if (typeof corps.modele === "string") {
    const modele = trouverModeleQuestionnaire(corps.modele);
    if (!modele) {
      return NextResponse.json({ error: "Modèle introuvable" }, { status: 400 });
    }

    const [cree] = await db
      .insert(questionnaires)
      .values({
        titre: modele.titre,
        description: modele.description,
        creeParId: session?.userId,
      })
      .returning();

    if (modele.questions.length > 0) {
      await db.insert(questionnaireQuestions).values(
        modele.questions.map((question, index) => ({
          questionnaireId: cree.id,
          ordre: index,
          type: question.type,
          libelle: question.libelle,
          obligatoire: question.obligatoire ?? false,
          options: question.options ? JSON.stringify(question.options) : null,
          echelleMin: question.echelleMin,
          echelleMax: question.echelleMax,
        })),
      );
    }

    return NextResponse.json(cree, { status: 201 });
  }

  const validation = validerCorps(questionnaireSchema, corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const [cree] = await db
    .insert(questionnaires)
    .values({ ...validation.donnees, creeParId: session?.userId })
    .returning();

  return NextResponse.json(cree, { status: 201 });
}
