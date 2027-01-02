import Link from "next/link";
import BoutonDeconnexion from "@/components/bouton-deconnexion";
import { estAutorise, type Role } from "@/lib/autorisation";
import { obtenirVocabulaire, obtenirProfilOrganisation } from "@/lib/vocabulaire";

const SECTIONS: { href: string; libelle: string; table: string }[] = [
  { href: "/pilotage", libelle: "Tableau de bord", table: "tableauBord" },
  { href: "/evenements", libelle: "Événements", table: "evenements" },
  { href: "/lieux", libelle: "Lieux", table: "lieux" },
  { href: "/artistes", libelle: "Artistes", table: "artistes" },
  { href: "/contacts", libelle: "Contacts", table: "contacts" },
  { href: "/billets", libelle: "Billets", table: "billets" },
  { href: "/paiements", libelle: "Paiements", table: "paiements" },
  { href: "/mouvements", libelle: "Mouvements", table: "mouvements" },
  { href: "/export-fec", libelle: "Export FEC", table: "mouvements" },
  { href: "/echeances", libelle: "Échéances", table: "echeances" },
  { href: "/financements", libelle: "Financements", table: "financements" },
  { href: "/adherents", libelle: "Adhérents", table: "adherents" },
  { href: "/cotisations", libelle: "Cotisations", table: "cotisations" },
  { href: "/budget", libelle: "Budget", table: "budget" },
  { href: "/materiel", libelle: "Matériel", table: "materiel" },
  { href: "/echanges", libelle: "Échanges", table: "echanges" },
  { href: "/consentements", libelle: "Consentements", table: "consentements" },
  { href: "/utilisateurs", libelle: "Utilisateurs", table: "utilisateurs" },
  { href: "/pages-publiques", libelle: "Pages publiques", table: "pagesPubliques" },
  {
    href: "/parametres-vitrine",
    libelle: "Paramètres vitrine",
    table: "vitrineInformations",
  },
  {
    href: "/parametres-organisation",
    libelle: "Profil d'organisation",
    table: "parametresOrganisation",
  },
  { href: "/questionnaires", libelle: "Questionnaires", table: "questionnaires" },
  {
    href: "/parametres/champs-personnalises",
    libelle: "Champs personnalisés",
    table: "champsPersonnalisesDefinitions",
  },
  { href: "/documents", libelle: "Documents", table: "documents" },
  { href: "/factures", libelle: "Factures", table: "factures" },
  {
    href: "/approbations",
    libelle: "Approbations",
    table: "demandesApprobation",
  },
  {
    href: "/whatsapp-groupes",
    libelle: "Groupes WhatsApp",
    table: "whatsappGroupes",
  },
  // Lecture réservée au rôle "editeur" (équipe MIDAS) dans MATRICE : ce
  // lien reste donc masqué pour tous les rôles clients.
  { href: "/erreurs", libelle: "Erreurs", table: "erreursApplication" },
  { href: "/corbeille", libelle: "Corbeille", table: "corbeille" },
];

// Même droit ("tickets"), deux destinations selon le déploiement : /support
// (conteneur client, CLIENT_ID défini) pour ouvrir/suivre ses propres
// tickets, /sav (registre central, CLIENT_ID absent) pour la vue tous
// clients confondus de l'équipe MIDAS.
const SECTION_SAV = (estConteneurClient: boolean) => ({
  href: estConteneurClient ? "/support" : "/sav",
  libelle: estConteneurClient ? "Support" : "Tickets SAV",
  table: "tickets",
});

// Modération du store de modules (store.midaserp) : la table modules vit
// uniquement dans le schéma du registre central, jamais chez un client.
const SECTION_MODERATION_MODULES = {
  href: "/modules",
  libelle: "Store (modération)",
  table: "modules",
};

// Modules du store souscrits par la structure, côté conteneur client
// uniquement (interroge le registre central via REGISTRE_URL/CLIENT_ID) :
// ouvert à tout utilisateur connecté, pas de droit table-wide dédié.
const SECTION_MODULES_ACTIFS = { href: "/modules-actifs", libelle: "Modules" };

// Clés de l'API publique, côté conteneur client uniquement (le registre
// central n'a pas d'écran propre pour ça) : voir /api/cles-api côté
// registre, /api/parametres-api/cles côté conteneur.
const SECTION_PARAMETRES_API = { href: "/parametres-api", libelle: "API publique", table: "clesApi" };

// Libre-service pour le rôle artiste : pas de droit table-wide (voir
// MATRICE), mais un accès dédié en lecture à ses propres données.
const SECTIONS_ARTISTE = [
  { href: "/mes-evenements", libelle: "Mes dates" },
  { href: "/mes-paiements", libelle: "Mes paiements" },
  { href: "/mes-documents", libelle: "Mes documents" },
];

export default async function BarreNavigation({ role }: { role: string }) {
  const estConteneurClient = Boolean(process.env.CLIENT_ID);
  // Scan QR des billets (contrôle d'entrée, accès mobile) : réservé à qui
  // peut déjà modifier les billets, même périmètre que MATRICE.
  const peutScannerBillets = estAutorise(role as Role, "billets", "ecriture");
  // Vocabulaire dynamique par profil d'organisation (D, adhérents/
  // cotisations deviennent clients/règlements pour un profil PME ou
  // auto-entrepreneur) : seul le registre central (hors conteneur client)
  // n'a pas de profil propre, "association" par défaut y est sans effet
  // visible (aucun lien adhérents/cotisations dans ce contexte).
  const profil = estConteneurClient ? await obtenirProfilOrganisation() : null;
  const vocabulaire = estConteneurClient ? await obtenirVocabulaire() : null;
  const appliquerVocabulaire = (section: { href: string; libelle: string; table?: string }) => {
    if (!vocabulaire) return section;
    if (section.href === "/adherents") return { ...section, libelle: vocabulaire.adherents };
    if (section.href === "/cotisations") return { ...section, libelle: vocabulaire.cotisations };
    return section;
  };
  // Livre des recettes chronologique : module propre au profil
  // auto-entrepreneur (D, profils d'organisation), masqué pour les deux
  // autres profils plutôt que montré sans objet.
  const SECTION_LIVRE_RECETTES = { href: "/livre-recettes", libelle: "Livre des recettes", table: "mouvements" };
  const sections =
    role === "artiste"
      ? [...SECTIONS_ARTISTE, ...(estConteneurClient ? [SECTION_MODULES_ACTIFS] : [])]
      : [
          ...[
            ...SECTIONS,
            SECTION_SAV(estConteneurClient),
            ...(estConteneurClient ? [SECTION_PARAMETRES_API] : []),
            ...(estConteneurClient ? [] : [SECTION_MODERATION_MODULES]),
            ...(profil === "auto_entrepreneur" ? [SECTION_LIVRE_RECETTES] : []),
          ]
            .filter((section) => estAutorise(role as Role, section.table, "lecture"))
            .map(appliquerVocabulaire),
          ...(estConteneurClient ? [SECTION_MODULES_ACTIFS] : []),
        ];

  return (
    <nav className="barre-navigation" aria-label="Navigation principale">
      <ul>
        <li>
          <Link href="/">MIDAS ERP</Link>
        </li>
        {sections.map((section) => (
          <li key={section.href}>
            <Link href={section.href}>{section.libelle}</Link>
          </li>
        ))}
        {peutScannerBillets && (
          <li>
            <Link href="/billets/scan">Scan billets</Link>
          </li>
        )}
        <li>
          <Link href="/notifications">Notifications</Link>
        </li>
        <li className="barre-navigation__deconnexion">
          <BoutonDeconnexion />
        </li>
      </ul>
    </nav>
  );
}
