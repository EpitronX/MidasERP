// Visites guidées interactives (Driver.js, choix du 27/12/2026) : un
// parcours par module prioritaire d'abord (choix D3), les autres modules
// s'ajoutent ensuite de la même façon (une entrée ici + des attributs
// data-tour="..." sur les éléments ciblés de la page). Chaque étape cible
// un élément via un sélecteur CSS stable (attribut data-tour), jamais une
// classe de mise en forme qui pourrait changer sans rapport avec la
// visite.
export type EtapeVisite = {
  element: string;
  titre: string;
  description: string;
};

export const VISITES_GUIDEES: Record<string, EtapeVisite[]> = {
  evenements: [
    {
      element: '[data-tour="titre"]',
      titre: "Le module Événements",
      description:
        "Retrouvez ici toutes les dates de l'association, à venir et passées.",
    },
    {
      element: '[data-tour="nouveau"]',
      titre: "Créer un événement",
      description: "Ouvre la fiche de création d'une nouvelle date.",
    },
    {
      element: '[data-tour="archives"]',
      titre: "Événements archivés",
      description:
        "Les dates passées ne s'affichent plus par défaut : ce lien les retrouve au besoin.",
    },
    {
      element: '[data-tour="liste"]',
      titre: "La liste",
      description: "Cliquez sur une ligne pour ouvrir le détail d'un événement.",
    },
  ],
  billets: [
    {
      element: '[data-tour="titre"]',
      titre: "Le module Billets",
      description: "La billetterie de tous les événements, dans un seul écran.",
    },
    {
      element: '[data-tour="nouveau"]',
      titre: "Vendre un billet",
      description: "Enregistre la vente d'un nouveau billet.",
    },
    {
      element: '[data-tour="liste"]',
      titre: "La liste",
      description:
        "Chaque billet est relié à un événement et, si connu, au contact qui l'a acheté.",
    },
  ],
  paiements: [
    {
      element: '[data-tour="titre"]',
      titre: "Le module Paiements",
      description: "Le suivi des cachets et paiements versés aux artistes.",
    },
    {
      element: '[data-tour="nouveau"]',
      titre: "Enregistrer un paiement",
      description: "Ouvre la fiche de création d'un nouveau paiement.",
    },
    {
      element: '[data-tour="colonne-facture"]',
      titre: "Facture reçue",
      description:
        "Indique si le justificatif de l'artiste a bien été reçu : sert au suivi comptable et déclenche une alerte si absent trop longtemps.",
    },
  ],
  "modules-actifs": [
    {
      element: '[data-tour="titre"]',
      titre: "Le Store de modules",
      description:
        "Les modules optionnels souscrits par votre structure apparaissent ici, prêts à être lancés.",
    },
  ],
};
