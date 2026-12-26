// Modèles prédéfinis proposés à la création d'un questionnaire (cf. demande
// "qlq trucs pré définis, ex. gestionnaire de satisfaction"). Codés en dur
// plutôt que stockés en base : ce sont des points de départ, pas des
// enregistrements à faire évoluer indépendamment.

export type TypeQuestionModele =
  | "texte_court"
  | "texte_long"
  | "choix_unique"
  | "choix_multiple"
  | "echelle"
  | "oui_non";

export type QuestionModele = {
  type: TypeQuestionModele;
  libelle: string;
  obligatoire?: boolean;
  options?: string[];
  echelleMin?: number;
  echelleMax?: number;
};

export type Modele = {
  cle: string;
  titre: string;
  description: string;
  questions: QuestionModele[];
};

export const MODELES_QUESTIONNAIRE: Modele[] = [
  {
    cle: "satisfaction",
    titre: "Questionnaire de satisfaction",
    description:
      "Recueillir l'avis des participants après un événement : note globale, recommandation, points forts et axes d'amélioration.",
    questions: [
      {
        type: "echelle",
        libelle: "Globalement, comment évaluez-vous cet événement ?",
        obligatoire: true,
        echelleMin: 1,
        echelleMax: 5,
      },
      {
        type: "choix_unique",
        libelle: "Recommanderiez-vous cet événement à un proche ?",
        obligatoire: true,
        options: ["Oui", "Non", "Peut-être"],
      },
      {
        type: "texte_long",
        libelle: "Qu'avez-vous le plus apprécié ?",
      },
      {
        type: "texte_long",
        libelle: "Que pourrions-nous améliorer ?",
      },
    ],
  },
  {
    cle: "inscription-benevole",
    titre: "Inscription bénévole",
    description:
      "Recueillir les disponibilités et les missions souhaitées d'un bénévole.",
    questions: [
      {
        type: "texte_court",
        libelle: "Quelles sont vos disponibilités ?",
        obligatoire: true,
      },
      {
        type: "choix_multiple",
        libelle: "Quelles missions vous intéressent ?",
        options: ["Accueil", "Bar", "Technique", "Communication", "Rangement"],
      },
      {
        type: "texte_long",
        libelle: "Pourquoi souhaitez-vous rejoindre l'association ?",
      },
    ],
  },
  {
    cle: "retour-artiste",
    titre: "Retour d'expérience artiste",
    description:
      "Recueillir le retour d'un artiste après sa date : accueil, conditions techniques, paiement.",
    questions: [
      {
        type: "echelle",
        libelle: "Comment évaluez-vous l'accueil sur place ?",
        obligatoire: true,
        echelleMin: 1,
        echelleMax: 5,
      },
      {
        type: "oui_non",
        libelle: "Les conditions techniques annoncées ont-elles été respectées ?",
      },
      {
        type: "texte_long",
        libelle: "Remarques ou suggestions",
      },
    ],
  },
];

export function trouverModeleQuestionnaire(cle: string): Modele | undefined {
  return MODELES_QUESTIONNAIRE.find((modele) => modele.cle === cle);
}
