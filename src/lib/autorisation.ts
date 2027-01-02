import { type NextRequest, NextResponse } from "next/server";
import { verifierJetonSession } from "./auth";
import { verifierJetonApiPublique } from "./jeton-api-publique";

export type Role =
  "administrateur" | "gestionnaire" | "mc" | "artiste" | "pilotage" | "editeur";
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
  evenements: {
    administrateur: ["lecture", "ecriture", "suppression"],
    gestionnaire: ["lecture", "ecriture"],
    mc: ["lecture"],
    pilotage: ["lecture"],
  },
  // Liste des plateformes de diffusion (réglages), distincte des lignes de
  // diffusion elles-mêmes qui suivent le droit "evenements" (une ligne de
  // diffusion n'a de sens que rattachée à un événement).
  diffusionPlateformes: {
    administrateur: ["lecture", "ecriture", "suppression"],
    gestionnaire: ["lecture"],
  },
  // Lignes de diffusion (Événement × Plateforme) : permissions calquées sur
  // "evenements" car une ligne de diffusion n'existe que dans le périmètre
  // d'un événement. Le middleware RBAC (PREFIXES_RBAC) intercepte les routes
  // /api/diffusion/* pour appliquer ce droit table-wide en filet de sécurité.
  diffusion: {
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
  // Remboursements de billets (v1.2, GAP-1 #3) : trace des refunds Stripe.
  // Lecture seule pour contrôle/audit (admin/gestionnaire/pilotage). Pas d'écriture
  // via CRUD générique : le remboursement passe exclusivement par
  // POST /api/billets/[id]/rembourser (droit "billets:ecriture"), qui insère la
  // trace en transaction. Deny-by-default pour les autres rôles.
  remboursementsBillets: {
    administrateur: ["lecture"],
    gestionnaire: ["lecture"],
    pilotage: ["lecture"],
  },
  // Codes promo billetterie : gestion admin (creation/modif/suppression)
  // reservee a l'administrateur ; le gestionnaire peut lire pour controle.
  // Pas d'acces mc/artiste/pilotage/editeur (deny-by-default).
  codesPromo: {
    administrateur: ["lecture", "ecriture", "suppression"],
    gestionnaire: ["lecture"],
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
  commandes: {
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
  // Profil d'organisation + taux de réserve URSSAF/TVA (optimisation
  // prévisionnelle). Même périmètre que budget/échéances : données
  // financières, pas MC.
  parametresFinanciers: {
    administrateur: ["lecture", "ecriture"],
    gestionnaire: ["lecture", "ecriture"],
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
  // Mentions du chatter (boîte de réception in-app) : lecture des mentions
  // de l'utilisateur connecté via GET /api/chatter/mentions.
  chatterMentions: {
    administrateur: ["lecture", "ecriture", "suppression"],
    gestionnaire: ["lecture", "ecriture"],
    mc: ["lecture"],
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
  // tickets. Rôle `editeur` = équipe MIDAS (registre central uniquement).
  tickets: {
    administrateur: ["lecture", "ecriture"],
    gestionnaire: ["lecture", "ecriture"],
    editeur: ["lecture", "ecriture"],
  },
  // Modération du store de modules (registre central uniquement) :
  // validation des soumissions et traitement des signalements, réservés
  // à l'administrateur.
  modules: {
    administrateur: ["lecture", "ecriture", "suppression"],
  },
  // Signalements sur les modules du store : admin et gestionnaire gèrent,
  // mc et pilotage en lecture seule.
  modulesSignalements: {
    administrateur: ["lecture", "ecriture", "suppression"],
    gestionnaire: ["lecture", "ecriture"],
    mc: ["lecture"],
    pilotage: ["lecture"],
  },
  // Abonnements aux modules (achats/activations) : admin et gestionnaire
  // gèrent, pilotage en lecture seule.
  abonnementsModules: {
    administrateur: ["lecture", "ecriture", "suppression"],
    gestionnaire: ["lecture", "ecriture"],
    pilotage: ["lecture"],
  },
  // Lignes de commande de modules : admin et gestionnaire gèrent,
  // pilotage en lecture seule.
  lignesCommandeModules: {
    administrateur: ["lecture", "ecriture", "suppression"],
    gestionnaire: ["lecture", "ecriture"],
    pilotage: ["lecture"],
  },
  // Gestion des clés de l'API publique (écran dédié) : réservée à
  // l'administrateur, au même titre que la table Utilisateurs.
  clesApi: {
    administrateur: ["lecture", "ecriture", "suppression"],
  },
  // Abonnements webhooks sortants : reserves a l'administrateur (l'URL et le
  // secret donnent acces a des donnees metier en flux continu).
  webhooksAbonnements: {
    administrateur: ["lecture", "ecriture", "suppression"],
  },
  // Connecteurs de prospection (comptes mail/Instagram/WhatsApp
  // personnels) : réservé à l'administrateur, même logique que
  // whatsappGroupes (secrets vers un service tiers).
  connecteursProspection: {
    administrateur: ["lecture", "ecriture", "suppression"],
  },
  // Abonnements du registre central (palier, cycle, dates, options) :
  // administrateur et éditeur (équipe MIDAS) gèrent, lecture seule pour
  // gestionnaire/pilotage pour visibilité.
  abonnements: {
    administrateur: ["lecture", "ecriture", "suppression"],
    editeur: ["lecture", "ecriture", "suppression"],
    gestionnaire: ["lecture"],
    pilotage: ["lecture"],
  },

  // Grand Livre Immuable — Comptes comptables : lecture pour pilotage
  // (tableaux de bord, balances), écriture pour admin/gestionnaire/editeur
  // (paramétrage plan comptable), pas de suppression (plan comptable immuable
  // une fois des écritures existent — géré au niveau service).
  comptesComptables: {
    administrateur: ["lecture", "ecriture"],
    gestionnaire: ["lecture", "ecriture"],
    pilotage: ["lecture"],
    editeur: ["lecture", "ecriture"],
  },

  // Grand Livre Immuable — Écritures comptables : append-only strict.
  // Lecture pour admin/gestionnaire/pilotage/editeur (consultation, export,
  // tableaux de bord). Écriture (création) pour admin/gestionnaire/editeur
  // (saisie manuelle, alimentation depuis flux). AUCUNE suppression :
  // immuabilité comptable (pas de suppression ni modification après validation).
  ecrituresComptables: {
    administrateur: ["lecture", "ecriture"],
    gestionnaire: ["lecture", "ecriture"],
    pilotage: ["lecture"],
    editeur: ["lecture", "ecriture"],
  },
  // Campagnes et messages de prospection : gestionnaire (qui démarche
  // salles et artistes au quotidien) peut créer et piloter, pilotage en
  // lecture seule comme pour echanges/contacts.
  campagnesProspection: {
    administrateur: ["lecture", "ecriture", "suppression"],
    gestionnaire: ["lecture", "ecriture"],
    pilotage: ["lecture"],
  },
  messagesProspection: {
    administrateur: ["lecture", "ecriture", "suppression"],
    gestionnaire: ["lecture", "ecriture"],
    pilotage: ["lecture"],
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
  // Copilote IA ("Assistant MIDAS") : lecture seule par défaut sur des
  // agrégats déjà couverts par tableauBord, donc ouvert aux mêmes rôles.
  // L'écriture ne sert qu'à activer/désactiver le commutateur (réservée à
  // l'administrateur, au même titre que les autres réglages du conteneur).
  copiloteIa: {
    administrateur: ["lecture", "ecriture"],
    gestionnaire: ["lecture"],
    pilotage: ["lecture"],
  },
  // Journal d'audit IA : lecture réservée à l'administrateur et à
  // l'équipe MIDAS (même principe que erreursApplication), jamais aux
  // rôles clients autres qu'administrateur.
  journalIa: {
    administrateur: ["lecture"],
    editeur: ["lecture"],
  },
  // Dons reçus (hors cotisations), même niveau de droit que cotisations.
  dons: {
    administrateur: ["lecture", "ecriture", "suppression"],
    gestionnaire: ["lecture", "ecriture"],
    pilotage: ["lecture"],
  },
  // Import et rapprochement des relevés bancaires : mêmes rôles que
  // mouvements/paiements (données financières).
  relevesBancaires: {
    administrateur: ["lecture", "ecriture", "suppression"],
    gestionnaire: ["lecture", "ecriture"],
    pilotage: ["lecture"],
  },
  // Setup Wizard (Onboarding, D1) : paramétrage de l'entité juridique, des
  // taux de TVA et reprise de soldes d'ouverture. Réservé à l'administrateur
  // (même niveau que Utilisateurs), par nature engageant pour toute
  // l'association (SIRET, TVA, écritures comptables initiales).
  parametresEntite: {
    administrateur: ["lecture", "ecriture"],
  },
  tauxTva: {
    administrateur: ["lecture", "ecriture", "suppression"],
  },
  importsSoldeOuverture: {
    administrateur: ["lecture", "ecriture"],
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

export async function obtenirJetonApiPublique(request: NextRequest) {
  const entete = request.headers.get("authorization");
  if (!entete?.startsWith("Bearer ")) return null;

  const jeton = await verifierJetonApiPublique(entete.slice("Bearer ".length));
  if (!jeton) return null;

  if (jeton.clientId !== process.env.CLIENT_ID) return null;

  return jeton;
}

export async function verifierDroitApiPublique(
  request: NextRequest,
  table: string,
  droit: Droit,
): Promise<NextResponse | null> {
  const jeton = await obtenirJetonApiPublique(request);

  if (!jeton) {
    return NextResponse.json(
      { error: "Jeton invalide, expiré ou absent" },
      { status: 401 },
    );
  }

  if (!estAutoriseParScope(jeton.scopes, table, droit)) {
    return NextResponse.json({ error: "Scope insuffisant" }, { status: 403 });
  }

  return null;
}
