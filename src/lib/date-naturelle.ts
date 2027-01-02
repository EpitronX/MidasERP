/**
 * Parser de dates en langage naturel français.
 *
 * Fonctionnalités supportées :
 * - "aujourd'hui" → date du jour
 * - "demain" → date du lendemain
 * - "hier" → date d'hier
 * - "vendredi prochain", "lundi prochain", etc. → prochain jour de la semaine
 * - "fin du mois" → dernier jour du mois courant
 * - "début du mois" → premier jour du mois courant
 * - "+30j", "+15j", "-5j" → offset en jours
 * - "+2m", "-1m" → offset en mois
 * - "+1a", "-1a" → offset en années
 * - "15/01/2027", "15-01-2027", "2027-01-15" → formats standards
 *
 * Retourne un objet : { success: boolean, date: Date | null, formatted: string | null, error?: string }
 * Pas de eval, parsing déterministe.
 */

export interface ResultatDateNaturelle {
  success: boolean;
  date: Date | null;
  formatted: string | null;
  error?: string;
}

const JOURS_SEMAINE_MAP: Record<string, number> = {
  dimanche: 0,
  lundi: 1,
  mardi: 2,
  mercredi: 3,
  jeudi: 4,
  vendredi: 5,
  samedi: 6,
};

function normaliserEntree(entree: string): string {
  return entree.trim().toLowerCase().replace(/\s+/g, " ");
}

function formaterDate(date: Date): string {
  const annee = date.getFullYear();
  const mois = String(date.getMonth() + 1).padStart(2, "0");
  const jour = String(date.getDate()).padStart(2, "0");
  return `${annee}-${mois}-${jour}`;
}

function debutDeJournee(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function ajouterJours(date: Date, jours: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + jours);
  return d;
}

function ajouterMois(date: Date, mois: number): Date {
  const d = new Date(date);
  d.setMonth(d.getMonth() + mois);
  return d;
}

function ajouterAnnees(date: Date, annees: number): Date {
  const d = new Date(date);
  d.setFullYear(d.getFullYear() + annees);
  return d;
}

function dernierJourDuMois(date: Date): Date {
  const d = new Date(date);
  d.setMonth(d.getMonth() + 1, 0);
  return d;
}

function premierJourDuMois(date: Date): Date {
  const d = new Date(date);
  d.setDate(1);
  return d;
}

function parserOffsetJours(valeur: string, maintenant: Date): Date | null {
  const match = valeur.match(/^([+-])(\d+)j$/);
  if (!match) return null;
  const signe = match[1] === "+" ? 1 : -1;
  const jours = Number.parseInt(match[2], 10);
  return ajouterJours(maintenant, signe * jours);
}

function parserOffsetMois(valeur: string, maintenant: Date): Date | null {
  const match = valeur.match(/^([+-])(\d+)m$/);
  if (!match) return null;
  const signe = match[1] === "+" ? 1 : -1;
  const mois = Number.parseInt(match[2], 10);
  return ajouterMois(maintenant, signe * mois);
}

function parserOffsetAnnees(valeur: string, maintenant: Date): Date | null {
  const match = valeur.match(/^([+-])(\d+)a$/);
  if (!match) return null;
  const signe = match[1] === "+" ? 1 : -1;
  const annees = Number.parseInt(match[2], 10);
  return ajouterAnnees(maintenant, signe * annees);
}

function parserFormatStandard(valeur: string): Date | null {
  // DD/MM/YYYY ou DD-MM-YYYY
  let match = valeur.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (match) {
    const jour = Number.parseInt(match[1], 10);
    const mois = Number.parseInt(match[2], 10) - 1;
    const annee = Number.parseInt(match[3], 10);
    if (jour >= 1 && jour <= 31 && mois >= 0 && mois <= 11) {
      const d = new Date(annee, mois, jour);
      if (d.getDate() === jour && d.getMonth() === mois && d.getFullYear() === annee) {
        return d;
      }
    }
    return null;
  }

  // YYYY-MM-DD (ISO)
  match = valeur.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (match) {
    const annee = Number.parseInt(match[1], 10);
    const mois = Number.parseInt(match[2], 10) - 1;
    const jour = Number.parseInt(match[3], 10);
    if (jour >= 1 && jour <= 31 && mois >= 0 && mois <= 11) {
      const d = new Date(annee, mois, jour);
      if (d.getDate() === jour && d.getMonth() === mois && d.getFullYear() === annee) {
        return d;
      }
    }
    return null;
  }

  return null;
}

function parserJourSemaineProchain(valeur: string, maintenant: Date): Date | null {
  // "vendredi prochain", "lundi prochain", etc.
  const match = valeur.match(/^(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\s+prochain$/);
  if (!match) return null;

  const jourCible = JOURS_SEMAINE_MAP[match[1]];
  const jourActuel = maintenant.getDay();
  let decalage = jourCible - jourActuel;
  if (decalage <= 0) decalage += 7; // "prochain" = semaine suivante, jamais aujourd'hui
  return debutDeJournee(ajouterJours(maintenant, decalage));
}

function parserMotsCles(valeur: string, maintenant: Date): Date | null {
  switch (valeur) {
    case "aujourd'hui":
    case "aujourdhui":
      return debutDeJournee(maintenant);
    case "demain":
      return debutDeJournee(ajouterJours(maintenant, 1));
    case "hier":
      return debutDeJournee(ajouterJours(maintenant, -1));
    case "fin du mois":
    case "fin du mois courant":
      return debutDeJournee(dernierJourDuMois(maintenant));
    case "debut du mois":
    case "début du mois":
    case "debut du mois courant":
    case "début du mois courant":
      return debutDeJournee(premierJourDuMois(maintenant));
    default:
      return null;
  }
}

export function parserDateNaturelle(
  entree: string,
  dateReference: Date = new Date(),
): ResultatDateNaturelle {
  if (!entree || typeof entree !== "string") {
    return {
      success: false,
      date: null,
      formatted: null,
      error: "Entrée invalide : chaîne attendue",
    };
  }

  const valeur = normaliserEntree(entree);

  if (valeur.length === 0) {
    return {
      success: false,
      date: null,
      formatted: null,
      error: "Entrée invalide : chaîne attendue",
    };
  }

  // 1. Mots-clés simples
  let date = parserMotsCles(valeur, dateReference);
  if (date) {
    return { success: true, date, formatted: formaterDate(date) };
  }

  // 2. Jour de la semaine "prochain"
  date = parserJourSemaineProchain(valeur, dateReference);
  if (date) {
    return { success: true, date, formatted: formaterDate(date) };
  }

  // 3. Offsets relatifs (+30j, -5j, +2m, -1m, +1a, -1a)
  date = parserOffsetJours(valeur, dateReference);
  if (date) {
    return { success: true, date: debutDeJournee(date), formatted: formaterDate(date) };
  }

  date = parserOffsetMois(valeur, dateReference);
  if (date) {
    return { success: true, date: debutDeJournee(date), formatted: formaterDate(date) };
  }

  date = parserOffsetAnnees(valeur, dateReference);
  if (date) {
    return { success: true, date: debutDeJournee(date), formatted: formaterDate(date) };
  }

  // 4. Formats standards (DD/MM/YYYY, DD-MM-YYYY, YYYY-MM-DD)
  date = parserFormatStandard(valeur);
  if (date) {
    return { success: true, date: debutDeJournee(date), formatted: formaterDate(date) };
  }

  return {
    success: false,
    date: null,
    formatted: null,
    error: `Format de date non reconnu : "${entree.trim()}"`,
  };
}