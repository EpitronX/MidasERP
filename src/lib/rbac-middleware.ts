import { type NextRequest, NextResponse } from "next/server";
import { type Droit, estAutorise, type Role } from "@/lib/autorisation";

// Filet de sécurité RBAC au niveau du middleware global (src/proxy.ts), en
// plus du contrôle que chaque route applique déjà elle-même via
// verifierDroit. Les deux contrôles sont indépendants et redondants par
// construction : si une route oublie ou mal paramètre son propre contrôle,
// celui-ci bloque quand même la requête selon le rôle et la table réels.
//
// La correspondance chemin -> table est dérivée des appels verifierDroit
// déjà en place dans chaque route (voir les fichiers src/app/api/**/route.ts).
// Elle ne couvre que les chemins adossés à une table de la matrice
// d'autorisation ; les chemins à logique d'accès propre (self-service
// /api/moi/*, API publique /api/public/*, webhooks signés, authentification
// tierce...) restent hors de cette correspondance et continuent de gérer
// leur propre contrôle, déjà vérifié par ailleurs.
const PREFIXES_RBAC: ReadonlyArray<{ prefix: string; table: string }> = [
  { prefix: "/api/adherents", table: "adherents" },
  { prefix: "/api/artistes", table: "artistes" },
  { prefix: "/api/billets", table: "billets" },
  { prefix: "/api/budget", table: "budget" },
  { prefix: "/api/consentements", table: "consentements" },
  { prefix: "/api/contacts", table: "contacts" },
  { prefix: "/api/cotisations", table: "cotisations" },
  { prefix: "/api/diffusion", table: "diffusion" },
  { prefix: "/api/documents", table: "documents" },
  { prefix: "/api/echanges", table: "echanges" },
  { prefix: "/api/echeances", table: "echeances" },
  { prefix: "/api/erreurs", table: "erreursApplication" },
  { prefix: "/api/evenements", table: "evenements" },
  { prefix: "/api/export-fec", table: "mouvements" },
  { prefix: "/api/financements", table: "financements" },
  { prefix: "/api/lieux", table: "lieux" },
  { prefix: "/api/materiel", table: "materiel" },
  { prefix: "/api/modules", table: "modules" },
  { prefix: "/api/mouvements", table: "mouvements" },
  { prefix: "/api/pages-publiques", table: "pagesPubliques" },
  { prefix: "/api/paiements", table: "paiements" },
  { prefix: "/api/parametres-api/cles", table: "clesApi" },
  { prefix: "/api/questionnaires", table: "questionnaires" },
  { prefix: "/api/sav/tickets", table: "tickets" },
  { prefix: "/api/support/tickets", table: "tickets" },
  { prefix: "/api/utilisateurs", table: "utilisateurs" },
  { prefix: "/api/vitrine-informations", table: "vitrineInformations" },
  { prefix: "/api/whatsapp-groupes", table: "whatsappGroupes" },
  { prefix: "/api/webhooks/abonnements", table: "webhooksAbonnements" },
];

// Chemins volontairement hors contrôle table-wide bien qu'ils vivent sous
// un préfixe listé ci-dessus : leur route applique déjà un accès scopé ou
// volontairement élargi (voir les commentaires des routes concernées).
const CHEMINS_EXCLUS: ReadonlyArray<RegExp> = [
  // Liste minimale id + nom pour les @mentions du chatter, ouverte à tout
  // rôle authentifié (données non sensibles).
  /^\/api\/utilisateurs\/mentionnables$/,
  // Téléchargement du contenu d'un document : un artiste accède à ses
  // propres contrats/attestations (accès scopé par ligne).
  /^\/api\/documents\/[^/]+\/fichier$/,
];

const ROLES_CONNUS: ReadonlyArray<Role> = [
  "administrateur",
  "gestionnaire",
  "mc",
  "artiste",
  "pilotage",
  "editeur",
];

function estRole(valeur: string): valeur is Role {
  return ROLES_CONNUS.some((role) => role === valeur);
}

function correspond(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

function droitPourMethode(methode: string): Droit | null {
  switch (methode) {
    case "GET":
      return "lecture";
    case "POST":
    case "PATCH":
    case "PUT":
      return "ecriture";
    case "DELETE":
      return "suppression";
    default:
      return null;
  }
}

export function verifierRbacCentralise(request: NextRequest, role: string): NextResponse | null {
  const { pathname } = request.nextUrl;

  if (CHEMINS_EXCLUS.some((motif) => motif.test(pathname))) return null;

  const regles = PREFIXES_RBAC.filter((regle) => correspond(pathname, regle.prefix));
  if (regles.length === 0) return null;

  // Chemin le plus spécifique en cas de recouvrement entre deux préfixes.
  const regle = regles.reduce((plusLong, courant) =>
    courant.prefix.length > plusLong.prefix.length ? courant : plusLong,
  );

  const droit = droitPourMethode(request.method);
  if (!droit) return null;

  if (!estRole(role) || !estAutorise(role, regle.table, droit)) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 403 });
  }

  return null;
}