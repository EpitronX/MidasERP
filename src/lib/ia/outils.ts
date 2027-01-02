// Fonctions métiers déterministes exposées au copilote IA sous forme
// d'outils MCP (src/scripts/mcp-serveur-metier.ts). Règle non négociable :
// le modèle de langage ne fait jamais lui-même de calcul financier,
// fiscal ou statistique ; il ne fait qu'appeler ces fonctions et
// restituer leur résultat exact. Chaque fonction ici est pure (aucun
// accès réseau ni base de données) pour rester testable sans
// infrastructure ; la récupération des données vit dans
// src/lib/ia/requetes.ts.
//
// Arrondi à l'euro partout (règle du projet : aucun calcul au centime
// affiché à l'utilisateur).
function arrondirEuros(valeur: number): number {
  return Math.round(valeur);
}

// --- getTreasuryRunway ----------------------------------------------------

export interface EcheanceAVenir {
  libelle: string;
  montant: number;
  dateEcheance: string; // ISO (YYYY-MM-DD)
}

export interface ParametresRunwayTresorerie {
  soldeActuel: number;
  // Moyenne des sorties mensuelles hors échéances ponctuelles listées à
  // part (ex. moyenne glissante des mouvements de trésorerie des 6
  // derniers mois), calculée par l'appelant.
  sortiesMensuellesMoyennes: number;
  echeancesAVenir: EcheanceAVenir[];
  aujourdhui?: string; // ISO, défaut : maintenant (injectable pour les tests)
}

export interface ResultatRunwayTresorerie {
  soldeActuel: number;
  sortiesMensuellesMoyennes: number;
  // Nombre de mois restants avant que la trésorerie ne passe sous zéro,
  // en tenant compte des échéances connues. null si les sorties
  // mensuelles moyennes sont nulles ou négatives (runway indéterminé,
  // pas d'épuisement mécanique prévisible par ce calcul).
  runwayMois: number | null;
  alerteCritique: boolean;
  echeancesDansRunway: EcheanceAVenir[];
}

const SEUIL_ALERTE_RUNWAY_MOIS = 2;

export function calculerRunwayTresorerie(
  params: ParametresRunwayTresorerie,
): ResultatRunwayTresorerie {
  const { soldeActuel, sortiesMensuellesMoyennes, echeancesAVenir } = params;
  const aujourdhui = new Date(params.aujourdhui ?? new Date().toISOString());

  if (sortiesMensuellesMoyennes <= 0) {
    return {
      soldeActuel: arrondirEuros(soldeActuel),
      sortiesMensuellesMoyennes: arrondirEuros(sortiesMensuellesMoyennes),
      runwayMois: null,
      alerteCritique: false,
      echeancesDansRunway: [],
    };
  }

  const runwayMoisBrut = soldeActuel / sortiesMensuellesMoyennes;
  const runwayMois = Math.max(0, Math.round(runwayMoisBrut * 10) / 10);

  const horizon = new Date(aujourdhui);
  horizon.setMonth(horizon.getMonth() + Math.ceil(runwayMois));
  const echeancesDansRunway = echeancesAVenir.filter(
    (e) => new Date(e.dateEcheance) <= horizon,
  );

  return {
    soldeActuel: arrondirEuros(soldeActuel),
    sortiesMensuellesMoyennes: arrondirEuros(sortiesMensuellesMoyennes),
    runwayMois,
    alerteCritique: runwayMois <= SEUIL_ALERTE_RUNWAY_MOIS,
    echeancesDansRunway,
  };
}

// --- simulateUrssaf --------------------------------------------------------
//
// LACUNE SIGNALÉE : les taux ci-dessous sont des valeurs par défaut
// indicatives, non vérifiées auprès du GUSO/URSSAF au moment de l'écriture
// de ce module (voir demande de confirmation dans le fil de discussion).
// Cette fonction est une simulation d'ordre de grandeur, jamais une base
// de paie définitive : seul un expert-comptable ou le GUSO fait foi pour
// un bulletin réel. Les taux sont paramétrables (surchargeables par
// l'appelant) pour pouvoir être corrigés sans redéploiement du calcul.
export const TAUX_URSSAF_PAR_DEFAUT = {
  chargesPatronales: 0.55,
  chargesSalariales: 0.22,
};

export interface ParametresSimulationUrssaf {
  montantBrut: number;
  tauxChargesPatronales?: number;
  tauxChargesSalariales?: number;
}

export interface ResultatSimulationUrssaf {
  montantBrut: number;
  montantChargesPatronales: number;
  montantChargesSalariales: number;
  coutTotalEmployeur: number;
  montantNetSalarie: number;
  tauxUtilises: { chargesPatronales: number; chargesSalariales: number };
  simulationIndicative: true;
}

export function simulerUrssaf(
  params: ParametresSimulationUrssaf,
): ResultatSimulationUrssaf {
  const tauxChargesPatronales =
    params.tauxChargesPatronales ?? TAUX_URSSAF_PAR_DEFAUT.chargesPatronales;
  const tauxChargesSalariales =
    params.tauxChargesSalariales ?? TAUX_URSSAF_PAR_DEFAUT.chargesSalariales;

  const montantChargesPatronales = params.montantBrut * tauxChargesPatronales;
  const montantChargesSalariales = params.montantBrut * tauxChargesSalariales;

  return {
    montantBrut: arrondirEuros(params.montantBrut),
    montantChargesPatronales: arrondirEuros(montantChargesPatronales),
    montantChargesSalariales: arrondirEuros(montantChargesSalariales),
    coutTotalEmployeur: arrondirEuros(
      params.montantBrut + montantChargesPatronales,
    ),
    montantNetSalarie: arrondirEuros(
      params.montantBrut - montantChargesSalariales,
    ),
    tauxUtilises: {
      chargesPatronales: tauxChargesPatronales,
      chargesSalariales: tauxChargesSalariales,
    },
    simulationIndicative: true,
  };
}

// --- analyzeEventFillRate --------------------------------------------------

export interface ParametresRemplissageEvenement {
  evenementId: string;
  nom: string;
  capaciteLieu: number | null;
  billetsVendus: number;
  dateEvenement: string; // ISO
  aujourdhui?: string;
}

export interface ResultatRemplissageEvenement {
  evenementId: string;
  nom: string;
  capaciteLieu: number | null;
  billetsVendus: number;
  // null si la capacité du lieu n'est pas renseignée.
  tauxRemplissage: number | null; // 0-100, arrondi à l'entier
  joursAvantEvenement: number;
  // Signalé dès que le remplissage est faible alors que l'événement est
  // proche (seuils simples, ajustables).
  anomalieRemplissage: boolean;
}

const SEUIL_TAUX_FAIBLE = 50; // %
const SEUIL_JOURS_PROCHE = 7;

export function analyserRemplissageEvenement(
  params: ParametresRemplissageEvenement,
): ResultatRemplissageEvenement {
  const aujourdhui = new Date(params.aujourdhui ?? new Date().toISOString());
  const dateEvenement = new Date(params.dateEvenement);
  const joursAvantEvenement = Math.ceil(
    (dateEvenement.getTime() - aujourdhui.getTime()) / (1000 * 60 * 60 * 24),
  );

  const tauxRemplissage =
    params.capaciteLieu && params.capaciteLieu > 0
      ? Math.round((params.billetsVendus / params.capaciteLieu) * 100)
      : null;

  const anomalieRemplissage =
    tauxRemplissage !== null &&
    tauxRemplissage < SEUIL_TAUX_FAIBLE &&
    joursAvantEvenement >= 0 &&
    joursAvantEvenement <= SEUIL_JOURS_PROCHE;

  return {
    evenementId: params.evenementId,
    nom: params.nom,
    capaciteLieu: params.capaciteLieu,
    billetsVendus: params.billetsVendus,
    tauxRemplissage,
    joursAvantEvenement,
    anomalieRemplissage,
  };
}

// --- getOverdueInvoices -----------------------------------------------------
//
// "Impayés" = échéances (table echeances) dont la date est dépassée et
// qui n'ont pas encore été réglées. Le modèle de données actuel marque
// une échéance réglée en la retirant (ou via un mouvement de trésorerie
// associé) ; cette fonction travaille sur la liste déjà filtrée des
// échéances encore ouvertes, fournie par l'appelant (src/lib/ia/requetes.ts).

export interface EcheanceOuverte {
  id: string;
  libelle: string;
  montant: number | null;
  dateEcheance: string;
}

export interface ImpayeDetecte extends EcheanceOuverte {
  joursDeRetard: number;
}

export interface ResultatImpayes {
  impayes: ImpayeDetecte[];
  montantTotalEnRetard: number;
}

export function detecterImpayes(
  echeancesOuvertes: EcheanceOuverte[],
  aujourdhuiIso?: string,
): ResultatImpayes {
  const aujourdhui = new Date(aujourdhuiIso ?? new Date().toISOString());

  const impayes = echeancesOuvertes
    .map((e) => {
      const dateEcheance = new Date(e.dateEcheance);
      const joursDeRetard = Math.floor(
        (aujourdhui.getTime() - dateEcheance.getTime()) / (1000 * 60 * 60 * 24),
      );
      return { ...e, joursDeRetard };
    })
    .filter((e) => e.joursDeRetard > 0)
    .sort((a, b) => b.joursDeRetard - a.joursDeRetard);

  const montantTotalEnRetard = arrondirEuros(
    impayes.reduce((total, e) => total + (e.montant ?? 0), 0),
  );

  return { impayes, montantTotalEnRetard };
}
