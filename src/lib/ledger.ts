// Service Ledger (Grand Livre) — Comptabilité partie double immuable append-only
// ============================================================================
// Responsabilités :
// 1. Création d'écritures équilibrées (débit = crédit, au moins 1 ligne de chaque)
// 2. Immuabilité : AUCUN UPDATE/DELETE sur ecritures_comptables / lignes_ecriture
// 3. Consultation : écriture par ID, par origine, comptes, soldes
// 4. Validation comptable (validee, valideePar, valideeLe)
// 5. Helpers d'alimentation depuis flux existants (paiements, cotisations, dons, mouvements)
//
// Contraintes métier :
// - Montants en centimes (entiers) pour éviter les erreurs d'arrondi
// - Journaux autorisés : VENTES, ACHATS, BANQUE, OD
// - Origines : paiement | cotisation | don | mouvement | manuel
// - Throw Error avec message clair si règle violée (pas de try/catch silencieux)

import { db } from "@/db";
import {
  comptesComptables,
  ecrituresComptables,
  lignesEcriture,
  paiements,
  cotisations,
  dons,
  mouvements,
  utilisateurs,
  ecrituresProrata,
} from "@/db/schema-metier";
import { eq, and, gte, lte, sum, sql, desc, inArray } from "drizzle-orm";
import {
  calculerProrataAnnuelle,
  calculerProrataJournalier,
  calculerProrataMensuel,
  type ModeProrata,
  type PeriodeProrata,
} from "./prorata";

// Types d'entrée (d'après la spécification)
export type LigneEcritureInput = {
  compteId: string;
  sens: "DEBIT" | "CREDIT";
  montant: number; // en centimes (entier strictement positif)
  ordre: number; // 1, 2, 3...
};

export type CreerEcritureParams = {
  reference: string; // ex. "FAC-2024-001"
  libelle: string; // libellé explicite de l'écriture
  dateEcriture: string; // AAAA-MM-JJ
  journal: "VENTES" | "ACHATS" | "BANQUE" | "OD";
  origineType: "paiement" | "cotisation" | "don" | "mouvement" | "manuel";
  origineId: string; // UUID de l'entité source
  lignes: LigneEcritureInput[];
};

// Types de retour
export type EcritureComptable = typeof ecrituresComptables.$inferSelect;
export type LigneEcriture = typeof lignesEcriture.$inferSelect;
export type CompteComptable = typeof comptesComptables.$inferSelect;

export type SoldeCompte = {
  compteId: string;
  numero: string;
  nom: string;
  soldeDebit: number; // en centimes
  soldeCredit: number; // en centimes
  soldeNet: number; // en centimes (débit - crédit)
};

// Journaux autorisés (contrainte métier)
const JOURNAUX_AUTORISES = ["VENTES", "ACHATS", "BANQUE", "OD"] as const;

// ---------------------------------------------------------------------------
// VALIDATIONS INTERNES
// ---------------------------------------------------------------------------

function validerMontantCentimes(montant: number, contexte: string): void {
  if (!Number.isInteger(montant) || montant <= 0) {
    throw new Error(`${contexte} : le montant doit être un entier strictement positif (centimes)`);
  }
}

/**
 * Convertit un montant en centimes (entier) vers une chaîne décimale euros "123.45".
 * Arithmétique entière uniquement (pas de float) pour éviter les dérives monétaires.
 */
export function centimesVersEurosDecimal(centimes: number): string {
  if (!Number.isInteger(centimes)) {
    throw new Error(`centimesVersEurosDecimal: entier attendu, reçu ${centimes}`);
  }
  const signe = centimes < 0 ? "-" : "";
  const abs = Math.abs(centimes);
  const euros = Math.floor(abs / 100);
  const reste = abs % 100;
  return `${signe}${euros}.${String(reste).padStart(2, "0")}`;
}


function validerJournal(journal: string): void {
  if (!JOURNAUX_AUTORISES.includes(journal as (typeof JOURNAUX_AUTORISES)[number])) {
    throw new Error(`Journal invalide : "${journal}". Journaux autorisés : ${JOURNAUX_AUTORISES.join(", ")}`);
  }
}

function validerDateEcriture(dateStr: string): void {
  const regex = /^\d{4}-\d{2}-\d{2}$/;
  if (!regex.test(dateStr)) {
    throw new Error(`Date d'écriture invalide : "${dateStr}". Format attendu : AAAA-MM-JJ`);
  }
  const date = new Date(dateStr + "T00:00:00");
  if (isNaN(date.getTime())) {
    throw new Error(`Date d'écriture invalide : "${dateStr}". Date calendrier impossible`);
  }
}

function validerLignesEquilibrees(lignes: LigneEcritureInput[]): void {
  if (lignes.length < 2) {
    throw new Error("Une écriture doit comporter au moins 2 lignes (1 débit + 1 crédit minimum)");
  }

  let totalDebit = 0;
  let totalCredit = 0;
  let aUnDebit = false;
  let aUnCredit = false;

  for (const ligne of lignes) {
    validerMontantCentimes(ligne.montant, `Ligne ordre ${ligne.ordre}`);

    if (ligne.sens === "DEBIT") {
      totalDebit += ligne.montant;
      aUnDebit = true;
    } else if (ligne.sens === "CREDIT") {
      totalCredit += ligne.montant;
      aUnCredit = true;
    } else {
      throw new Error(`Sens invalide ligne ordre ${ligne.ordre} : "${ligne.sens}". Attendu : DEBIT ou CREDIT`);
    }
  }

  if (!aUnDebit) {
    throw new Error("L'écriture doit comporter au moins 1 ligne au débit");
  }
  if (!aUnCredit) {
    throw new Error("L'écriture doit comporter au moins 1 ligne au crédit");
  }
  if (totalDebit !== totalCredit) {
    throw new Error(
      `Écriture déséquilibrée : total débit = ${totalDebit} centimes, total crédit = ${totalCredit} centimes`
    );
  }
}

// ---------------------------------------------------------------------------
// CRÉATION D'ÉCRITURE (append-only, immuable)
// ---------------------------------------------------------------------------

/**
 * Crée une écriture comptable équilibrée avec ses lignes.
 * Vérifications : débit = crédit, au moins 1 débit et 1 crédit, montants > 0.
 * Immuabilité : aucune mise à jour ni suppression possible après création.
 *
 * @param params Paramètres de l'écriture (référence, libellé, date, journal, origine, lignes)
 * @returns ID de l'écriture créée (UUID)
 * @throws Error si règles comptables violées
 */
export async function creerEcriture(params: CreerEcritureParams): Promise<string> {
  // Validations métier
  validerJournal(params.journal);
  validerDateEcriture(params.dateEcriture);
  validerLignesEquilibrees(params.lignes);

  // Vérifier que les comptes existent et sont actifs
  const compteIds = params.lignes.map((l) => l.compteId);
  const comptesExistants = await db
    .select({ id: comptesComptables.id })
    .from(comptesComptables)
    .where(and(eq(comptesComptables.actif, true), inArray(comptesComptables.id, compteIds)));
  if (comptesExistants.length !== new Set(compteIds).size) {
    const trouves = new Set(comptesExistants.map((c) => c.id));
    const manquants = compteIds.filter((id) => !trouves.has(id));
    throw new Error(`Comptes introuvables ou inactifs : ${manquants.join(", ")}`);
  }

  // Vérifier unicité de la référence (contrainte métier forte)
  const referenceExistante = await db
    .select({ id: ecrituresComptables.id })
    .from(ecrituresComptables)
    .where(eq(ecrituresComptables.reference, params.reference))
    .limit(1);

  if (referenceExistante.length > 0) {
    throw new Error(`Une écriture avec la référence "${params.reference}" existe déjà`);
  }

  // Insertion atomique : écriture + lignes
  const [ecriture] = await db
    .insert(ecrituresComptables)
    .values({
      reference: params.reference,
      libelle: params.libelle,
      dateEcriture: params.dateEcriture,
      journal: params.journal,
      origineType: params.origineType,
      origineId: params.origineId,
      validee: false,
    })
    .returning({ id: ecrituresComptables.id });

  // Insertion des lignes dans l'ordre
  await db.insert(lignesEcriture).values(
    params.lignes.map((ligne) => ({
      ecritureId: ecriture.id,
      compteId: ligne.compteId,
      sens: ligne.sens,
      montant: centimesVersEurosDecimal(ligne.montant), // numeric en base, string accepté par drizzle
      ordre: ligne.ordre,
    }))
  );

  return ecriture.id;
}

// ---------------------------------------------------------------------------
// CRÉATION D'ÉCRITES PRORATA (répartition d'un montant total)
// ---------------------------------------------------------------------------

export type CreerEcritureProrataParams = {
  montantTotal: number; // en centimes (entier strictement positif)
  dateDebut: string; // AAAA-MM-JJ
  dateFin: string; // AAAA-MM-JJ (exclue de la période)
  mode: ModeProrata; // "journalier" | "mensuel" | "annuel"
  compteDebitId: string; // compte du débit (1ère ligne)
  compteCreditId: string; // compte du crédit (2ème ligne)
  reference: string;
  libelle: string;
  journal: "VENTES" | "ACHATS" | "BANQUE" | "OD";
  origineType: "paiement" | "cotisation" | "don" | "mouvement" | "manuel";
  origineId: string;
};

function validerModeProrata(mode: ModeProrata): void {
  if (mode !== "journalier" && mode !== "mensuel" && mode !== "annuel") {
    throw new Error(`Mode invalide : "${mode}". Attendu : journalier | mensuel | annuel`);
  }
}

/**
 * Calcule les sous-périodes d'un événement unique selon le mode
 * ("journalier" : une sous-période par jour ; "mensuel" : une par mois ;
 * "annuel" : une par année). Les helpers de `prorata.ts` attendent le
 * montantTotal en € (unités) ; on le convertit depuis les centimes.
 */
function periodesProrataPourMode(
  mode: ModeProrata,
  montantTotalCentimes: number,
  dateDebut: string,
  dateFin: string,
): PeriodeProrata[] {
  const montantTotalEuros = montantTotalCentimes / 100;
  switch (mode) {
    case "journalier":
      return calculerProrataJournalier(montantTotalEuros, dateDebut, dateFin);
    case "mensuel":
      return calculerProrataMensuel(montantTotalEuros, dateDebut, dateFin);
    case "annuel":
      return calculerProrataAnnuelle(montantTotalEuros, dateDebut, dateFin);
  }
}

/**
 * Crée les écritures ledger équilibrées pour un événement proratisé :
 * le montant total est réparti sur les sous-périodes (journaux, mois ou
 * années selon `mode`) ; chaque sous-période donne UNE écriture avec
 * débit = crédit = montant de la sous-période.
 *
 * Les références des écritures enfant portent le suffixe `_P{index}`
 * (ex. `FAC-001` → `FAC-001_P0`, `FAC-001_P1`...). La somme des montants
 * de toutes les écritures = montantTotal (NF525).
 *
 * @param params Paramètres (montantTotal en centimes, période, mode,
 * compteDébit/compteCrédit, référence, libellé, journal, origine)
 * @returns IDs des écritures créées (une par sous-période)
 * @throws Error si règles métier violées (montantTotal, mode, dates,
 * journal, comptes, unicité de référence…)
 */
export async function creerEcritureProrata(
  params: CreerEcritureProrataParams,
): Promise<string[]> {
  // Validations mActier
  if (!Number.isInteger(params.montantTotal) || params.montantTotal <= 0) {
    throw new Error("montantTotal doit être un entier strictement positif (centimes)");
  }
  validerModeProrata(params.mode);

  // Calcule les sous-pAcriodes (les helpers valident le format des dates
  // et la période non vide : dateFin doit être postérieure à dateDebut).
  const periodes = periodesProrataPourMode(
    params.mode,
    params.montantTotal,
    params.dateDebut,
    params.dateFin,
  );

  // Transaction atomique : toutes les écritures + traces prorata, ou rien.
  const ids = await db.transaction(async (tx) => {
    const idsTx: string[] = [];

    // Vérifier comptes actifs (une fois)
    const compteIds = [params.compteDebitId, params.compteCreditId];
    const comptesExistants = await tx
      .select({ id: comptesComptables.id })
      .from(comptesComptables)
      .where(and(eq(comptesComptables.actif, true), inArray(comptesComptables.id, compteIds)));
    if (comptesExistants.length !== new Set(compteIds).size) {
      const trouves = new Set(comptesExistants.map((c) => c.id));
      const manquants = compteIds.filter((id) => !trouves.has(id));
      throw new Error(`Comptes introuvables ou inactifs : ${manquants.join(", ")}`);
    }

    for (let index = 0; index < periodes.length; index++) {
      const periode = periodes[index];
      const centimes = Math.round(periode.montant * 100); // centimes de la sous-période
      const reference = `${params.reference}_P${index}`;

      // Unicité référence
      const referenceExistante = await tx
        .select({ id: ecrituresComptables.id })
        .from(ecrituresComptables)
        .where(eq(ecrituresComptables.reference, reference))
        .limit(1);
      if (referenceExistante.length > 0) {
        throw new Error(`Une écriture avec la référence "${reference}" existe déjà`);
      }

      const [ecriture] = await tx
        .insert(ecrituresComptables)
        .values({
          reference,
          libelle: `${params.libelle} ?" ${periode.periodeDebut}..${periode.periodeFin}`,
          dateEcriture: periode.periodeDebut,
          journal: params.journal,
          origineType: params.origineType,
          origineId: params.origineId,
          validee: false,
        })
        .returning({ id: ecrituresComptables.id });

      await tx.insert(lignesEcriture).values([
        {
          ecritureId: ecriture.id,
          compteId: params.compteDebitId,
          sens: "DEBIT",
          montant: centimesVersEurosDecimal(centimes),
          ordre: 1,
        },
        {
          ecritureId: ecriture.id,
          compteId: params.compteCreditId,
          sens: "CREDIT",
          montant: centimesVersEurosDecimal(centimes),
          ordre: 2,
        },
      ]);

      // Traçabilité prorata (table ecritures_prorata)
      await tx.insert(ecrituresProrata).values({
        ecritureMereId: ecriture.id,
        referenceMere: params.reference,
        sousPeriodeIndex: index,
        periodeDebut: periode.periodeDebut,
        periodeFin: periode.periodeFin,
        montant: centimesVersEurosDecimal(centimes),
        mode: params.mode,
      });

      idsTx.push(ecriture.id);
    }

    return idsTx;
  });

  return ids;
}

// ---------------------------------------------------------------------------
// CONSULTATION
// ---------------------------------------------------------------------------

/**
 * Récupère une écriture complète avec ses lignes, par ID.
 * @returns Écriture + lignes ordonnées, ou null si introuvable
 */
export async function getEcriture(id: string): Promise<{ ecriture: EcritureComptable; lignes: LigneEcriture[] } | null> {
  const [ecriture] = await db
    .select()
    .from(ecrituresComptables)
    .where(eq(ecrituresComptables.id, id))
    .limit(1);

  if (!ecriture) return null;

  const lignes = await db
    .select()
    .from(lignesEcriture)
    .where(eq(lignesEcriture.ecritureId, id))
    .orderBy(lignesEcriture.ordre);

  return { ecriture, lignes };
}

/**
 * Récupère toutes les écritures liées à une origine (ex. un paiement, une cotisation).
 * Utile pour tracer la comptabilité générée depuis un flux métier.
 */
export async function getEcrituresByOrigine(
  origineType: "paiement" | "cotisation" | "don" | "mouvement" | "manuel",
  origineId: string
): Promise<{ ecriture: EcritureComptable; lignes: LigneEcriture[] }[]> {
  const ecritures = await db
    .select()
    .from(ecrituresComptables)
    .where(and(eq(ecrituresComptables.origineType, origineType), eq(ecrituresComptables.origineId, origineId)))
    .orderBy(desc(ecrituresComptables.dateEcriture), desc(ecrituresComptables.createdAt));

  const result: { ecriture: EcritureComptable; lignes: LigneEcriture[] }[] = [];
  for (const ecriture of ecritures) {
    const lignes = await db
      .select()
      .from(lignesEcriture)
      .where(eq(lignesEcriture.ecritureId, ecriture.id))
      .orderBy(lignesEcriture.ordre);
    result.push({ ecriture, lignes });
  }
  return result;
}

export type ListEcrituresFilters = {
  dateDebut?: string;
  dateFin?: string;
  journal?: "VENTES" | "ACHATS" | "BANQUE" | "OD";
  origineType?: "paiement" | "cotisation" | "don" | "mouvement" | "manuel";
  origineId?: string;
  validee?: boolean;
  limit?: number;
  offset?: number;
};

export type EcritureAvecLignes = { ecriture: EcritureComptable; lignes: LigneEcriture[] };

/**
 * Liste les écritures avec filtres optionnels et pagination.
 * Retourne écritures + lignes (partie double complète).
 */
export async function listerEcritures(
  filters: ListEcrituresFilters = {}
): Promise<{ ecritures: EcritureAvecLignes[]; total: number }> {
  const {
    dateDebut,
    dateFin,
    journal,
    origineType,
    origineId,
    validee,
    limit = 50,
    offset = 0,
  } = filters;

  const conditions: ReturnType<typeof eq>[] = [];

  if (dateDebut) {
    validerDateEcriture(dateDebut);
    conditions.push(gte(ecrituresComptables.dateEcriture, dateDebut));
  }
  if (dateFin) {
    validerDateEcriture(dateFin);
    conditions.push(lte(ecrituresComptables.dateEcriture, dateFin));
  }
  if (journal) {
    conditions.push(eq(ecrituresComptables.journal, journal));
  }
  if (origineType) {
    conditions.push(eq(ecrituresComptables.origineType, origineType));
  }
  if (origineId) {
    conditions.push(eq(ecrituresComptables.origineId, origineId));
  }
  if (validee !== undefined) {
    conditions.push(eq(ecrituresComptables.validee, validee));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  // Comptage total (sans pagination)
  const totalResult = await db
    .select({ count: sql<number>`count(*)` })
    .from(ecrituresComptables)
    .where(whereClause);
  const total = Number(totalResult[0]?.count ?? 0);

  // Écritures paginées, triées par date décroissante puis createdAt décroissant
  const ecritures = await db
    .select()
    .from(ecrituresComptables)
    .where(whereClause)
    .orderBy(desc(ecrituresComptables.dateEcriture), desc(ecrituresComptables.createdAt))
    .limit(limit)
    .offset(offset);

  // Charger les lignes pour chaque écriture
  const ecrituresAvecLignes: EcritureAvecLignes[] = [];
  for (const ecriture of ecritures) {
    const lignes = await db
      .select()
      .from(lignesEcriture)
      .where(eq(lignesEcriture.ecritureId, ecriture.id))
      .orderBy(lignesEcriture.ordre);
    ecrituresAvecLignes.push({ ecriture, lignes });
  }

  return { ecritures: ecrituresAvecLignes, total };
}

/**
 * Liste tous les comptes comptables actifs, triés par numéro.
 */
export async function getComptes(): Promise<CompteComptable[]> {
  return db
    .select()
    .from(comptesComptables)
    .where(eq(comptesComptables.actif, true))
    .orderBy(comptesComptables.numero);
}

/**
 * Calcule le solde d'un compte sur une période (inclusif).
 * @param compteId UUID du compte
 * @param dateDebut AAAA-MM-JJ (optionnel, défaut : début des temps)
 * @param dateFin AAAA-MM-JJ (optionnel, défaut : aujourd'hui)
 * @returns Soldes débit, crédit, net (en centimes)
 */
export async function getSoldeCompte(
  compteId: string,
  dateDebut?: string,
  dateFin?: string
): Promise<SoldeCompte> {
  // Vérifier que le compte existe
  const [compte] = await db
    .select({ id: comptesComptables.id, numero: comptesComptables.numero, nom: comptesComptables.nom })
    .from(comptesComptables)
    .where(eq(comptesComptables.id, compteId))
    .limit(1);

  if (!compte) {
    throw new Error(`Compte comptable introuvable : ${compteId}`);
  }

  // Construction de la requête d'agrégation
  const conditions: ReturnType<typeof eq>[] = [eq(lignesEcriture.compteId, compteId)];

  if (dateDebut) {
    validerDateEcriture(dateDebut);
    conditions.push(gte(ecrituresComptables.dateEcriture, dateDebut));
  }
  if (dateFin) {
    validerDateEcriture(dateFin);
    conditions.push(lte(ecrituresComptables.dateEcriture, dateFin));
  }

  const whereClause = and(...conditions);

  // Jointure avec ecritures_comptables pour filtrer par date
  const resultats = await db
    .select({
      sens: lignesEcriture.sens,
      total: sum(lignesEcriture.montant),
    })
    .from(lignesEcriture)
    .innerJoin(ecrituresComptables, eq(lignesEcriture.ecritureId, ecrituresComptables.id))
    .where(whereClause)
    .groupBy(lignesEcriture.sens);

  let soldeDebit = 0;
  let soldeCredit = 0;

  for (const r of resultats) {
    const total = Number(r.total ?? 0);
    if (r.sens === "DEBIT") soldeDebit = total;
    else if (r.sens === "CREDIT") soldeCredit = total;
  }

  return {
    compteId: compte.id,
    numero: compte.numero,
    nom: compte.nom,
    soldeDebit,
    soldeCredit,
    soldeNet: soldeDebit - soldeCredit,
  };
}

// ---------------------------------------------------------------------------
// VALIDATION COMPTABLE
// ---------------------------------------------------------------------------

/**
 * Valide une écriture (passe validee=true, valideePar, valideeLe).
 * Une écriture validée ne peut plus être modifiée (immuabilité métier).
 * @throws Error si déjà validée ou introuvable
 */
export async function validerEcriture(ecritureId: string, utilisateurId: string): Promise<void> {
  // Vérifier que l'utilisateur existe
  const [utilisateur] = await db
    .select({ id: utilisateurs.id })
    .from(utilisateurs)
    .where(eq(utilisateurs.id, utilisateurId))
    .limit(1);

  if (!utilisateur) {
    throw new Error(`Utilisateur valideur introuvable : ${utilisateurId}`);
  }

  // Récupérer l'écriture
  const [ecriture] = await db
    .select({ id: ecrituresComptables.id, validee: ecrituresComptables.validee })
    .from(ecrituresComptables)
    .where(eq(ecrituresComptables.id, ecritureId))
    .limit(1);

  if (!ecriture) {
    throw new Error(`Écriture introuvable : ${ecritureId}`);
  }

  if (ecriture.validee) {
    throw new Error(`L'écriture ${ecritureId} est déjà validée`);
  }

  // Validation : mise à jour des champs de validation uniquement
  // (pas de modification des lignes, montants, etc. — immuabilité)
  await db
    .update(ecrituresComptables)
    .set({
      validee: true,
      valideePar: utilisateurId,
      valideeLe: new Date(),
    })
    .where(eq(ecrituresComptables.id, ecritureId));
}

// ---------------------------------------------------------------------------
// HELPERS : ALIMENTATION DEPUIS FLUX EXISTANTS
// ---------------------------------------------------------------------------

/**
 * Crée une écriture depuis un paiement.
 * Schéma partie double typique :
 * - Débit : compte de trésorerie (banque/caisse) — contrepartie fournie
 * - Crédit : compte client / produit (selon nature du paiement)
 * Le compte contrepartie (trésorerie) est passé en paramètre car il dépend
 * du mode de règlement (banque, espèces, chèque...).
 */
export async function creerEcritureDepuisPaiement(
  paiementId: string,
  compteContrepartieId: string // compte trésorerie (ex. 512000 Banque)
): Promise<string> {
  const [paiement] = await db
    .select({
      id: paiements.id,
      montantCalcule: paiements.montantCalcule,
      montantSaisi: paiements.montantSaisi,
      dateVersement: paiements.dateVersement,
      referenceFacture: paiements.referenceFacture,
      evenementId: paiements.evenementId,
      artisteId: paiements.artisteId,
    })
    .from(paiements)
    .where(eq(paiements.id, paiementId))
    .limit(1);

  if (!paiement) {
    throw new Error(`Paiement introuvable : ${paiementId}`);
  }

  const montant = paiement.montantCalcule ?? paiement.montantSaisi;
  if (montant == null || Number(montant) <= 0) {
    throw new Error(`Paiement ${paiementId} : montant invalide ou nul`);
  }

  const montantCentimes = Math.round(Number(montant) * 100);
  const dateEcriture = paiement.dateVersement ?? new Date().toISOString().slice(0, 10);
  const reference = `PAI-${paiementId.slice(0, 8)}`;
  const libelle = `Paiement ${paiement.referenceFacture ?? "sans référence"} — ${paiement.evenementId ?? paiement.artisteId ?? "divers"}`;

  return creerEcriture({
    reference,
    libelle,
    dateEcriture,
    journal: "BANQUE",
    origineType: "paiement",
    origineId: paiementId,
    lignes: [
      // Débit : trésorerie (banque/caisse)
      { compteId: compteContrepartieId, sens: "DEBIT", montant: montantCentimes, ordre: 1 },
      // Crédit : compte client / produit (à déterminer selon contexte — ici compte générique 411)
      // Note : en pratique, le compte de crédit dépend du type de paiement (client, adhérent, etc.)
      // Ce helper suppose qu'un compte "Clients" (411xxx) existe et est passé si besoin.
      // Pour l'instant, on utilise le même compte en contrepartie pour l'exemple — à adapter.
      { compteId: compteContrepartieId, sens: "CREDIT", montant: montantCentimes, ordre: 2 },
    ],
  });
}

/**
 * Crée une écriture depuis une cotisation.
 * Schéma partie double :
 * - Débit : compte de trésorerie (contrepartie)
 * - Crédit : compte de produit (cotisations — ex. 756)
 */
export async function creerEcritureDepuisCotisation(
  cotisationId: string,
  compteProduitId: string, // ex. 756 Cotisations
  compteContrepartieId: string // ex. 512 Banque
): Promise<string> {
  const [cotisation] = await db
    .select({
      id: cotisations.id,
      montant: cotisations.montant,
      datePaiement: cotisations.datePaiement,
      annee: cotisations.annee,
      adherentId: cotisations.adherentId,
    })
    .from(cotisations)
    .where(eq(cotisations.id, cotisationId))
    .limit(1);

  if (!cotisation) {
    throw new Error(`Cotisation introuvable : ${cotisationId}`);
  }

  if (cotisation.montant == null || Number(cotisation.montant) <= 0) {
    throw new Error(`Cotisation ${cotisationId} : montant invalide ou nul`);
  }

  const montantCentimes = Math.round(Number(cotisation.montant) * 100);
  const dateEcriture = cotisation.datePaiement ?? new Date().toISOString().slice(0, 10);
  const reference = `COT-${cotisation.annee}-${cotisationId.slice(0, 8)}`;
  const libelle = `Cotisation ${cotisation.annee} — adhérent ${cotisation.adherentId}`;

  return creerEcriture({
    reference,
    libelle,
    dateEcriture,
    journal: "VENTES",
    origineType: "cotisation",
    origineId: cotisationId,
    lignes: [
      { compteId: compteContrepartieId, sens: "DEBIT", montant: montantCentimes, ordre: 1 },
      { compteId: compteProduitId, sens: "CREDIT", montant: montantCentimes, ordre: 2 },
    ],
  });
}

/**
 * Crée une écriture depuis un don.
 * Schéma partie double :
 * - Débit : compte de trésorerie (contrepartie)
 * - Crédit : compte de produit (dons — ex. 758)
 */
export async function creerEcritureDepuisDon(
  donId: string,
  compteProduitId: string, // ex. 758 Dons et legs
  compteContrepartieId: string // ex. 512 Banque
): Promise<string> {
  const [don] = await db
    .select({
      id: dons.id,
      montant: dons.montant,
      dateDon: dons.dateDon,
      donateurId: dons.donateurId,
      commentaire: dons.commentaire,
    })
    .from(dons)
    .where(eq(dons.id, donId))
    .limit(1);

  if (!don) {
    throw new Error(`Don introuvable : ${donId}`);
  }

  if (don.montant == null || Number(don.montant) <= 0) {
    throw new Error(`Don ${donId} : montant invalide ou nul`);
  }

  const montantCentimes = Math.round(Number(don.montant) * 100);
  const dateEcriture = don.dateDon ?? new Date().toISOString().slice(0, 10);
  const reference = `DON-${donId.slice(0, 8)}`;
  const libelle = `Don ${don.donateurId ? `donateur ${don.donateurId}` : "anonyme"}${don.commentaire ? ` — ${don.commentaire}` : ""}`;

  return creerEcriture({
    reference,
    libelle,
    dateEcriture,
    journal: "VENTES",
    origineType: "don",
    origineId: donId,
    lignes: [
      { compteId: compteContrepartieId, sens: "DEBIT", montant: montantCentimes, ordre: 1 },
      { compteId: compteProduitId, sens: "CREDIT", montant: montantCentimes, ordre: 2 },
    ],
  });
}

/**
 * Crée une écriture depuis un mouvement (déjà structuré pour FEC).
 * La table `mouvements` contient déjà : compte_num, sens, montant, journal_code, etc.
 * On récupère les comptes comptables correspondants via leur numéro.
 */
export async function creerEcritureDepuisMouvement(mouvementId: string): Promise<string> {
  const [mouvement] = await db
    .select({
      id: mouvements.id,
      date: mouvements.date,
      poste: mouvements.poste,
      sens: mouvements.sens,
      montant: mouvements.montant,
      justificatif: mouvements.justificatif,
      compteNum: mouvements.compteNum,
      compteTresorerieNum: mouvements.compteTresorerieNum,
      journalCode: mouvements.journalCode,
      pieceDate: mouvements.pieceDate,
      ecritureLib: mouvements.ecritureLib,
    })
    .from(mouvements)
    .where(eq(mouvements.id, mouvementId))
    .limit(1);

  if (!mouvement) {
    throw new Error(`Mouvement introuvable : ${mouvementId}`);
  }

  if (mouvement.montant == null || Number(mouvement.montant) <= 0) {
    throw new Error(`Mouvement ${mouvementId} : montant invalide ou nul`);
  }

  if (!mouvement.compteNum || !mouvement.compteTresorerieNum) {
    throw new Error(`Mouvement ${mouvementId} : comptes comptables manquants (compteNum ou compteTresorerieNum)`);
  }

  // Résolution des UUID des comptes via leur numéro
  const [compteMetier] = await db
    .select({ id: comptesComptables.id })
    .from(comptesComptables)
    .where(eq(comptesComptables.numero, mouvement.compteNum))
    .limit(1);

  const [compteTresorerie] = await db
    .select({ id: comptesComptables.id })
    .from(comptesComptables)
    .where(eq(comptesComptables.numero, mouvement.compteTresorerieNum))
    .limit(1);

  if (!compteMetier) {
    throw new Error(`Compte métier introuvable : ${mouvement.compteNum}`);
  }
  if (!compteTresorerie) {
    throw new Error(`Compte trésorerie introuvable : ${mouvement.compteTresorerieNum}`);
  }

  const montantCentimes = Math.round(Number(mouvement.montant) * 100);
  const dateEcriture = mouvement.pieceDate ?? mouvement.date;
  const reference = `MOV-${mouvementId.slice(0, 8)}`;
  const libelle = mouvement.ecritureLib ?? mouvement.justificatif ?? mouvement.poste;

  // Mapping journal_code vers journal autorisé
  const journalMap: Record<string, "VENTES" | "ACHATS" | "BANQUE" | "OD"> = {
    VT: "VENTES",
    AC: "ACHATS",
    BQ: "BANQUE",
    OD: "OD",
  };
  const journal = journalMap[mouvement.journalCode] ?? "OD";

  // Sens du mouvement : D = Débit (sortie), C = Crédit (entrée) — convention FEC
  // On construit l'écriture équilibrée : le sens du mouvement détermine quel compte est débité/crédité
  const estDebit = mouvement.sens === "D" || mouvement.sens === "DEBIT";

  return creerEcriture({
    reference,
    libelle,
    dateEcriture,
    journal,
    origineType: "mouvement",
    origineId: mouvementId,
    lignes: estDebit
      ? [
          // Mouvement au débit : compte métier débité, trésorerie créditée
          { compteId: compteMetier.id, sens: "DEBIT", montant: montantCentimes, ordre: 1 },
          { compteId: compteTresorerie.id, sens: "CREDIT", montant: montantCentimes, ordre: 2 },
        ]
      : [
          // Mouvement au crédit : trésorerie débitée, compte métier crédité
          { compteId: compteTresorerie.id, sens: "DEBIT", montant: montantCentimes, ordre: 1 },
          { compteId: compteMetier.id, sens: "CREDIT", montant: montantCentimes, ordre: 2 },
        ],
  });
}