// Logique pure (testable sans DB) pour les rappels J-1 et alertes quota 80 %.
// Utilisée par src/scripts/relancer-rappels.ts (cron quotidien).

export type EvenementRappel = {
  id: string;
  nom: string;
  date: string; // AAAA-MM-JJ
  statut: string | null;
  archive: boolean;
  lieuNom?: string | null;
};

export type DestinataireEmail = {
  email: string;
  nom?: string | null;
};

export type AlerteQuotaType = "contacts_email" | "pages_publiques";

// --- Dates (AAAA-MM-JJ, sans fuseau) --------------------------------------

export function formaterDateIso(date: Date): string {
  const annee = date.getUTCFullYear();
  const mois = String(date.getUTCMonth() + 1).padStart(2, "0");
  const jour = String(date.getUTCDate()).padStart(2, "0");
  return `${annee}-${mois}-${jour}`;
}

export function ajouterJours(dateIso: string, jours: number): string {
  const [a, m, j] = dateIso.split("-").map((v) => Number(v));
  const d = new Date(Date.UTC(a, m - 1, j));
  d.setUTCDate(d.getUTCDate() + jours);
  return formaterDateIso(d);
}

export function calculerDateDemain(dateReference: Date): string {
  return ajouterJours(formaterDateIso(dateReference), 1);
}

export function joursEntre(dateDebutIso: string, dateFinIso: string): number {
  const [a1, m1, j1] = dateDebutIso.split("-").map((v) => Number(v));
  const [a2, m2, j2] = dateFinIso.split("-").map((v) => Number(v));
  const d1 = Date.UTC(a1, m1 - 1, j1);
  const d2 = Date.UTC(a2, m2 - 1, j2);
  return Math.round((d2 - d1) / 86_400_000);
}

// --- Rappel J-1 -----------------------------------------------------------

// Un événement est "à rappeler" s'il a lieu demain, n'est pas archivé et
// n'est pas annulé. Statut "termine" exclu par sécurité (cohérence).
export function estEvenementARappeler(
  evenement: EvenementRappel,
  dateDemain: string,
): boolean {
  if (evenement.archive) return false;
  if (evenement.statut === "annule") return false;
  if (evenement.statut === "termine") return false;
  return evenement.date === dateDemain;
}

export function filtrerEvenementsJ1(
  evenements: EvenementRappel[],
  dateReference: Date,
): EvenementRappel[] {
  const demain = calculerDateDemain(dateReference);
  return evenements.filter((e) => estEvenementARappeler(e, demain));
}

// Dédup journalière par horizon : la clé inclut l'événement ET la date de
// rappel (dateDemain). Sans migration (pas de table de log), le script
// persiste au mieux les clés envoyées dans un fichier temp (/tmp) ; la
// garantie primaire reste l'horizon quotidien (cron 1x/jour + cible =
// dateDemain, donc chaque événement ne traverse l'horizon qu'une fois).
export function cleDedupRappelJ1(evenementId: string, dateDemain: string): string {
  return `rappel-j1:${evenementId}:${dateDemain}`;
}

export function dejaRappele(
  evenementId: string,
  dateDemain: string,
  clesEnvoyees: ReadonlySet<string>,
): boolean {
  return clesEnvoyees.has(cleDedupRappelJ1(evenementId, dateDemain));
}

export function construireMessageRappelJ1(evenement: {
  nom: string;
  date: string;
  lieuNom?: string | null;
}): { sujet: string; texte: string } {
  const lieu = evenement.lieuNom?.trim() ? evenement.lieuNom.trim() : "Lieu non renseigné";
  return {
    sujet: `[MIDAS ERP] Rappel : « ${evenement.nom} » a lieu demain`,
    texte: [
      `Rappel automatique : l'événement « ${evenement.nom} » a lieu demain.`,
      "",
      `Date : ${evenement.date}`,
      `Lieu : ${lieu}`,
      "",
      "Pensez à vérifier la billetterie, l'équipe et le matériel.",
      "",
      "— MIDAS ERP",
    ].join("\n"),
  };
}

export function messageRappelJ1(evenement: {
  nom: string;
  date: string;
  lieuNom?: string | null;
}): { sujet: string; texte: string } {
  return construireMessageRappelJ1(evenement);
}

// --- Confirmation billet (webhook Stripe, post-paiement) ------------------

export function construireMessageConfirmationBillet(params: {
  nomEvenement: string;
  dateEvenement: string;
  lieuNom?: string | null;
  nomContact?: string | null;
  montantEuros?: number | null;
  /** Nombre de billets confirmés (défaut 1). T2-b1 : multi-billets. */
  quantite?: number | null;
  /** Libellé du tarif (si grille tarifaire). */
  tarifLibelle?: string | null;
}): { sujet: string; texte: string } {
  const lieu = params.lieuNom?.trim() ? params.lieuNom.trim() : "Lieu non renseigné";
  const nom = params.nomContact?.trim() ? params.nomContact.trim() : null;
  const quantite =
    typeof params.quantite === "number" && Number.isFinite(params.quantite) && params.quantite > 1
      ? Math.trunc(params.quantite)
      : 1;
  const lignes = [
    nom ? `Bonjour ${nom},` : "Bonjour,",
    "",
    quantite > 1
      ? `Vos ${quantite} billet(s) sont confirmés pour « ${params.nomEvenement} ».`
      : `Votre billet est confirmé pour « ${params.nomEvenement} ».`,
    "",
    `Événement : ${params.nomEvenement}`,
    `Date : ${params.dateEvenement}`,
    `Lieu : ${lieu}`,
  ];
  if (quantite > 1) {
    lignes.push(`Quantité : ${quantite} billet(s)`);
  }
  if (params.tarifLibelle?.trim()) {
    lignes.push(`Tarif : ${params.tarifLibelle.trim()}`);
  }
  if (typeof params.montantEuros === "number" && Number.isFinite(params.montantEuros)) {
    lignes.push(`Montant : ${params.montantEuros.toFixed(2)} €`);
  }
  lignes.push("", "Conservez cet email comme confirmation.", "", "— MIDAS ERP");
  return {
    sujet:
      quantite > 1
        ? `[MIDAS ERP] Confirmation de billets (${quantite}) — ${params.nomEvenement}`
        : `[MIDAS ERP] Confirmation de billet — ${params.nomEvenement}`,
    texte: lignes.join("\n"),
  };
}

// --- Alerte quota 80 % ----------------------------------------------------

export type StatutQuota = {
  type: AlerteQuotaType;
  libelle: string;
  actuel: number;
  plafond: number;
};

export function lirePlafondEnv(valeur: string | undefined): number | null {
  if (typeof valeur !== "string") return null;
  const nettoyee = valeur.trim();
  if (nettoyee === "" || !/^\d+$/.test(nettoyee)) return null;
  const n = Number(nettoyee);
  if (!Number.isFinite(n) || n <= 0) return null;
  return n;
}

export function tauxUsage(actuel: number, plafond: number): number | null {
  if (!Number.isFinite(actuel) || actuel < 0) return null;
  if (!Number.isFinite(plafond) || plafond <= 0) return null;
  return actuel / plafond;
}

// Gardes RampSend (documentées) :
// - seuil d'alerte : >= 80 % d'usage.
// - floor 25 % (garde bruit) : sous 25 % d'usage on n'alerte jamais ; le seuil
//   80 % le subsume, la garde est explicite pour traçabilité/audit.
// - projection linéaire uniquement si >= 3 jours écoulés depuis le début de
//   période (évite une extrapolation absurde sur 1-2 jours).
// - si taux journalier réel nul, pas de date projetée.
export const SEUIL_ALERTE_QUOTA = 0.8;
export const MIN_JOURS_ECOULES_PROJECTION = 3;
export const FLOOR_USAGE_RATIO = 0.25;

export function doitAlerterQuota(actuel: number, plafond: number): boolean {
  const taux = tauxUsage(actuel, plafond);
  if (taux === null) return false;
  if (taux < FLOOR_USAGE_RATIO) return false;
  return taux >= SEUIL_ALERTE_QUOTA;
}

export function projeterDateLimiteQuota(params: {
  actuel: number;
  plafond: number;
  joursEcoules: number;
  dateReferenceIso: string;
}): string | null {
  const { actuel, plafond, joursEcoules, dateReferenceIso } = params;
  if (!Number.isFinite(actuel) || actuel <= 0) return null;
  if (!Number.isFinite(plafond) || plafond <= 0) return null;
  if (actuel >= plafond) return dateReferenceIso;
  if (!Number.isFinite(joursEcoules) || joursEcoules < MIN_JOURS_ECOULES_PROJECTION) {
    return null;
  }
  const tauxJournalier = actuel / joursEcoules;
  if (tauxJournalier <= 0) return null;
  const restant = plafond - actuel;
  const joursRestants = Math.ceil(restant / tauxJournalier);
  if (!Number.isFinite(joursRestants) || joursRestants < 0) return null;
  return ajouterJours(dateReferenceIso, joursRestants);
}

export function cleDedupAlerteQuota(type: AlerteQuotaType, jourIso: string): string {
  return `quota-80:${type}:${jourIso}`;
}

export function dejaAlerteQuotaAujourdhui(
  type: AlerteQuotaType,
  jourIso: string,
  clesEnvoyees: ReadonlySet<string>,
): boolean {
  return clesEnvoyees.has(cleDedupAlerteQuota(type, jourIso));
}

export function construireMessageAlerteQuota(params: {
  libelle: string;
  actuel: number;
  plafond: number;
  dateLimiteEstimee: string | null;
}): { sujet: string; texte: string } {
  const { libelle, actuel, plafond, dateLimiteEstimee } = params;
  const pourcent = Math.round((actuel / plafond) * 100);
  const lignes = [
    `Alerte quota : vous avez atteint ${pourcent} % de votre limite « ${libelle} ».`,
    "",
    `Usage actuel : ${actuel} / ${plafond} (${pourcent} %).`,
  ];
  if (actuel >= plafond) {
    lignes.push("La limite est atteinte.");
  } else if (dateLimiteEstimee) {
    lignes.push(`Au rythme actuel, vous atteindrez la limite vers le ${dateLimiteEstimee}.`);
  } else {
    lignes.push(
      "Au rythme actuel, la limite pourrait être atteinte prochainement (projection disponible après 3 jours d'usage).",
    );
  }
  lignes.push(
    "",
    "Action recommandée : vérifiez votre palier ou libérez de la capacité.",
    "",
    "— MIDAS ERP",
  );
  return {
    sujet: `[MIDAS ERP] Alerte quota ${pourcent} % — ${libelle}`,
    texte: lignes.join("\n"),
  };
}

// --- Utilitaire dédup fichier (best-effort, sans DB) ---------------------
// Le script peut persister les clés dans un fichier JSON (ex. /tmp/...).
// Format : { "cles": ["..."] }.

export function chargerClesDedupDepuisJson(contenu: string): Set<string> {
  try {
    const parsed = JSON.parse(contenu) as { cles?: unknown };
    if (!parsed || !Array.isArray(parsed.cles)) return new Set();
    return new Set(parsed.cles.filter((c): c is string => typeof c === "string"));
  } catch {
    return new Set();
  }
}

export function serialiserClesDedup(cles: ReadonlySet<string>): string {
  return JSON.stringify({ cles: [...cles].sort() }, null, 2);
}
