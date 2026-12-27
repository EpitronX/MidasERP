"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ONGLETS = [
  { href: "/parametres/structure", libelle: "Structure & identité" },
  { href: "/parametres/fiscalite", libelle: "Fiscalité & comptabilité" },
  { href: "/parametres/documents", libelle: "Documents & numérotation" },
  { href: "/parametres/equipe", libelle: "Équipe & rôles" },
  { href: "/parametres/paiements", libelle: "Paiements & connexions" },
  { href: "/parametres/vitrine-donnees", libelle: "Vitrine & données" },
];

export default function ParametresOnglets() {
  const chemin = usePathname();

  return (
    <nav className="parametres__onglets" aria-label="Sections des paramètres">
      <ul>
        {ONGLETS.map((onglet) => (
          <li key={onglet.href}>
            <Link
              href={onglet.href}
              aria-current={chemin === onglet.href ? "page" : undefined}
            >
              {onglet.libelle}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
