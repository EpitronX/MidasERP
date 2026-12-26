import Link from "next/link";
import BoutonDeconnexion from "@/components/bouton-deconnexion";
import { estAutorise, type Role } from "@/lib/autorisation";

const SECTIONS: { href: string; libelle: string; table: string }[] = [
  { href: "/evenements", libelle: "Événements", table: "evenements" },
  { href: "/lieux", libelle: "Lieux", table: "lieux" },
  { href: "/artistes", libelle: "Artistes", table: "artistes" },
  { href: "/contacts", libelle: "Contacts", table: "contacts" },
  { href: "/billets", libelle: "Billets", table: "billets" },
  { href: "/paiements", libelle: "Paiements", table: "paiements" },
  { href: "/mouvements", libelle: "Mouvements", table: "mouvements" },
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
];

// Libre-service pour le rôle artiste : pas de droit table-wide (voir
// MATRICE), mais un accès dédié en lecture à ses propres données.
const SECTIONS_ARTISTE = [
  { href: "/mes-evenements", libelle: "Mes dates" },
  { href: "/mes-paiements", libelle: "Mes paiements" },
];

// Modules du store souscrits par la structure : ouvert à tout utilisateur
// connecté, quel que soit son rôle (voir /api/modules-actifs/[slug]/executer),
// pas de droit table-wide dédié.
const SECTION_MODULES = { href: "/modules-actifs", libelle: "Modules" };

export default function BarreNavigation({ role }: { role: string }) {
  const sections =
    role === "artiste"
      ? [...SECTIONS_ARTISTE, SECTION_MODULES]
      : [
          ...SECTIONS.filter((section) =>
            estAutorise(role as Role, section.table, "lecture"),
          ),
          SECTION_MODULES,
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
        <li className="barre-navigation__deconnexion">
          <BoutonDeconnexion />
        </li>
      </ul>
    </nav>
  );
}
