/**
 * Calcul du parcours d'onboarding « Premier pas » (DYN-B v1.2, BL-1/GAM).
 *
 * Finalité : guider l'activation interne (aha = « 1er événement créé et
 * visible » ~5 min). Données RÉELLES uniquement (lignes DB agrégées côté
 * serveur, passées en entrée) — aucun faux positif.
 *
 * RGPD / minimisation : entrées = compteurs/flags déjà calculés côté serveur
 * (pas de donnée personnelle, pas d'identifiant). Sortie = état d'affichage.
 *
 * Evidence (RSI12-D, M&SOM) : guidage +46,6 % usage à 8 mois / churn S1 ÷2.
 */

export type EntreePremierPas = {
  /** Nombre d'événements non archivés et non annulés (créés, quel que soit la date). */
  nombreEvenementsActifs: number;
  /** Nombre total de billets enregistrés (toute source/statut, hors aucun filtre). */
  nombreBillets: number;
  /** Nombre de pages publiques publiées (publie = true). */
  nombrePagesPubliquesPubliees: number;
  /**
   * Nombre de billets confirmés à prix > 0 (signal « vente » réel, sans Stripe).
   * Optionnel : si absent/non fourni, l'étape « Première vente » reste visible
   * mais marquée non complète (pas de faux positif).
   */
  nombreVentesBillets?: number;
};

export type EtapePremierPas = {
  id: "evenement" | "billet" | "vitrine" | "vente";
  titre: string;
  description: string;
  complete: boolean;
  href: string;
  /** Étape conditionnelle : signal fiable absent (jamais comptée comme fausse complétion). */
  conditionnelle?: boolean;
};

export type ResultatPremierPas = {
  etapes: EtapePremierPas[];
  /** Progression 0–100 (entier), calculée sur les étapes NON conditionnelles complétées / total. */
  progression: number;
  /** Vrai quand toutes les étapes NON conditionnelles sont complètes. */
  termine: boolean;
};

function estNombreValide(valeur: unknown): valeur is number {
  return typeof valeur === "number" && Number.isFinite(valeur) && valeur >= 0;
}

function normaliserCompteur(valeur: unknown): number {
  if (!estNombreValide(valeur)) return 0;
  return Math.floor(valeur);
}

export function calculerPremierPas(entree: EntreePremierPas): ResultatPremierPas {
  const nombreEvenementsActifs = normaliserCompteur(entree.nombreEvenementsActifs);
  const nombreBillets = normaliserCompteur(entree.nombreBillets);
  const nombrePagesPubliquesPubliees = normaliserCompteur(entree.nombrePagesPubliquesPubliees);
  const ventesConnues = estNombreValide(entree.nombreVentesBillets);
  const nombreVentesBillets = normaliserCompteur(entree.nombreVentesBillets);

  const etapes: EtapePremierPas[] = [
    {
      id: "evenement",
      titre: "Crée ton premier événement",
      description: "Renseigne un nom et une date pour démarrer.",
      complete: nombreEvenementsActifs >= 1,
      href: "/evenements/nouveau",
    },
    {
      id: "billet",
      titre: "Ajoute un billet",
      description: "Enregistre une première place vendue ou invitée.",
      complete: nombreBillets >= 1,
      href: "/billets",
    },
    {
      id: "vitrine",
      titre: "Publie ta vitrine",
      description: "Publie une page pour être visible du public.",
      complete: nombrePagesPubliquesPubliees >= 1,
      href: "/pages-publiques",
    },
    {
      id: "vente",
      titre: "Première vente",
      description: ventesConnues
        ? "Enregistre une première vente confirmée (billet payant)."
        : "Enregistre une première vente confirmée (signal de vente à activer).",
      complete: ventesConnues ? nombreVentesBillets >= 1 : false,
      href: "/billets",
      conditionnelle: !ventesConnues,
    },
  ];

  const etapesComptables = etapes.filter((e) => !e.conditionnelle);
  const completes = etapesComptables.filter((e) => e.complete).length;
  const total = etapesComptables.length;
  const progression = total === 0 ? 0 : Math.round((completes / total) * 100);

  return {
    etapes,
    progression,
    termine: total > 0 && completes === total,
  };
}
