/**
 * metric-contract adoption (v1) — LEARNING / pilotage qualité interne
 *
 * Finalité : mesure d'usage interne pour piloter l'amélioration continue du
 * produit (activation, adoption par module, volumes). AUCUNE finalité
 * marketing, aucun profilage individuel, aucune décision automatisée.
 * Base : intérêt légitime minimisé (amélioration du service fourni), proportionné.
 *
 * RGPD (audit DON1, score 62/100 — 2027-01-02) :
 * - Sorties STRICTEMENT agrégées (comptes, pourcentages, médianes) — aucune
 *   donnée personnelle identifiable (pas d'email, pas de nom, pas d'IP).
 * - Les identifiants utilisateur ne sont utilisés qu'en mémoire pour le calcul
 *   de distincts (WAU/MAU/adoption) et ne sont JAMAIS exposés ni retournés.
 * - Lecture seule sur tables existantes, pas de nouvelle collecte, pas de
 *   migration. Fenêtres temporelles bornées (7j/30j) pour limiter le volume lu.
 * - À déclarer dans /confidentialite lors de l'activation de la section pilotage
 *   (mesure d'audience interne agrégée) — voir DON1 P1 transparence.
 *
 * Spec source : docs/rsi-findings/rsi12d-onboarding-activation-2027-01-02.md §3.iii
 *              + docs/rsi-findings/don1-tracking-rgpd-2027-01-02.md
 */

export type LigneEvenementActivation = {
  createdAt: Date;
  statut: string;
  archive: boolean;
};

export type LigneUtilisateurActivation = {
  createdAt: Date;
  role: string;
};

export type LigneAuditActivite = {
  utilisateurId: string | null;
  table: string;
  horodatage: Date;
};

export type LigneBilletVolume = {
  dateAchat: Date;
};

export type LigneQuestionnaireVolume = {
  createdAt: Date;
};

export type LigneReponseVolume = {
  soumisLe: Date;
};

export type AdoptionModule = {
  table: string;
  libelle: string;
  utilisateursActifs: number;
  tauxPct: number | null;
};

export type MetriquesAdoption = {
  // (1) Activation : au moins 1 événement non archivé et non annulé
  activationEvenement: boolean;
  nombreEvenementsActifs: number;
  // (2) TTV (jours) : min(evenements.createdAt) - min(utilisateurs.createdAt admin)
  ttvJours: number | null;
  // (3) Adoption par module (% utilisateurs actifs 30j ayant utilisé le module)
  adoptionModules: AdoptionModule[];
  // (4) WAU / MAU (distinct utilisateurId sur audit_log 7j/30j)
  wau: number;
  mau: number;
  stickinessPct: number | null;
  // (5) Événements créés 30j
  evenementsCrees30j: number;
  // (6) Billets émis 30j
  billetsEmis30j: number;
  // (7) Volumes questionnaires/réponses 30j
  questionnairesCrees30j: number;
  reponsesQuestionnaires30j: number;
  // (8) Utilisateurs actifs 30j
  utilisateursActifs30j: number;
  /** Métriques non calculables avec les données réelles disponibles (documenté). */
  metriquesNonCalculables: string[];
};

export const MODULES_ADOPTION: Array<{ table: string; libelle: string }> = [
  { table: "evenements", libelle: "Événements" },
  { table: "billets", libelle: "Billets" },
  { table: "pages_publiques", libelle: "Pages publiques" },
  { table: "questionnaires", libelle: "Questionnaires" },
];

const JOUR_MS = 24 * 60 * 60 * 1000;

function debutJourUtc(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

export function joursEntre(a: Date, b: Date): number {
  const diffMs = debutJourUtc(b).getTime() - debutJourUtc(a).getTime();
  return Math.round(diffMs / JOUR_MS);
}

export function mediane(valeurs: number[]): number | null {
  if (valeurs.length === 0) return null;
  const triees = [...valeurs].sort((x, y) => x - y);
  const milieu = Math.floor(triees.length / 2);
  if (triees.length % 2 === 0) {
    return (triees[milieu - 1] + triees[milieu]) / 2;
  }
  return triees[milieu];
}

export function estEvenementActif(e: LigneEvenementActivation): boolean {
  return !e.archive && e.statut !== "annule";
}

export function calculerActivationEvenement(
  evenements: LigneEvenementActivation[],
): { activationEvenement: boolean; nombreEvenementsActifs: number } {
  const nombreEvenementsActifs = evenements.filter(estEvenementActif).length;
  return { activationEvenement: nombreEvenementsActifs >= 1, nombreEvenementsActifs };
}

export function calculerTtvJours(
  evenements: LigneEvenementActivation[],
  utilisateurs: LigneUtilisateurActivation[],
): number | null {
  const admins = utilisateurs.filter((u) => u.role === "administrateur");
  if (admins.length === 0 || evenements.length === 0) return null;
  const premierAdmin = admins.reduce((min, u) => (u.createdAt < min ? u.createdAt : min), admins[0].createdAt);
  const premierEvenement = evenements.reduce(
    (min, e) => (e.createdAt < min ? e.createdAt : min),
    evenements[0].createdAt,
  );
  const delta = joursEntre(premierAdmin, premierEvenement);
  // Un delta négatif serait un artefact de données ; on le borne à 0.
  return Math.max(0, delta);
}

function distinctUtilisateurs(lignes: LigneAuditActivite[]): Set<string> {
  const ids = new Set<string>();
  for (const l of lignes) {
    if (l.utilisateurId) ids.add(l.utilisateurId);
  }
  return ids;
}

export function calculerWauMau(
  activite: LigneAuditActivite[],
  maintenant: Date,
): { wau: number; mau: number; stickinessPct: number | null; utilisateursActifs30j: number } {
  const seuil7j = new Date(maintenant.getTime() - 7 * JOUR_MS);
  const seuil30j = new Date(maintenant.getTime() - 30 * JOUR_MS);
  const actifs7j = distinctUtilisateurs(activite.filter((l) => l.horodatage >= seuil7j));
  const actifs30j = distinctUtilisateurs(activite.filter((l) => l.horodatage >= seuil30j));
  const wau = actifs7j.size;
  const mau = actifs30j.size;
  const stickinessPct = mau > 0 ? Math.round((wau / mau) * 100) : null;
  return { wau, mau, stickinessPct, utilisateursActifs30j: mau };
}

export function calculerAdoptionModules(
  activite30j: LigneAuditActivite[],
  modules: Array<{ table: string; libelle: string }> = MODULES_ADOPTION,
): AdoptionModule[] {
  const actifs30j = distinctUtilisateurs(activite30j);
  const denom = actifs30j.size;
  return modules.map((m) => {
    const utilisateursModule = distinctUtilisateurs(activite30j.filter((l) => l.table === m.table));
    return {
      table: m.table,
      libelle: m.libelle,
      utilisateursActifs: utilisateursModule.size,
      tauxPct: denom > 0 ? Math.round((utilisateursModule.size / denom) * 100) : null,
    };
  });
}

export function compterDepuis<T>(lignes: T[], getDate: (l: T) => Date, seuil: Date): number {
  let n = 0;
  for (const l of lignes) {
    if (getDate(l) >= seuil) n += 1;
  }
  return n;
}

export function calculerMetriquesAdoption(params: {
  evenements: LigneEvenementActivation[];
  utilisateurs: LigneUtilisateurActivation[];
  activiteAudit: LigneAuditActivite[];
  billets: LigneBilletVolume[];
  questionnaires: LigneQuestionnaireVolume[];
  reponsesQuestionnaires: LigneReponseVolume[];
  maintenant?: Date;
}): MetriquesAdoption {
  const maintenant = params.maintenant ?? new Date();
  const seuil30j = new Date(maintenant.getTime() - 30 * JOUR_MS);
  const activite30j = params.activiteAudit.filter((l) => l.horodatage >= seuil30j);

  const activation = calculerActivationEvenement(params.evenements);
  const ttvJours = calculerTtvJours(params.evenements, params.utilisateurs);
  const { wau, mau, stickinessPct, utilisateursActifs30j } = calculerWauMau(params.activiteAudit, maintenant);
  const adoptionModules = calculerAdoptionModules(activite30j);

  return {
    ...activation,
    ttvJours,
    adoptionModules,
    wau,
    mau,
    stickinessPct,
    evenementsCrees30j: compterDepuis(params.evenements, (e) => e.createdAt, seuil30j),
    billetsEmis30j: compterDepuis(params.billets, (b) => b.dateAchat, seuil30j),
    questionnairesCrees30j: compterDepuis(params.questionnaires, (q) => q.createdAt, seuil30j),
    reponsesQuestionnaires30j: compterDepuis(params.reponsesQuestionnaires, (r) => r.soumisLe, seuil30j),
    utilisateursActifs30j,
    metriquesNonCalculables: [
      "TTV depuis le premier login réel : non calculable (pas de lastLogin/session — proxy utilisé : date de création du compte admin).",
      "DAU/MAU réel (sessions) : non calculable (auth HMAC stateless) — proxy utilisé : WAU/MAU d'écriture via audit_log.",
      "Ventes publiques Stripe : non observable côté DB métier (checkout Stripe externe) — non compté.",
    ],
  };
}
