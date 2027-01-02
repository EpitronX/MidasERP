import { NextRequest, NextResponse } from "next/server";
import { verifierJetonSession } from "./auth";
import { verifierJetonApiPublique } from "./jeton-api-publique";

export type Role =
  | "administrateur"
  | "gestionnaire"
  | "mc"
  | "artiste"
  | "pilotage"
  | "editeur"
  | "expert_comptable";
export type Droit = "lecture" | "ecriture" | "suppression";

// Reprend le principe des droits par table de la config DONNEES (Core.gs) :
// chaque table définit qui peut lire, éditer ou supprimer. MC est exclu des
// tables qui touchent aux données personnelles ou financières des artistes.
const MATRICE: Record<string, Partial<Record<Role, Droit[]>>> = {
  // Pas une vraie table : droit d'accès à la page /pilotage (tableau de
  // bord). N'ouvre que des agrégats calculés depuis les tables listées
  // ci-dessous, chacune avec son propre droit de lecture déjà accordé au
  // rôle pilotage.
  tableauBord: {
    administrateur: ["lecture"],
    gestionnaire: ["lecture"],
    pilotage: ["lecture"],
  },
  // Pas une vraie table : droit d'accès à la page /corbeille (voir
  // src/lib/corbeille.ts). Seul "administrateur" détient le droit
  // "suppression" sur les entités couvertes par le soft delete ; la
  // corbeille, qui ne fait que l'inverser, lui est donc réservée.
  corbeille: {
    administrateur: ["lecture"],
  },
  evenements: {
    administrateur: ["lecture", "ecriture", "suppression"],
    gestionnaire: ["lecture", "ecriture"],
    mc: ["lecture"],
    pilotage: ["lecture"],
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
    pilotage: ["lecture"],
  },
  paiements: {
    administrateur: ["lecture", "ecriture", "suppression"],
    gestionnaire: ["lecture", "ecriture"],
    pilotage: ["lecture"],
  },
  mouvements: {
    administrateur: ["lecture", "ecriture", "suppression"],
    gestionnaire: ["lecture", "ecriture"],
    pilotage: ["lecture"],
    // Rôle PME (D, profils d'organisation) : lecture seule, réservée aux
    // mouvements et factures (export FEC, Factur-X), aucun accès RH,
    // adhérents ou paramètres.
    expert_comptable: ["lecture"],
  },
  echeances: {
    administrateur: ["lecture", "ecriture", "suppression"],
    gestionnaire: ["lecture", "ecriture"],
    mc: ["lecture"],
    pilotage: ["lecture"],
  },
  financements: {
    administrateur: ["lecture", "ecriture", "suppression"],
    gestionnaire: ["lecture", "ecriture"],
    pilotage: ["lecture"],
  },
  adherents: {
    administrateur: ["lecture", "ecriture", "suppression"],
    gestionnaire: ["lecture", "ecriture"],
    pilotage: ["lecture"],
  },
  cotisations: {
    administrateur: ["lecture", "ecriture", "suppression"],
    gestionnaire: ["lecture", "ecriture"],
    pilotage: ["lecture"],
  },
  budget: {
    administrateur: ["lecture", "ecriture", "suppression"],
    gestionnaire: ["lecture", "ecriture"],
    mc: ["lecture"],
    pilotage: ["lecture"],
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
  // Groupes WhatsApp : réservé à l'administrateur, ça écrit vers un
  // service tiers externe à l'association.
  whatsappGroupes: {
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
  // Écriture ouverte à tous les rôles : toute erreur doit pouvoir être
  // signalée, quel que soit qui était connecté. Lecture (et purge)
  // réservées à "editeur" (équipe MIDAS) : jamais aux rôles clients, y
  // compris administrateur (voir README, suivi d'erreurs).
  erreursApplication: {
    administrateur: ["ecriture"],
    gestionnaire: ["ecriture"],
    mc: ["ecriture"],
    artiste: ["ecriture"],
    pilotage: ["ecriture"],
    editeur: ["lecture", "ecriture", "suppression"],
  },
  // GED. MC exclu par défaut (données personnelles ou financières dans la
  // plupart des types de document). L'accès en lecture scopé de l'artiste
  // à ses propres documents passe par GET /api/moi/documents, pas par
  // cette matrice table-wide (même logique que /mes-evenements et
  // /mes-paiements).
  documents: {
    administrateur: ["lecture", "ecriture", "suppression"],
    gestionnaire: ["lecture", "ecriture"],
  },
  // Double usage : côté registre central, droit d'accès à tous les tickets
  // clients (vue /sav) ; côté conteneur client, le même droit sert à
  // autoriser la page Support (/support), où le client ouvre ses propres
  // tickets.
  tickets: {
    administrateur: ["lecture", "ecriture"],
    gestionnaire: ["lecture", "ecriture"],
  },
  // Modération du store de modules (registre central uniquement) :
  // validation des soumissions et traitement des signalements, réservés
  // à l'administrateur.
  modules: {
    administrateur: ["lecture", "ecriture", "suppression"],
  },
  // Gestion des clés de l'API publique (écran dédié) : réservée à
  // l'administrateur, au même titre que la table Utilisateurs.
  clesApi: {
    administrateur: ["lecture", "ecriture", "suppression"],
  },
  // Même logique d'ouverture que erreursApplication : écriture ouverte à
  // tout rôle authentifié (une demande d'amélioration doit pouvoir venir
  // de n'importe qui), lecture et traitement réservés à "editeur". Voir
  // aussi estAutoriseParScope ci-dessous : une clé API publique valide
  // peut écrire ici quel que soit son scope (src/db/schema-metier.ts).
  demandesAmelioration: {
    administrateur: ["ecriture"],
    gestionnaire: ["ecriture"],
    mc: ["ecriture"],
    artiste: ["ecriture"],
    pilotage: ["ecriture"],
    editeur: ["lecture", "ecriture", "suppression"],
  },
  // Définitions des champs personnalisés (D3) : réservé à l'administrateur,
  // au même titre que la gestion des utilisateurs. "suppression" n'est
  // jamais utilisé par l'écran (désactivation via actif=false plutôt que
  // DELETE), gardé pour cohérence avec le reste de la matrice.
  champsPersonnalisesDefinitions: {
    administrateur: ["lecture", "ecriture", "suppression"],
    gestionnaire: ["lecture"],
  },
  // Factures émises (D4). "suppression" n'autorise que la suppression
  // d'un brouillon (jamais une facture validée ou un avoir, refusé par la
  // route elle-même quel que soit le droit ici) : voir
  // src/app/api/factures/[id]/route.ts.
  factures: {
    administrateur: ["lecture", "ecriture", "suppression"],
    gestionnaire: ["lecture", "ecriture"],
    pilotage: ["lecture"],
    expert_comptable: ["lecture"],
  },
  // Identité légale de l'émetteur (SIRET, TVA...) : réservée à
  // l'administrateur, comme le reste des paramètres de l'association.
  parametresFacturation: {
    administrateur: ["lecture", "ecriture"],
    gestionnaire: ["lecture"],
  },
  // Moteur d'approbation par seuil (D2) : seul un administrateur
  // approuve/rejette ("validation managériale"), le gestionnaire voit ses
  // propres demandes mais ne peut pas se les auto-approuver.
  demandesApprobation: {
    administrateur: ["lecture", "ecriture"],
    gestionnaire: ["lecture"],
  },
  parametresApprobation: {
    administrateur: ["lecture", "ecriture"],
    gestionnaire: ["lecture"],
  },
  // Profil d'organisation et réglages fiscaux (D) : au même titre que les
  // autres écrans de paramètres, réservé à l'administrateur en écriture.
  parametresOrganisation: {
    administrateur: ["lecture", "ecriture"],
    gestionnaire: ["lecture"],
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

// --- API publique (jeton Bearer, pas de session) ------------------------
//
// Un scope est "table:droit" (ex. "evenements:lecture"), voir la liste
// fermée dans src/lib/api-publique-scopes.ts. clientId est vérifié contre
// CLIENT_ID de CE conteneur (jamais contre un autre) : le registre central
// signe avec une seule clé privée pour tous les clients, donc un jeton
// valide pour le client A ne doit jamais être accepté par le conteneur du
// client B, même si la signature est correcte.
export function estAutoriseParScope(
  scopes: string[],
  table: string,
  droit: Droit,
): boolean {
  return scopes.includes(`${table}:${droit}`);
}

export function obtenirJetonApiPublique(request: NextRequest) {
  const entete = request.headers.get("authorization");
  if (!entete?.startsWith("Bearer ")) return null;

  const jeton = verifierJetonApiPublique(entete.slice("Bearer ".length));
  if (!jeton) return null;

  if (jeton.clientId !== process.env.CLIENT_ID) return null;

  return jeton;
}

export function verifierDroitApiPublique(
  request: NextRequest,
  table: string,
  droit: Droit,
): NextResponse | null {
  const jeton = obtenirJetonApiPublique(request);

  if (!jeton) {
    return NextResponse.json({ error: "Jeton invalide, expiré ou absent" }, { status: 401 });
  }

  if (!estAutoriseParScope(jeton.scopes, table, droit)) {
    return NextResponse.json({ error: "Scope insuffisant" }, { status: 403 });
  }

  return null;
}
