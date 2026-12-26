import Link from "next/link";
import { exigerRoleEditeur } from "@/lib/autorisation";

// Liens vers les écrans de modération/suivi déjà développés côté éditeur,
// chacun sur sa propre branche en attente de fusion (voir le fil de
// discussion du projet) : regroupés ici pour qu'ils soient accessibles
// depuis un seul point d'entrée une fois fusionnés, plutôt que dispersés.
const ECRANS_EXTERNES = [
  { href: "/sav", libelle: "Tickets SAV" },
  { href: "/erreurs", libelle: "Suivi d'erreurs" },
  { href: "/modules", libelle: "Modération du store" },
  { href: "/communaute/moderation", libelle: "Modération communauté" },
];

export default async function EditeurLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await exigerRoleEditeur();

  return (
    <div className="back-office">
      <nav className="back-office__nav" aria-label="Back-office éditeur">
        <ul>
          <li>
            <Link href="/editeur">Tableau de bord</Link>
          </li>
          <li>
            <Link href="/editeur/clients">Clients &amp; abonnements</Link>
          </li>
        </ul>
        <ul>
          {ECRANS_EXTERNES.map((ecran) => (
            <li key={ecran.href}>
              <Link href={ecran.href}>{ecran.libelle}</Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="back-office__contenu">{children}</div>
    </div>
  );
}
