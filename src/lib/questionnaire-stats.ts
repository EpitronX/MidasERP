// Agrégation des réponses à un questionnaire, en mémoire : volumes attendus
// (associatif) bien trop faibles pour justifier des agrégats SQL.

type Question = {
  id: string;
  type: string;
  libelle: string;
  options: string | null;
};

type Valeur = {
  questionId: string;
  valeur: string | null;
};

export type StatistiqueQuestion =
  | {
      type: "choix";
      questionId: string;
      libelle: string;
      repartition: { option: string; nombre: number }[];
      sansReponse: number;
    }
  | {
      type: "echelle";
      questionId: string;
      libelle: string;
      moyenne: number | null;
      nombre: number;
    }
  | {
      type: "oui_non";
      questionId: string;
      libelle: string;
      oui: number;
      non: number;
      sansReponse: number;
    }
  | {
      type: "texte";
      questionId: string;
      libelle: string;
      reponses: string[];
    };

function parserOptions(options: string | null): string[] {
  if (!options) return [];
  try {
    const parsed = JSON.parse(options);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export function calculerStatistiques(
  questions: Question[],
  valeurs: Valeur[],
  nombreReponses: number,
): StatistiqueQuestion[] {
  const valeursParQuestion = new Map<string, string[]>();
  for (const valeur of valeurs) {
    if (valeur.valeur === null || valeur.valeur === "") continue;
    const liste = valeursParQuestion.get(valeur.questionId) ?? [];
    liste.push(valeur.valeur);
    valeursParQuestion.set(valeur.questionId, liste);
  }

  return questions.map((question) => {
    const reponses = valeursParQuestion.get(question.id) ?? [];

    if (question.type === "choix_unique" || question.type === "choix_multiple") {
      const options = parserOptions(question.options);
      const compteurs = new Map(options.map((option) => [option, 0]));
      for (const reponse of reponses) {
        const choix =
          question.type === "choix_multiple"
            ? (() => {
                try {
                  const parsed = JSON.parse(reponse);
                  return Array.isArray(parsed) ? parsed.map(String) : [];
                } catch {
                  return [];
                }
              })()
            : [reponse];
        for (const option of choix) {
          compteurs.set(option, (compteurs.get(option) ?? 0) + 1);
        }
      }
      return {
        type: "choix",
        questionId: question.id,
        libelle: question.libelle,
        repartition: options.map((option) => ({
          option,
          nombre: compteurs.get(option) ?? 0,
        })),
        sansReponse: Math.max(0, nombreReponses - reponses.length),
      };
    }

    if (question.type === "echelle") {
      const nombres = reponses
        .map((r) => Number(r))
        .filter((n) => Number.isFinite(n));
      const moyenne =
        nombres.length > 0
          ? nombres.reduce((total, n) => total + n, 0) / nombres.length
          : null;
      return {
        type: "echelle",
        questionId: question.id,
        libelle: question.libelle,
        moyenne,
        nombre: nombres.length,
      };
    }

    if (question.type === "oui_non") {
      const oui = reponses.filter((r) => r === "oui").length;
      const non = reponses.filter((r) => r === "non").length;
      return {
        type: "oui_non",
        questionId: question.id,
        libelle: question.libelle,
        oui,
        non,
        sansReponse: Math.max(0, nombreReponses - oui - non),
      };
    }

    return {
      type: "texte",
      questionId: question.id,
      libelle: question.libelle,
      reponses,
    };
  });
}
