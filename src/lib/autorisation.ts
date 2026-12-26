import { NextRequest, NextResponse } from "next/server";
import { verifierJetonSession } from "./auth";

export type Role = "administrateur" | "gestionnaire" | "mc" | "artiste";
// "pilotage" ne s'applique qu'aux questionnaires : voir les réponses et
// les statistiques, séparément du droit de construire le questionnaire
// (ecriture) ou de simplement le lister (lecture).
export type Droit = "lecture" | "ecriture" | "suppression" | "pilotage";

// Reprend le principe des droits par table de la config DONNEES (Core.gs) :
// chaque table définit qui peut lire, éditer ou supprimer. MC est exclu des
// tables qui touchent aux données personnelles ou financières des artistes.
const MATRICE: Record<string, Partial<Record<Role, Droit[]>>> = {
  evenements: {
    administrateur: ["lecture", "ecriture", "suppression"],
    gestionnaire: ["lecture", "ecriture"],
    mc: ["lecture"],
  },
  lieux: {
    administrateur: ["lecture", "ecriture", "suppression"],
    gestionnaire: ["lecture", "ecriture"],
    mc: ["lecture"],
  },
  artistes: {
    administrateur: ["lecture", "ecriture", "suppression"],
    gestionnaire: ["lecture", "ecriture"],
  },
  contacts: {
    administrateur: ["lecture", "ecriture", "suppression"],
    gestionnaire: ["lecture", "ecriture"],
  },
  billets: {
    administrateur: ["lecture", "ecriture", "suppression"],
    gestionnaire: ["lecture", "ecriture"],
    mc: ["lecture"],
  },
  paiements: {
    administrateur: ["lecture", "ecriture", "suppression"],
    gestionnaire: ["lecture", "ecriture"],
  },
  mouvements: {
    administrateur: ["lecture", "ecriture", "suppression"],
    gestionnaire: ["lecture", "ecriture"],
  },
  echeances: {
    administrateur: ["lecture", "ecriture", "suppression"],
    gestionnaire: ["lecture", "ecriture"],
    mc: ["lecture"],
  },
  financements: {
    administrateur: ["lecture", "ecriture", "suppression"],
    gestionnaire: ["lecture", "ecriture"],
  },
  adherents: {
    administrateur: ["lecture", "ecriture", "suppression"],
    gestionnaire: ["lecture", "ecriture"],
  },
  cotisations: {
    administrateur: ["lecture", "ecriture", "suppression"],
    gestionnaire: ["lecture", "ecriture"],
  },
  budget: {
    administrateur: ["lecture", "ecriture", "suppression"],
    gestionnaire: ["lecture", "ecriture"],
    mc: ["lecture"],
  },
  materiel: {
    administrateur: ["lecture", "ecriture", "suppression"],
    gestionnaire: ["lecture", "ecriture"],
    mc: ["lecture", "ecriture"],
  },
  echanges: {
    administrateur: ["lecture", "ecriture", "suppression"],
    gestionnaire: ["lecture", "ecriture"],
  },
  consentements: {
    administrateur: ["lecture", "ecriture", "suppression"],
    gestionnaire: ["lecture", "ecriture"],
  },
  // Gestion des comptes : réservée à l'administrateur, données sensibles
  // (mot de passe, rôle).
  utilisateurs: {
    administrateur: ["lecture", "ecriture", "suppression"],
  },
  pagesPubliques: {
    administrateur: ["lecture", "ecriture", "suppression"],
    gestionnaire: ["lecture", "ecriture"],
  },
  vitrineInformations: {
    administrateur: ["lecture", "ecriture"],
    gestionnaire: ["lecture", "ecriture"],
  },
  // Gestion de la structure (lecture/ecriture/suppression) + rôle pilotage
  // (voir les réponses et les statistiques). Le MC peut construire des
  // questionnaires (ex. satisfaction en sortie d'événement) mais pas
  // piloter les résultats d'ensemble. Répondre à un questionnaire publié
  // n'est pas gouverné par cette matrice : tout utilisateur connecté le
  // peut (cf. /questionnaires/[id]/repondre).
  questionnaires: {
    administrateur: ["lecture", "ecriture", "suppression", "pilotage"],
    gestionnaire: ["lecture", "ecriture", "pilotage"],
    mc: ["lecture", "ecriture"],
  },
};

export function estAutorise(role: Role, table: string, droit: Droit): boolean {
  return MATRICE[table]?.[role]?.includes(droit) ?? false;
}

export function obtenirSession(request: NextRequest) {
  const jeton = request.cookies.get("session")?.value;
  return jeton ? verifierJetonSession(jeton) : null;
}

export function verifierDroit(
  request: NextRequest,
  table: string,
  droit: Droit,
): NextResponse | null {
  const session = obtenirSession(request);

  if (!session) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }

  if (!estAutorise(session.role as Role, table, droit)) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 403 });
  }

  return null;
}
