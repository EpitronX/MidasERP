/**
 * Prorata temporis comptable — helpers PUR (aucune I/O, aucune dépendance externe).
 *
 * Références (R19) :
 * - ASC 606 (Revenue Recognition) : la comptabilisation des revenus suit
 *   l'exécution (prorata temporis) ; le montant total est réparti
 *   sur les sous-périodes (jours, mois ou années).
 * - NF525 (Inaltérabilité) : aucune part ne peut altérer le total :
 *   la somme des montants = montant total exact (centimes).
 * - Prorata temporis comptable : répartition d'un montant total
 *   proportionnellement à la durée des sous-périodes.
 *
 * Conventions :
 * - Dates : format strict `AAAA-MM-JJ`.
 * - Durée : période `[dateDebut, dateFin)` — la date de fin est exclue.
 * - Arrondis : méthode "largest remainder" (quotas entiers, restes attribués
 *   par ordre décroissant des restes, puis ordre de priorité).
 * - Pourcentages : somme = 100, arrondis à 2 décimales (unités de 0,01 %).
 * - Sortie : chaque entrée correspond à une unité naturelle (jour, mois
 *   ou année) ; periodeDebut/periodeFin sont les bornes de l'unité
 *   naturelle (ex. pour le mode "mensuel", une entrée = un mois).
 */

// ---------------------------------------------------------------------------
// Dates (format strict AAAA-MM-JJ)
// ---------------------------------------------------------------------------

const FORMAT_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function jourDeDate(date: string): number {
  if (typeof date !== "string" || !FORMAT_DATE_RE.test(date)) {
    throw new Error(`Format de date invalide : "${date}" (attendu AAAA-MM-JJ)`);
  }
  const [annee, mois, jour] = date.split("-").map(Number);
  const d = new Date(Date.UTC(annee, mois - 1, jour));
  if (
    d.getUTCFullYear() !== annee ||
    d.getUTCMonth() !== mois - 1 ||
    d.getUTCDate() !== jour
  ) {
    throw new Error(`Date impossible : "${date}"`);
  }
  return Math.floor(d.getTime() / 86_400_000);
}

function dateDeJour(jour: number): string {
  return new Date(jour * 86_400_000).toISOString().slice(0, 10);
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type ModeProrata = "journalier" | "mensuel" | "annuel";

export interface PeriodeProrata {
  periodeDebut: string; // AAAA-MM-JJ
  periodeFin: string;   // AAAA-MM-JJ
  montant: number;      // en € (somme = montantTotal, arrondi centimes)
  pourcent: number;     // 0-100 avec 2 décimales (somme = 100)
}

export interface EvenementProrata {
  id: string;
  montantTotal: number; // en €
  dateDebut: string;    // AAAA-MM-JJ
  dateFin: string;      // AAAA-MM-JJ
}

// ---------------------------------------------------------------------------
// Sous-périodes et allocation (largest remainder)
// ---------------------------------------------------------------------------

interface SousPeriode {
  debut: number; // jour (entier)
  fin: number;   // jour (entier)
  poids: number; // nombre de jours dans [debut, fin)
}

/**
 * Construit les sous-périodes d'une période [debut, fin) selon le mode :
 * - "journalier" : une sous-période par jour ;
 * - "mensuel" : une sous-période par mois (extrémités partielles proratées) ;
 * - "annuel" : une sous-période par année.
 */
function construireSousPeriodes(debut: number, fin: number, mode: ModeProrata): SousPeriode[] {
  if (fin <= debut) {
    throw new Error("La période doit contenir au moins un jour (dateFin doit être postérieure à dateDebut)");
  }
  const sousPeriodes: SousPeriode[] = [];
  if (mode === "journalier") {
    for (let jour = debut; jour < fin; jour++) {
      sousPeriodes.push({ debut: jour, fin: jour + 1, poids: 1 });
    }
    return sousPeriodes;
  }
  // mode "mensuel" | "annuel" : regroupement sur les unités de calendrier
  let cursor = debut;
  while (cursor < fin) {
    const date = new Date(cursor * 86_400_000);
    const annee = date.getUTCFullYear();
    const mois = date.getUTCMonth();
    let uniteDebut: number;
    let uniteFin: number;
    if (mode === "mensuel") {
      uniteDebut = Math.floor(Date.UTC(annee, mois, 1) / 86_400_000);
      uniteFin = Math.floor(Date.UTC(annee, mois + 1, 1) / 86_400_000);
    } else {
      uniteDebut = Math.floor(Date.UTC(annee, 0, 1) / 86_400_000);
      uniteFin = Math.floor(Date.UTC(annee + 1, 0, 1) / 86_400_000);
    }
    const s = Math.max(uniteDebut, cursor);
    const e = Math.min(uniteFin, fin);
    if (e > s) {
      sousPeriodes.push({ debut: s, fin: e, poids: e - s });
    }
    cursor = e;
  }
  return sousPeriodes;
}

/**
 * Aloue des parts entières (total) de manière proportionnelle aux poids,
 * en utilisant la méthode "largest remainder" : on attribue d'abord le
 * quota entier à chaque poste (floor), puis on distribue les parts
 * restantes par ordre décroissant des restes (total * poids_i) mod sommePoids,
 * les égalités étant départées par ordre de priorité (index croissant).
 */
function allocerEntiers(total: number, poids: number[]): number[] {
  if (!Number.isInteger(total) || total < 0) {
    throw new Error("total doit être un entier >= 0");
  }
  if (!Array.isArray(poids) || poids.length === 0) {
    throw new Error("Aucun poids");
  }
  for (const p of poids) {
    if (typeof p !== "number" || !Number.isFinite(p) || p < 0) {
      throw new Error("Les poids doivent être des nombres >= 0");
    }
  }
  const sommePoids = poids.reduce((totalPoids, p) => totalPoids + p, 0);
  if (sommePoids <= 0) {
    throw new Error("Somme des poids doit être > 0");
  }
  const parts = new Array<number>(poids.length).fill(0);
  const residus = new Array<number>(poids.length).fill(0);
  let sommeAttribuee = 0;
  for (let i = 0; i < poids.length; i++) {
    const numer = total * poids[i];
    const quotient = Math.floor(numer / sommePoids);
    parts[i] = quotient;
    residus[i] = numer - quotient * sommePoids;
    sommeAttribuee += quotient;
  }
  const restants = total - sommeAttribuee;
  if (restants > 0) {
    const ordre = poids
      .map((_, i) => i)
      .sort((a, b) => residus[b] - residus[a] || a - b);
    for (let k = 0; k < restants; k++) {
      parts[ordre[k]] += 1;
    }
  }
  return parts;
}

/**
 * Répartit un total (centimes) entre les sous-périodes selon leurs poids.
 * Supporte les totaux négatifs (crédit) : on calcule sur la valeur absolue
 * puis on inverse les signes (la somme des parts = total).
 */
function repartitionEvenement(totalCentimes: number, poids: number[]): number[] {
  if (totalCentimes < 0) {
    return repartitionEvenement(-totalCentimes, poids).map((part) => -part);
  }
  return allocerEntiers(totalCentimes, poids);
}

/**
 * Pourcentages (somme = 100, arrondis à 2 décimales) à partir de poids.
 */
function pourcentagesDepuisPoids(poids: number[]): number[] {
  return allocerEntiers(10000, poids).map((unite) => unite / 100);
}

// ---------------------------------------------------------------------------
// Calcul par événement et agrégation
// ---------------------------------------------------------------------------

function totalCentimesDu(evenement: EvenementProrata): number {
  if (typeof evenement.montantTotal !== "number" || !Number.isFinite(evenement.montantTotal)) {
    throw new Error(`Le montantTotal de l'événement "${evenement.id}" doit être un nombre`);
  }
  return Math.round(evenement.montantTotal * 100);
}

/**
 * Identifie la naturelle d'une sous-période : pour le mode "journalier"
 * c'est le jour ; pour "mensuel" c'est le mois ; pour "annuel" c'est
 * l'année. Utilisée comme clé de regroupement des contributions.
 */
function identiteNaturelle(sp: SousPeriode, mode: ModeProrata): { cle: string; fin: number } {
  if (mode === "journalier") {
    return { cle: dateDeJour(sp.debut), fin: sp.fin };
  }
  const date = new Date(sp.debut * 86_400_000);
  let uniteDebut: number;
  let uniteFin: number;
  if (mode === "mensuel") {
    uniteDebut = Math.floor(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1) / 86_400_000);
    uniteFin = Math.floor(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1) / 86_400_000);
  } else {
    uniteDebut = Math.floor(Date.UTC(date.getUTCFullYear(), 0, 1) / 86_400_000);
    uniteFin = Math.floor(Date.UTC(date.getUTCFullYear() + 1, 0, 1) / 86_400_000);
  }
  return { cle: dateDeJour(uniteDebut), fin: uniteFin };
}

/**
 * Calcule les périodes de sortie pour une liste d'événements (multi-ventes)
 * en mode donné, en agrégeant les contributions par sous-période.
 * Chaque événement est réparti sur ses propres sous-périodes (selon le mode)
 * ; les montants sont ensuite sommés par sous-période (regroupée sur
 * l'identité naturelle de la sous-période).
 */
function calculerParEvenements(evenements: EvenementProrata[], mode: ModeProrata): PeriodeProrata[] {
  if (!Array.isArray(evenements)) {
    throw new Error("La liste d'événements doit être un tableau");
  }
  if (evenements.length === 0) {
    return [];
  }
  // contributions : identité naturelle de la sous-période (jour, mois ou année) → centimes
  const contributions = new Map<string, number>();
  const finParCle = new Map<string, number>();
  const poidsParCle = new Map<string, number>();
  for (const evenement of evenements) {
    if (!evenement || typeof evenement !== "object") {
      throw new Error("Événement invalide");
    }
    const debut = jourDeDate(evenement.dateDebut);
    const fin = jourDeDate(evenement.dateFin);
    if (fin <= debut) {
      throw new Error(`La période de l'événement "${evenement.id}" doit contenir au moins un jour`);
    }
    const totalCentimes = totalCentimesDu(evenement);
    const sousPeriodes = construireSousPeriodes(debut, fin, mode);
    const poids = sousPeriodes.map((sp) => sp.poids);
    const parts = repartitionEvenement(totalCentimes, poids);
    for (let i = 0; i < sousPeriodes.length; i++) {
      const identite = identiteNaturelle(sousPeriodes[i], mode);
      const cle = identite.cle;
      contributions.set(cle, (contributions.get(cle) ?? 0) + parts[i]);
      if (!finParCle.has(cle)) {
        finParCle.set(cle, identite.fin);
      }
      poidsParCle.set(cle, (poidsParCle.get(cle) ?? 0) + sousPeriodes[i].poids);
    }
  }
  const cles = Array.from(contributions.keys()).sort();
  const pourcentages = pourcentagesDepuisPoids(cles.map((cle) => poidsParCle.get(cle) ?? 0));
  return cles.map((cle, index) => {
    const fin = finParCle.get(cle) ?? jourDeDate(cle) + 1;
    return {
      periodeDebut: cle,
      periodeFin: dateDeJour(fin),
      montant: (contributions.get(cle) ?? 0) / 100,
      pourcent: pourcentages[index],
    };
  });
}

// ---------------------------------------------------------------------------
// API publique
// ---------------------------------------------------------------------------

/**
 * Répartit un montant total sur une période [dateDebut, dateFin)
 * par sous-périodes journalières (un jour par sous-période).
 *
 * Si `dateReferenceDebut` / `dateReferenceFin` sont fournis, ils
 * remplacent les bornes de la période (la période effective est
 * [dateReferenceDebut, dateReferenceFin]).
 */
export function calculerProrataJournalier(
  montantTotal: number,
  dateDebut: string,
  dateFin: string,
  dateReferenceDebut?: string,
  dateReferenceFin?: string,
): PeriodeProrata[] {
  const debut = dateReferenceDebut ?? dateDebut;
  const fin = dateReferenceFin ?? dateFin;
  const evenement: EvenementProrata = {
    id: "evenement",
    montantTotal,
    dateDebut: debut,
    dateFin: fin,
  };
  return calculerParEvenements([evenement], "journalier");
}

/**
 * Répartit un montant total sur une période [dateDebut, dateFin)
 * par sous-périodes mensuelles (extrémités partielles proratées).
 *
 * Si `jourFacturation` est fourni, il remplace la date de début de la
 * période (jour de la première période de facturation).
 */
export function calculerProrataMensuel(
  montantTotal: number,
  dateDebut: string,
  dateFin: string,
  jourFacturation?: string,
): PeriodeProrata[] {
  const debut = jourFacturation ?? dateDebut;
  return calculerParEvenements(
    [{ id: "evenement", montantTotal, dateDebut: debut, dateFin }],
    "mensuel",
  );
}

/**
 * Répartit un montant total sur une période [dateDebut, dateFin)
 * par sous-périodes annuelles.
 */
export function calculerProrataAnnuelle(
  montantTotal: number,
  dateDebut: string,
  dateFin: string,
): PeriodeProrata[] {
  return calculerParEvenements(
    [{ id: "evenement", montantTotal, dateDebut, dateFin }],
    "annuel",
  );
}

/**
 * Calcule le prorata pour plusieurs événements (multi-ventes) en mode
 * "journalier", "mensuel" ou "annuel". Les montants sont agrégés par
 * sous-période ; la somme des montants = somme des montantTotal.
 */
export function calculerProrataMulti(
  evenements: EvenementProrata[],
  mode: ModeProrata = "journalier",
): PeriodeProrata[] {
  return calculerParEvenements(evenements, mode);
}

/**
 * Répartit un montant total (centimes) entre les parts selon les ratios.
 * Les ratios sont des poids : la somme n'est pas requise (renormalisation),
 * chaque part est proportionnelle au ratio.
 * La somme des parts = montantTotal (somme des parts = total exact, NF525).
 */
export function repartirMontant(montantTotal: number, ratios: number[]): number[] {
  if (!Number.isInteger(montantTotal) || montantTotal < 0) {
    throw new Error("montantTotal doit être un entier >= 0 (centimes)");
  }
  if (!Array.isArray(ratios) || ratios.length === 0) {
    throw new Error("Au moins un ratio est requis");
  }
  for (const ratio of ratios) {
    if (typeof ratio !== "number" || !Number.isFinite(ratio) || ratio < 0) {
      throw new Error("Les ratios doivent être des nombres >= 0");
    }
  }
  const somme = ratios.reduce((total, ratio) => total + ratio, 0);
  if (somme <= 0) {
    throw new Error("Somme des ratios doit être > 0");
  }
  return allocerEntiers(montantTotal, ratios);
}
