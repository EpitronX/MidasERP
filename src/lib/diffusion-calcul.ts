// Calcul pur des colonnes dérivées de l'indicateur de diffusion (aucun accès
// base de données ici : ce module est importé à la fois côté serveur et
// côté client, voir src/lib/diffusion.ts pour la partie base de données).
//
// Règles (fiche technique du 27/12/2026, section 3) :
//   échéance   = date de l'événement - 14 jours
//   J-restants = échéance - aujourd'hui
//   état       = "a_commencer" si faites = 0
//                "en_retard"   si J-restants < 0 et restantes > 0
//                "complete"    si restantes = 0
//                "en_cours"    sinon
export type EtatDiffusion =
  | "a_commencer"
  | "en_cours"
  | "complete"
  | "en_retard";

export interface LigneDiffusion {
  obligatoire: boolean;
  statut: "a_faire" | "fait";
}

export interface AvancementDiffusion {
  faites: number;
  totales: number;
  restantes: number;
  avancement: string; // "3/7"
  pourcentage: number; // 43
  etat: EtatDiffusion;
  echeance: string; // ISO yyyy-mm-dd
  jRestants: number;
  enRetard: boolean;
}

function ajouterJours(dateIso: string, jours: number): string {
  const date = new Date(dateIso + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + jours);
  return date.toISOString().slice(0, 10);
}

function joursEntre(dateIsoA: string, dateIsoB: string): number {
  const a = new Date(dateIsoA + "T00:00:00Z").getTime();
  const b = new Date(dateIsoB + "T00:00:00Z").getTime();
  return Math.round((a - b) / 86_400_000);
}

export function calculerAvancementDiffusion(
  lignes: LigneDiffusion[],
  dateEvenementIso: string,
  aujourdhuiIso: string = new Date().toISOString().slice(0, 10),
): AvancementDiffusion {
  const obligatoires = lignes.filter((l) => l.obligatoire);
  const totales = obligatoires.length;
  const faites = obligatoires.filter((l) => l.statut === "fait").length;
  const restantes = totales - faites;
  const echeance = ajouterJours(dateEvenementIso, -14);
  const jRestants = joursEntre(echeance, aujourdhuiIso);
  const enRetard = jRestants < 0 && restantes > 0;

  let etat: EtatDiffusion;
  if (restantes === 0) etat = "complete";
  else if (enRetard) etat = "en_retard";
  else if (faites === 0) etat = "a_commencer";
  else etat = "en_cours";

  return {
    faites,
    totales,
    restantes,
    avancement: `${faites}/${totales}`,
    pourcentage: totales === 0 ? 0 : Math.round((faites / totales) * 100),
    etat,
    echeance,
    jRestants,
    enRetard,
  };
}

export const LIBELLES_ETAT_DIFFUSION: Record<EtatDiffusion, string> = {
  a_commencer: "À commencer",
  en_cours: "En cours",
  complete: "Complète",
  en_retard: "En retard",
};

// Code CSS (voir pilotage.css) utilisé pour le badge coloré, section 4 de
// la fiche technique : gris / bleu / vert / rouge.
export function classeBadgeDiffusion(etat: EtatDiffusion): string {
  switch (etat) {
    case "complete":
      return "badge-diffusion badge-diffusion--vert";
    case "en_retard":
      return "badge-diffusion badge-diffusion--rouge";
    case "en_cours":
      return "badge-diffusion badge-diffusion--bleu";
    default:
      return "badge-diffusion badge-diffusion--gris";
  }
}
