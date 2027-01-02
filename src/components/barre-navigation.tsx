import Link from "next/link";
import { headers } from "next/headers";
import BadgeMentions from "@/components/badge-mentions";
import BoutonDeconnexion from "@/components/bouton-deconnexion";
import PaletteCommande, {
  type ItemPaletteCommande,
} from "@/components/palette-commande";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { estAutorise, type Role } from "@/lib/autorisation";
import styles from "./barre-navigation.module.css";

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
  {
    href: "/comptabilite",
    libelle: "Comptabilité",
    table: "ecrituresComptables",
  },
  { href: "/echeances", libelle: "Échéances", table: "echeances" },
  { href: "/financements", libelle: "Financements", table: "financements" },
  { href: "/adherents", libelle: "Adhérents", table: "adherents" },
  { href: "/cotisations", libelle: "Cotisations", table: "cotisations" },
  { href: "/dons", libelle: "Dons", table: "dons" },
  {
    href: "/releves-bancaires",
    libelle: "Relevés bancaires",
    table: "relevesBancaires",
  },
  { href: "/budget", libelle: "Budget", table: "budget" },
  {
    href: "/parametres-financiers",
    libelle: "Paramètres financiers",
    table: "parametresFinanciers",
  },
  { href: "/materiel", libelle: "Matériel", table: "materiel" },
  { href: "/echanges", libelle: "Échanges", table: "echanges" },
  { href: "/consentements", libelle: "Consentements", table: "consentements" },
  { href: "/utilisateurs", libelle: "Utilisateurs", table: "utilisateurs" },
  {
    href: "/configuration-initiale",
    libelle: "Configuration initiale",
    table: "parametresEntite",
  },
  {
    href: "/diffusion-plateformes",
    libelle: "Diffusion plateformes",
    table: "diffusionPlateformes",
  },
  {
    href: "/parametres-ia",
    libelle: "Copilote IA",
    table: "copiloteIa",
  },
  {
    href: "/pages-publiques",
    libelle: "Pages publiques",
    table: "pagesPubliques",
  },
  {
    href: "/parametres-vitrine",
    libelle: "Paramètres vitrine",
    table: "vitrineInformations",
  },
  {
    href: "/questionnaires",
    libelle: "Questionnaires",
    table: "questionnaires",
  },
  { href: "/documents", libelle: "Documents", table: "documents" },
  {
    href: "/whatsapp-groupes",
    libelle: "Groupes WhatsApp",
    table: "whatsappGroupes",
  },
  {
    href: "/prospection",
    libelle: "Prospection",
    table: "campagnesProspection",
  },
  {
    href: "/parametres-prospection",
    libelle: "Comptes de prospection",
    table: "connecteursProspection",
  },
  // Lecture réservée au rôle "editeur" (équipe MIDAS) dans MATRICE : ce
  // lien reste donc masqué pour tous les rôles clients.
  { href: "/erreurs", libelle: "Erreurs", table: "erreursApplication" },
  // Idem : réservé à "editeur" dans MATRICE (table demandesAmelioration).
  {
    href: "/retours-utilisateurs",
    libelle: "Retours utilisateurs",
    table: "demandesAmelioration",
  },
];

// V-MAQ-9 : top-bar d'onglets (transposition sobre maquette, préférence COORD1).
// Onglets = représentants réels de SECTIONS (pas d'onglets fictifs maquette).
// Chaque onglet pointe vers une page réelle existante ; gating identique à la nav
// (estAutorise sur la même table). Le rail latéral maquette n'est PAS retenu :
// il entrerait en conflit avec la nav existante (35 modules) et le mobile <details>.
const ONGLETS_SECTIONS: { href: string; libelle: string; table: string }[] = [
  { href: "/pilotage", libelle: "Tableau de bord", table: "tableauBord" },
  { href: "/evenements", libelle: "Événements", table: "evenements" },
  { href: "/billets", libelle: "Billets", table: "billets" },
  { href: "/comptabilite", libelle: "Comptabilité", table: "ecrituresComptables" },
  { href: "/pages-publiques", libelle: "Pages publiques", table: "pagesPubliques" },
  { href: "/utilisateurs", libelle: "Utilisateurs", table: "utilisateurs" },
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
// même garde que la page (/modules-actifs) — droit abonnementsModules:lecture.
const SECTION_MODULES_ACTIFS = { href: "/modules-actifs", libelle: "Modules" };

// Clés de l'API publique, côté conteneur client uniquement (le registre
// central n'a pas d'écran propre pour ça) : voir /api/cles-api côté
// registre, /api/parametres-api/cles côté conteneur.
const SECTION_PARAMETRES_API = {
  href: "/parametres-api",
  libelle: "API publique",
  table: "clesApi",
};

// Espace communautaire (registre central) : page d'accueil publique
// (/communaute, src/app/communaute/page.tsx) sans garde de rôle ni vérification
// MATRICE. Aucune table MATRICE ne couvre ce module (contributions_communaute /
// contributions_communaute_signalements absentes de MATRICE). Gating nav :
// affiché uniquement sur le registre central (!estConteneurClient), car la table
// vit dans le schéma registre (src/db/schema.ts), pas dans les conteneurs clients.
const SECTION_COMMUNAUTE = {
  href: "/communaute",
  libelle: "Communauté",
};

// Store de modules (registre central) : page d'accueil publique
// (/store, src/app/store/page.tsx) sans garde de rôle. La table `modules` existe
// dans MATRICE mais uniquement pour la modération admin (/modules, "Store
// (modération)") ; le catalogue public /store n'a pas de garde de rôle/MATRICE.
// Gating nav : affiché uniquement sur le registre central (!estConteneurClient),
// car le catalogue repose sur le schéma registre (src/db/schema.ts).
const SECTION_STORE = {
  href: "/store",
  libelle: "Store",
};

// Libre-service pour le rôle artiste : pas de droit table-wide (voir
// MATRICE), mais un accès dédié en lecture à ses propres données.
const SECTIONS_ARTISTE = [
  { href: "/mes-evenements", libelle: "Mes dates" },
  { href: "/mes-paiements", libelle: "Mes paiements" },
  { href: "/mes-documents", libelle: "Mes documents" },
];

function estLienActif(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

async function obtenirCheminCourant(): Promise<string> {
  try {
    const entetes = await headers();
    const brut =
      entetes.get("x-pathname") ??
      entetes.get("x-next-pathname") ??
      entetes.get("x-invoke-path") ??
      entetes.get("next-url") ??
      entetes.get("x-url") ??
      "";
    if (!brut) return "";
    if (brut.startsWith("/")) return brut.split("?")[0];
    return new URL(brut).pathname;
  } catch {
    return "";
  }
}

export default async function BarreNavigation({ role }: { role: string }) {
  const estConteneurClient = Boolean(process.env.CLIENT_ID);
  const cheminCourant = await obtenirCheminCourant();
  // Scan QR des billets (contrôle d'entrée, accès mobile) : réservé à qui
  // peut déjà modifier les billets, même périmètre que MATRICE.
  const peutScannerBillets = estAutorise(role as Role, "billets", "ecriture");
  const peutVoirModulesActifs =
    estConteneurClient &&
    estAutorise(role as Role, "abonnementsModules", "lecture");
  const sections =
    role === "artiste"
      ? [
          ...SECTIONS_ARTISTE,
          ...(peutVoirModulesActifs ? [SECTION_MODULES_ACTIFS] : []),
        ]
      : [
          ...[
            ...SECTIONS,
            SECTION_SAV(estConteneurClient),
            ...(estConteneurClient ? [SECTION_PARAMETRES_API] : []),
            ...(estConteneurClient ? [] : [SECTION_MODERATION_MODULES]),
            // Registre central uniquement : communaute/store sont des pages
            // publiques du registre (schema.ts) sans garde de rôle/MATRICE.
            ...(!estConteneurClient ? [SECTION_COMMUNAUTE, SECTION_STORE] : []),
          ].filter((section) =>
            "table" in section && typeof section.table === "string"
              ? estAutorise(role as Role, section.table, "lecture")
              : true,
          ),
          ...(peutVoirModulesActifs ? [SECTION_MODULES_ACTIFS] : []),
        ];

  // V-MAQ-9 : onglets de sections (top-bar). Gating identique à la nav.
  const onglets =
    role === "artiste"
      ? SECTIONS_ARTISTE
      : ONGLETS_SECTIONS.filter((section) =>
          estAutorise(role as Role, section.table, "lecture"),
        );

  const itemsPalette: ItemPaletteCommande[] = [
    ...sections.map(({ href, libelle }) => ({ href, libelle })),
    ...(peutScannerBillets
      ? [{ href: "/billets/scan", libelle: "Scan billets" }]
      : []),
    { href: "/notifications", libelle: "Notifications" },
  ];

  return (
    <>
      <nav className={`barre-navigation ${styles.racine}`} aria-label="Navigation principale">
        <details className="barre-navigation__mobile">
          <summary
            className={`barre-navigation__toggle ${styles.bascule}`}
            aria-label="Ouvrir ou fermer le menu de navigation"
          >
            Menu
          </summary>
          <ul id="barre-navigation-menu" className="barre-navigation__menu">
            <li className={styles.marqueItem}>
              <Link
                href="/"
                className={`${styles.lien} ${styles.marqueLien}`}
                aria-current={estLienActif(cheminCourant, "/") ? "page" : undefined}
              >
                <span className={`cut-xs ${styles.monogramme}`} aria-hidden="true">
                  M
                </span>
                <span className={styles.nomMarque}>MIDAS ERP</span>
              </Link>
            </li>
            {sections.map((section) => (
              <li key={section.href}>
                <Link
                  href={section.href}
                  className={styles.lien}
                  aria-current={
                    estLienActif(cheminCourant, section.href) ? "page" : undefined
                  }
                >
                  {section.libelle}
                </Link>
              </li>
            ))}
            {peutScannerBillets && (
              <li>
                <Link
                  href="/billets/scan"
                  className={styles.lien}
                  aria-current={
                    estLienActif(cheminCourant, "/billets/scan") ? "page" : undefined
                  }
                >
                  Scan billets
                </Link>
              </li>
            )}
            <li>
              <Link
                href="/notifications"
                className={styles.lien}
                aria-current={
                  estLienActif(cheminCourant, "/notifications") ? "page" : undefined
                }
              >
                Notifications <BadgeMentions />
              </Link>
            </li>
            <li>
              <ThemeToggle />
            </li>
            <li className="barre-navigation__deconnexion">
              <BoutonDeconnexion />
            </li>
          </ul>
        </details>
      </nav>
      {onglets.length > 0 && (
        <nav className={styles.barreOnglets} aria-label="Sections">
          <ul className={styles.listeOnglets}>
            {onglets.map((onglet) => (
              <li key={onglet.href}>
                <Link
                  href={onglet.href}
                  className={`cut-xs ${styles.onglet}`}
                  aria-current={
                    estLienActif(cheminCourant, onglet.href) ? "page" : undefined
                  }
                >
                  {onglet.libelle}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
      <PaletteCommande items={itemsPalette} />
    </>
  );
}
