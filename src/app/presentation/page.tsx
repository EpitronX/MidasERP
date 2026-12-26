import type { Metadata } from "next";
import Link from "next/link";
import TarifsToggle from "./tarifs-toggle";

export const metadata: Metadata = {
  title: "MIDAS ERP — La gestion des associations de spectacle vivant",
  description:
    "MIDAS ERP centralise événements, artistes, billetterie, finances et vie associative dans un seul outil, avec répartition automatique des recettes. Essai gratuit.",
};

const MODULES = [
  "Événements",
  "Lieux",
  "Artistes",
  "Contacts",
  "Billets",
  "Paiements",
  "Mouvements",
  "Échéances",
  "Financements",
  "Adhérents",
  "Cotisations",
  "Budget",
  "Matériel",
  "Échanges",
  "Consentements",
  "Utilisateurs",
];

export default function PagePresentation() {
  return (
    <main className="lp">
      <header className="lp-entete">
        <div className="lp-entete__contenu">
          <span className="lp-logo">MIDAS ERP</span>
          <nav className="lp-entete__nav">
            <a href="#fonctionnalites">Fonctionnalités</a>
            <a href="#tarifs">Tarifs</a>
            <a href="#contact">Contact</a>
            <Link href="/login">Connexion</Link>
          </nav>
        </div>
      </header>

      <section className="lp-hero">
        <div className="lp-hero__contenu">
          <p className="lp-hero__sur-titre">Pour les associations de spectacle vivant</p>
          <h1>Gérez votre association, pas des tableurs</h1>
          <p className="lp-hero__accroche">
            MIDAS ERP réunit dans un seul outil la billetterie, la programmation d&apos;artistes,
            la trésorerie et la vie associative, avec la répartition automatique des recettes
            d&apos;un événement entre l&apos;association, les artistes et le lieu.
          </p>
          <div className="lp-hero__actions">
            <a className="lp-bouton lp-bouton--primaire lp-bouton--grand" href="#tarifs">
              Essayer gratuitement
            </a>
            <a className="lp-bouton lp-bouton--secondaire lp-bouton--grand" href="#fonctionnalites">
              Découvrir le produit
            </a>
          </div>
          <p className="lp-hero__note">
            Offre Découverte gratuite avec plafonds d&apos;usage. Sans engagement.
          </p>
        </div>
      </section>

      <section className="lp-section lp-section--alt" id="pourquoi">
        <div className="lp-section__contenu">
          <h2>Pensé pour la scène, pas pour le e-commerce</h2>
          <p className="lp-texte-intro">
            Les outils de gestion associative généralistes couvrent les adhésions et les
            événements, mais pas le cœur du métier du spectacle vivant : cachets d&apos;artistes,
            répartition de recettes de billetterie, suivi de matériel technique et des lieux. MIDAS
            ERP est construit autour de ces besoins dès le départ.
          </p>
          <div className="lp-cartes">
            <article className="lp-carte">
              <h3>Répartition automatique des recettes</h3>
              <p>
                À chaque événement, les recettes de billetterie se répartissent automatiquement
                entre l&apos;association, les artistes programmés et le lieu, selon les règles que
                vous définissez. Fini les calculs manuels après chaque soirée.
              </p>
            </article>
            <article className="lp-carte">
              <h3>Une vitrine publique pour chaque client</h3>
              <p>
                Chaque structure dispose de sa propre vitrine publique pour présenter sa
                programmation, avec sous-domaine dédié et traduction automatique, sans
                développement supplémentaire.
              </p>
            </article>
            <article className="lp-carte">
              <h3>Vos données, pas partagées</h3>
              <p>
                Chaque client dispose de son propre conteneur applicatif et de sa propre base de
                données : vos informations ne sont jamais mélangées avec celles d&apos;une autre
                structure.
              </p>
            </article>
          </div>
        </div>
      </section>

      <section className="lp-section" id="fonctionnalites">
        <div className="lp-section__contenu">
          <h2>16 modules métier, un seul outil</h2>
          <p className="lp-texte-intro">
            Des lieux à la trésorerie, en passant par les adhérents et le matériel : tout ce que
            gère une association de spectacle vivant au quotidien, connecté dans la même
            application.
          </p>
          <ul className="lp-modules">
            {MODULES.map((module) => (
              <li key={module} className="lp-modules__item">
                {module}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="lp-section lp-section--alt" id="tarifs">
        <div className="lp-section__contenu">
          <h2>Des tarifs simples, pensés pour une association</h2>
          <p className="lp-texte-intro">
            Quatre paliers, du gratuit au sur-mesure. Les tarifs ci-dessous concernent les
            associations ; une grille dédiée existe pour les structures professionnelles (PME).
          </p>
          <TarifsToggle />
        </div>
      </section>

      <section className="lp-cta-finale" id="contact">
        <div className="lp-section__contenu">
          <h2>Prêt à essayer MIDAS ERP ?</h2>
          <p>
            Démarrez gratuitement, sans carte bancaire, ou écrivez-nous pour en discuter avant de
            vous lancer.
          </p>
          <div className="lp-hero__actions">
            <Link className="lp-bouton lp-bouton--primaire lp-bouton--grand" href="/login">
              Créer mon compte
            </Link>
            <a
              className="lp-bouton lp-bouton--secondaire lp-bouton--grand"
              href="mailto:contact@midaserp.com"
            >
              Nous écrire
            </a>
          </div>
        </div>
      </section>

      <footer className="lp-pied">
        <p>© {new Date().getFullYear()} MIDAS ERP. Fait à Strasbourg.</p>
      </footer>
    </main>
  );
}
