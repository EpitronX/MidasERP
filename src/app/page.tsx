import Link from "next/link";
import { cookies } from "next/headers";
import { verifierJetonSession } from "@/lib/auth";
import { estAutorise, type Role } from "@/lib/autorisation";

type Cta = { href: string; libelle: string; description: string };

function construireCtas(role: Role | null): Cta[] {
  if (role === "artiste") {
    return [
      {
        href: "/mes-evenements",
        libelle: "Mes dates",
        description: "Consulter vos prochaines dates et informations pratiques.",
      },
      {
        href: "/mes-paiements",
        libelle: "Mes paiements",
        description: "Suivre vos cachets et paiements.",
      },
      {
        href: "/mes-documents",
        libelle: "Mes documents",
        description: "Retrouver vos contrats et documents partagés.",
      },
      { href: "/vitrine", libelle: "Voir la vitrine", description: "Ouvrir la vitrine publique." },
    ];
  }

  if (!role) {
    return [
      {
        href: "/evenements/nouveau",
        libelle: "Créer un événement",
        description: "Démarrer avec votre premier événement.",
      },
      { href: "/billets", libelle: "Gérer les billets", description: "Enregistrer les billets." },
      { href: "/vitrine", libelle: "Voir la vitrine", description: "Vérifier l'affichage public." },
      {
        href: "/parametres-vitrine",
        libelle: "Paramètres vitrine",
        description: "Configurer les informations publiques.",
      },
    ];
  }

  const ctas: Cta[] = [];

  if (estAutorise(role, "evenements", "ecriture")) {
    ctas.push({
      href: "/evenements/nouveau",
      libelle: "Créer un événement",
      description: "Démarrer avec votre premier événement (nom + date).",
    });
  } else if (estAutorise(role, "evenements", "lecture")) {
    ctas.push({
      href: "/evenements",
      libelle: "Voir les événements",
      description: "Consulter les événements programmés.",
    });
  }

  if (estAutorise(role, "billets", "lecture")) {
    ctas.push({
      href: "/billets",
      libelle: "Gérer les billets",
      description: "Enregistrer ou suivre les billets de vos événements.",
    });
  }

  ctas.push({
    href: "/vitrine",
    libelle: "Voir la vitrine",
    description: "Vérifier ce que le public voit.",
  });

  if (estAutorise(role, "tableauBord", "lecture")) {
    ctas.push({
      href: "/pilotage",
      libelle: "Tableau de bord",
      description: "Suivre les indicateurs clés de l'activité.",
    });
  }

  if (estAutorise(role, "vitrineInformations", "lecture")) {
    ctas.push({
      href: "/parametres-vitrine",
      libelle: "Paramètres vitrine",
      description: "Configurer les informations affichées au public.",
    });
  }

  return ctas.slice(0, 5);
}

export default async function HomePage() {
  const magasinCookies = await cookies();
  const session = verifierJetonSession(magasinCookies.get("session")?.value ?? "");
  const role = (session?.role as Role | undefined) ?? null;
  const ctas = construireCtas(role);

  return (
    <main>
      <h1>MIDAS ERP</h1>
      <p>
        Plateforme de gestion pour MIDAS (spectacle vivant, Strasbourg).
        Utilisez le menu ci-dessus pour accéder aux événements, lieux,
        artistes, contacts, billets et à la gestion financière.
      </p>

      <section aria-labelledby="prochaines-etapes">
        <h2 id="prochaines-etapes">Prochaines étapes</h2>
        <p>
          Pour démarrer rapidement, suivez ce parcours d&apos;activation :
        </p>
        <ol>
          <li>
            <strong>Créer un événement</strong> — renseignez le nom et la date.
          </li>
          <li>
            <strong>Ajouter un billet</strong> — enregistrez une première place vendue ou invitée.
          </li>
          <li>
            <strong>Vérifier la vitrine</strong> — confirmez que l&apos;événement est visible publiquement.
          </li>
        </ol>

        <h3>Actions rapides</h3>
        <ul>
          {ctas.map((cta) => (
            <li key={cta.href}>
              <Link href={cta.href}>{cta.libelle}</Link>
              <span> — {cta.description}</span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
