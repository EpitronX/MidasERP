import { and, eq, lte } from "drizzle-orm";
import { db } from "@/db";
import {
  echeances,
  mouvements,
  parametresFinanciers,
} from "@/db/schema-metier";
import { normaliserSens } from "./export-fec";

export const HORIZONS_JOURS = [30, 60] as const;
export type HorizonJours = (typeof HORIZONS_JOURS)[number];

export type LigneEcheance = {
  dateEcheance: string;
  montant: number | string | null;
  sens: string;
  recurrence: string | null;
  actif: boolean;
};

// Occurrence projetée d'une échéance dans la fenêtre du prévisionnel :
// une échéance ponctuelle donne au plus une occurrence (si sa date tombe
// dans la fenêtre), une échéance récurrente peut en donner plusieurs.
export type OccurrenceProjetee = {
  date: string;
  montant: number;
  sens: "entree" | "sortie";
};

function versNombre(valeur: number | string | null): number {
  if (valeur === null) return 0;
  return typeof valeur === "number" ? valeur : Number(valeur) || 0;
}

function ajouterJours(date: Date, jours: number): Date {
  const resultat = new Date(date);
  resultat.setUTCDate(resultat.getUTCDate() + jours);
  return resultat;
}

function ajouterIntervalle(date: Date, recurrence: string): Date {
  const resultat = new Date(date);
  if (recurrence === "mensuelle") {
    resultat.setUTCMonth(resultat.getUTCMonth() + 1);
  } else if (recurrence === "trimestrielle") {
    resultat.setUTCMonth(resultat.getUTCMonth() + 3);
  } else if (recurrence === "annuelle") {
    resultat.setUTCFullYear(resultat.getUTCFullYear() + 1);
  }
  return resultat;
}

function versCle(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * Logique pure, sans accès base : projette les occurrences d'une échéance
 * (ponctuelle ou récurrente) dans la fenêtre [aujourdHui, aujourdHui +
 * horizonJours], en s'appuyant sur le montant et la date déjà saisis en
 * base (jamais de montant inventé). Une échéance récurrente inactive
 * (actif=false) ou sans montant n'est jamais projetée.
 */
export function projeterOccurrences(
  ligne: LigneEcheance,
  aujourdHui: Date,
  horizonJours: number,
): OccurrenceProjetee[] {
  if (!ligne.actif) return [];
  const montant = versNombre(ligne.montant);
  if (montant === 0) return [];

  // `sens` est un texte libre en base (cf. mouvementSchema,
  // src/lib/validation.ts) : on ne peut pas le comparer strictement à
  // "entree", sinon une valeur telle que "Entrée" ou "recette" serait
  // projetée à contresens. On réutilise normaliserSens (export-fec.ts)
  // qui reconnaît les libellés usuels sans tenir compte de la casse ni
  // des accents. Sens non reconnu : l'échéance n'est PAS projetée — on
  // n'invente jamais de signe pour un montant (comportement sûr, même
  // philosophie que l'export FEC qui classe ces lignes en lacune).
  const sens = normaliserSens(ligne.sens);
  if (sens === null) return [];
  const bornes = {
    debut: versCle(aujourdHui),
    fin: versCle(ajouterJours(aujourdHui, horizonJours)),
  };

  if (!ligne.recurrence) {
    if (
      ligne.dateEcheance >= bornes.debut &&
      ligne.dateEcheance <= bornes.fin
    ) {
      return [{ date: ligne.dateEcheance, montant, sens }];
    }
    return [];
  }

  // Échéance récurrente : avance occurrence par occurrence depuis sa date
  // d'origine jusqu'à atteindre puis dépasser la fenêtre (garde-fou à 500
  // itérations pour ne jamais boucler indéfiniment sur une donnée
  // invalide).
  const occurrences: OccurrenceProjetee[] = [];
  let courante = new Date(`${ligne.dateEcheance}T00:00:00Z`);
  let garde = 0;
  while (versCle(courante) <= bornes.fin && garde < 500) {
    if (versCle(courante) >= bornes.debut) {
      occurrences.push({ date: versCle(courante), montant, sens });
    }
    courante = ajouterIntervalle(courante, ligne.recurrence);
    garde += 1;
  }
  return occurrences;
}

export type PointPrevisionnel = {
  horizonJours: number;
  dateLimite: string;
  entrees: number;
  sorties: number;
  variationNette: number;
  soldeProjete: number;
};

/**
 * Logique pure : construit le prévisionnel à partir du solde actuel et des
 * occurrences déjà projetées (projeterOccurrences), pour chaque horizon
 * demandé.
 */
export function calculerPrevisionnel(
  soldeActuel: number,
  occurrencesParHorizon: Map<number, OccurrenceProjetee[]>,
  aujourdHui: Date,
): PointPrevisionnel[] {
  return HORIZONS_JOURS.map((horizonJours) => {
    const occurrences = occurrencesParHorizon.get(horizonJours) ?? [];
    const entrees = occurrences
      .filter((o) => o.sens === "entree")
      .reduce((acc, o) => acc + o.montant, 0);
    const sorties = occurrences
      .filter((o) => o.sens === "sortie")
      .reduce((acc, o) => acc + o.montant, 0);
    const variationNette = entrees - sorties;
    return {
      horizonJours,
      dateLimite: new Date(aujourdHui.getTime() + horizonJours * 86_400_000)
        .toISOString()
        .slice(0, 10),
      entrees,
      sorties,
      variationNette,
      soldeProjete: soldeActuel + variationNette,
    };
  });
}

export type JaugeReserve = {
  profilOrganisation: "auto_entrepreneur" | "association" | "pme";
  // null = taux non configuré : la jauge reste à 0 plutôt que d'inventer un
  // taux par défaut (voir parametresFinanciers, src/db/schema-metier.ts).
  tauxReserveUrssaf: number | null;
  tauxReserveTva: number | null;
  reserveUrssaf: number;
  reserveTva: number;
  reserveTotale: number;
};

/**
 * Logique pure : calcule la réserve URSSAF/TVA à provisionner sur le solde
 * de trésorerie actuel. Modèle simplifié en attendant le chantier "Gérer
 * les profils d'organisation" (profils multiples par structure) : un seul
 * jeu de taux pour l'instant, affiché à 0 tant qu'il n'est pas configuré.
 * Hors périmètre pour le profil "association" (pas de cotisations
 * URSSAF/TVA par défaut), mais les taux restent appliqués s'ils sont
 * explicitement renseignés, pour ne pas bloquer un cas particulier.
 */
export function calculerJaugeReserve(
  soldeActuel: number,
  parametres: {
    profilOrganisation: "auto_entrepreneur" | "association" | "pme";
    tauxReserveUrssaf: number | string | null;
    tauxReserveTva: number | string | null;
  },
): JaugeReserve {
  const tauxReserveUrssaf =
    parametres.tauxReserveUrssaf === null
      ? null
      : versNombre(parametres.tauxReserveUrssaf);
  const tauxReserveTva =
    parametres.tauxReserveTva === null
      ? null
      : versNombre(parametres.tauxReserveTva);

  const base = Math.max(soldeActuel, 0);
  const reserveUrssaf =
    tauxReserveUrssaf !== null ? base * tauxReserveUrssaf : 0;
  const reserveTva = tauxReserveTva !== null ? base * tauxReserveTva : 0;

  return {
    profilOrganisation: parametres.profilOrganisation,
    tauxReserveUrssaf,
    tauxReserveTva,
    reserveUrssaf,
    reserveTva,
    reserveTotale: reserveUrssaf + reserveTva,
  };
}

export type RapportPrevisionnel = {
  soldeActuel: number;
  points: PointPrevisionnel[];
  jaugeReserve: JaugeReserve;
};

/**
 * Construit le prévisionnel de trésorerie à 30/60 jours et la jauge de
 * réserve URSSAF/TVA, à partir des échéances actives et du solde cumulé
 * des mouvements déjà enregistrés. Lit uniquement des données existantes :
 * aucun montant n'est estimé ou inventé.
 */
export async function obtenirPrevisionnelTresorerie(): Promise<RapportPrevisionnel> {
  const aujourdHui = new Date();
  const horizonMax = Math.max(...HORIZONS_JOURS);
  const dateLimiteMax = ajouterJours(aujourdHui, horizonMax);
  // Une échéance récurrente peut être bien plus ancienne que la fenêtre et
  // continuer à produire des occurrences aujourd'hui (ex. loyer mensuel
  // saisi il y a deux ans) : on ne filtre donc en base que par la borne
  // haute, et on filtre la borne basse occurrence par occurrence dans
  // projeterOccurrences.
  // LIMITATION CONNUE (T-041, hors périmètre de ce fichier) : la lecture
  // ci-dessous est correcte (sens/recurrence/actif sont sélectionnés), mais
  // ces champs ne sont jamais persistés à l'écriture — echeanceSchema
  // (src/lib/validation.ts) les strip au validation et les routes
  // /api/echeances ne les repassent pas aux insert/update. Tant que ce
  // correctif n'est pas fait côté validation + routes, les échéances
  // conservent les valeurs par défaut du schéma (sens="sortie",
  // recurrence=NULL, actif=true) et le prévisionnel ne projette donc ni
  // entrées ni charges récurrentes saisies via le formulaire.
  const [listeMouvements, listeEcheances, [parametres]] = await Promise.all([
    db
      .select({ sens: mouvements.sens, montant: mouvements.montant })
      .from(mouvements),
    db
      .select({
        dateEcheance: echeances.dateEcheance,
        montant: echeances.montant,
        sens: echeances.sens,
        recurrence: echeances.recurrence,
        actif: echeances.actif,
      })
      .from(echeances)
      .where(
        and(
          eq(echeances.actif, true),
          lte(echeances.dateEcheance, versCle(dateLimiteMax)),
        ),
      ),
    db
      .select({
        profilOrganisation: parametresFinanciers.profilOrganisation,
        tauxReserveUrssaf: parametresFinanciers.tauxReserveUrssaf,
        tauxReserveTva: parametresFinanciers.tauxReserveTva,
      })
      .from(parametresFinanciers)
      .limit(1),
  ]);

  // Solde actuel : idem, le sens des mouvements est un texte libre — un
  // sens non reconnu est exclu du calcul (jamais de signe inventé), les
  // valeurs reconnues sont normalisées sans tenir compte de la casse ni
  // des accents.
  const soldeActuel = listeMouvements.reduce((acc, m) => {
    const sens = normaliserSens(m.sens);
    if (sens === null) return acc;
    const montant = versNombre(m.montant);
    return acc + (sens === "entree" ? montant : -montant);
  }, 0);

  const occurrencesParHorizon = new Map<number, OccurrenceProjetee[]>();
  for (const horizonJours of HORIZONS_JOURS) {
    const occurrences = listeEcheances.flatMap((ligne) =>
      projeterOccurrences(ligne, aujourdHui, horizonJours),
    );
    occurrencesParHorizon.set(horizonJours, occurrences);
  }

  const points = calculerPrevisionnel(
    soldeActuel,
    occurrencesParHorizon,
    aujourdHui,
  );

  const jaugeReserve = calculerJaugeReserve(soldeActuel, {
    profilOrganisation: parametres?.profilOrganisation ?? "association",
    tauxReserveUrssaf: parametres?.tauxReserveUrssaf ?? null,
    tauxReserveTva: parametres?.tauxReserveTva ?? null,
  });

  return { soldeActuel, points, jaugeReserve };
}

/**
 * Lit la ligne unique de paramètres financiers, ou des valeurs par défaut
 * si elle n'a jamais été créée (aucune ligne insérée tant que personne n'a
 * configuré la jauge).
 */
export async function obtenirParametresFinanciers() {
  const [parametres] = await db.select().from(parametresFinanciers).limit(1);
  return (
    parametres ?? {
      id: null as string | null,
      profilOrganisation: "association" as const,
      tauxReserveUrssaf: null,
      tauxReserveTva: null,
      updatedAt: null,
    }
  );
}

/**
 * Crée ou met à jour la ligne unique de paramètres financiers (upsert
 * manuel : une seule ligne pour toute l'association, voir
 * parametresFinanciers dans src/db/schema-metier.ts).
 */
export async function enregistrerParametresFinanciers(donnees: {
  profilOrganisation: "auto_entrepreneur" | "association" | "pme";
  tauxReserveUrssaf: number | null;
  tauxReserveTva: number | null;
}) {
  const [existant] = await db
    .select({ id: parametresFinanciers.id })
    .from(parametresFinanciers)
    .limit(1);

  if (!existant) {
    const [cree] = await db
      .insert(parametresFinanciers)
      .values({
        profilOrganisation: donnees.profilOrganisation,
        tauxReserveUrssaf: donnees.tauxReserveUrssaf?.toString() ?? null,
        tauxReserveTva: donnees.tauxReserveTva?.toString() ?? null,
      })
      .returning();
    return cree;
  }

  const [mis_a_jour] = await db
    .update(parametresFinanciers)
    .set({
      profilOrganisation: donnees.profilOrganisation,
      tauxReserveUrssaf: donnees.tauxReserveUrssaf?.toString() ?? null,
      tauxReserveTva: donnees.tauxReserveTva?.toString() ?? null,
      updatedAt: new Date(),
    })
    .where(eq(parametresFinanciers.id, existant.id))
    .returning();
  return mis_a_jour;
}
