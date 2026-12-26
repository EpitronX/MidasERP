import Link from "next/link";
import BoutonDeconnexion from "@/components/bouton-deconnexion";

const SECTIONS: { href: string; libelle: string }[] = [
  { href: "/evenements", libelle: "Événements" },
  { href: "/lieux", libelle: "Lieux" },
  { href: "/artistes", libelle: "Artistes" },
  { href: "/contacts", libelle: "Contacts" },
  { href: "/billets", libelle: "Billets" },
  { href: "/paiements", libelle: "Paiements" },
  { href: "/mouvements", libelle: "Mouvements" },
  { href: "/echeances", libelle: "Échéances" },
  { href: "/financements", libelle: "Financements" },
  { href: "/adherents", libelle: "Adhérents" },
  { href: "/cotisations", libelle: "Cotisations" },
  { href: "/budget", libelle: "Budget" },
  { href: "/materiel", libelle: "Matériel" },
  { href: "/echanges", libelle: "Échanges" },
  { href: "/consentements", libelle: "Consentements" },
];

export default function BarreNavigation() {
  return (
    <nav className="barre-navigation" aria-label="Navigation principale">
      <ul>
        <li>
          <Link href="/">MIDAS ERP</Link>
        </li>
        {SECTIONS.map((section) => (
          <li key={section.href}>
            <Link href={section.href}>{section.libelle}</Link>
          </li>
        ))}
        <li style={{ marginLeft: "auto" }}>
          <BoutonDeconnexion />
        </li>
      </ul>
    </nav>
  );
}
