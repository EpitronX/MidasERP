// Agrégation des réponses à un questionnaire, en mémoire (volumes attendus
// bien trop faibles pour justifier des agrégats SQL). Fonction pure,
// testée indépendamment de la route API qui l'appelle.

export type QuestionPourStats = {
  id: string;
  type: string;
  libelle: string;
};

export type ValeurPourStats = {
  questionId: string;
  valeur: string;
};

export type StatistiqueQuestion =
  | {
      type: "choix";
      questionId: string;
      libelle: string;
      decompte: { valeur: string; nombre: number }[];
    }
  | {
      type: "echelle";
      questionId: string;
      libelle: string;
      decompte: { valeur: string; nombre: number }[];
      moyenne: number | null;
    }
  | {
      type: "texte";
      questionId: string;
      libelle: string;
      reponses: string[];
    };

const TYPES_TEXTE = new Set(["texte_court", "texte_long", "email", "date"]);

export function calculerStatistiques(
  questions: QuestionPourStats[],
  valeurs: ValeurPourStats[],
): StatistiqueQuestion[] {
  return questions.map((question) => {
    // choix_multiple : plusieurs valeurs jointes par "\n" dans une seule ligne.
    const valeursQuestion = valeurs
      .filter((ligne) => ligne.questionId === question.id)
      .flatMap((ligne) => ligne.valeur.split("\n"));

    if (TYPES_TEXTE.has(question.type)) {
      return {
        type: "texte",
        questionId: question.id,
        libelle: question.libelle,
        reponses: valeursQuestion,
      };
    }

    const decompte = new Map<string, number>();
    for (const valeur of valeursQuestion) {
      decompte.set(valeur, (decompte.get(valeur) ?? 0) + 1);
    }
    const decompteListe = Array.from(decompte.entries()).map(([valeur, nombre]) => ({
      valeur,
      nombre,
    }));

    if (question.type === "echelle") {
      const nombres = valeursQuestion
        .map((v) => Number(v))
        .filter((n) => Number.isFinite(n));
      const moyenne =
        nombres.length > 0
          ? nombres.reduce((total, n) => total + n, 0) / nombres.length
          : null;
      return {
        type: "echelle",
        questionId: question.id,
        libelle: question.libelle,
        decompte: decompteListe,
        moyenne,
      };
    }

    return {
      type: "choix",
      questionId: question.id,
      libelle: question.libelle,
      decompte: decompteListe,
    };
  });
}
