// Modèles prédéfinis proposés à la création d'un questionnaire (cf.
// décision : satisfaction + inscription). Purement déclaratif : une fois
// créées, les questions d'un modèle se gèrent comme n'importe quelle
// question (pas de lien conservé avec le modèle d'origine).

export type QuestionModele = {
  type:
    | "texte_court"
    | "texte_long"
    | "choix_unique"
    | "choix_multiple"
    | "echelle"
    | "date"
    | "email";
  libelle: string;
  obligatoire: boolean;
  options?: string;
};

export type Modele = {
  cle: string;
  nom: string;
  description: string;
  questions: QuestionModele[];
};

export const MODELES: Modele[] = [
  {
    cle: "satisfaction_evenement",
    nom: "Gestionnaire de satisfaction (événement)",
    description:
      "Questionnaire à envoyer après un événement pour recueillir l'avis des participants.",
    questions: [
      {
        type: "echelle",
        libelle: "Globalement, votre satisfaction concernant l'événement ?",
        obligatoire: true,
        options: "1\n5",
      },
      {
        type: "choix_unique",
        libelle: "Recommanderiez-vous cet événement à un proche ?",
        obligatoire: true,
        options: "Oui\nPeut-être\nNon",
      },
      {
        type: "texte_long",
        libelle: "Qu'avez-vous le plus apprécié ?",
        obligatoire: false,
      },
      {
        type: "texte_long",
        libelle: "Que pourrions-nous améliorer ?",
        obligatoire: false,
      },
      {
        type: "email",
        libelle: "Votre e-mail (facultatif, pour vous recontacter)",
        obligatoire: false,
      },
    ],
  },
  {
    cle: "inscription",
    nom: "Inscription / pré-inscription",
    description:
      "Formulaire d'inscription à un événement ou une activité, avec les champs usuels.",
    questions: [
      {
        type: "texte_court",
        libelle: "Nom et prénom",
        obligatoire: true,
      },
      {
        type: "email",
        libelle: "E-mail",
        obligatoire: true,
      },
      {
        type: "texte_court",
        libelle: "Téléphone",
        obligatoire: false,
      },
      {
        type: "choix_unique",
        libelle: "Nombre de personnes",
        obligatoire: true,
        options: "1\n2\n3\n4\n5 ou plus",
      },
      {
        type: "texte_long",
        libelle: "Remarque particulière (allergie, accessibilité...)",
        obligatoire: false,
      },
    ],
  },
];

export function trouverModele(cle: string): Modele | undefined {
  return MODELES.find((modele) => modele.cle === cle);
}
