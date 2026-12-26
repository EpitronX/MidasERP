import { NextRequest, NextResponse } from "next/server";
import { verifierJetonSession } from "./auth";

export type Role =
  | "administrateur"
  | "gestionnaire"
  | "mc"
  | "artiste"
  | "pilotage"
  | "editeur";
export type Droit = "lecture" | "ecriture" | "suppression";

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
  questionnaires: {
    administrateur: ["lecture", "ecriture", "suppression"],
    gestionnaire: ["lecture", "ecriture"],
    mc: ["lecture"],
    // Lecture seule des statistiques, uniquement ce droit dans tout l'ERP.
    pilotage: ["lecture"],
  },
  // Registre central (back-office de l'éditeur) : jamais accessible aux
  // rôles d'un client (administrateur, gestionnaire, mc, artiste, pilotage),
  // qui n'ont aucune entrée ici.
  clients: {
    editeur: ["lecture", "ecriture", "suppression"],
  },
  abonnements: {
    editeur: ["lecture", "ecriture", "suppression"],
  },
  paliersTarifs: {
    editeur: ["lecture", "ecriture"],
  },
  optionsAbonnement: {
    editeur: ["lecture", "ecriture", "suppression"],
  },
  deploiements: {
    editeur: ["lecture"],
  },
  // Tables déjà présentes au schéma (registre central), consultées en
  // lecture seule depuis le tableau de bord éditeur ; leur gestion complète
  // (tickets SAV, suivi d'erreurs) vit dans des écrans dédiés, pas encore
  // fusionnés sur cette branche.
  tickets: {
    editeur: ["lecture"],
  },
  erreurs: {
    editeur: ["lecture"],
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
