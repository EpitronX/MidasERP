import Link from "next/link";
import BadgeMidasErp from "@/components/badge-midaserp";
import PiedPageLegal from "@/components/pied-page-legal";
import styles from "./page-legale.module.css";

export const dynamic = "force-dynamic";

// Contenu minimal exigé pour un site d'éditeur de logiciel et pour chaque
// vitrine publique cliente (voir le cadrage RGPD, thread "Cadrer la
// conformité RGPD et les consentements"). Les variables d'environnement
// sont propres à chaque client associatif, injectées à l'installation du
// conteneur (voir scripts/provisionner-client.sh) ; non renseignées tant
// que les coordonnées réelles de l'éditeur, de l'hébergeur et du client
// ne sont pas encore fixées.
export default function MentionsLegalesPage() {
  const editeur = process.env.EDITEUR_RAISON_SOCIALE ?? "[raison sociale de l'éditeur à renseigner]";
  const editeurAdresse = process.env.EDITEUR_ADRESSE ?? "[adresse de l'éditeur à renseigner]";
  const editeurRcs = process.env.EDITEUR_RCS ?? "[numéro RCS/SIREN à renseigner]";
  const editeurContact = process.env.EDITEUR_CONTACT ?? "[contact de l'éditeur à renseigner]";
  const hebergeurNom = process.env.HEBERGEUR_NOM ?? "[nom de l'hébergeur à renseigner]";
  const hebergeurAdresse = process.env.HEBERGEUR_ADRESSE ?? "[adresse de l'hébergeur à renseigner]";
  const clientNom = process.env.CLIENT_NOM ?? "[nom de l'association cliente à renseigner]";

  return (
    <main className={styles.page}>
      <header className={styles.entete}>
        <p className={styles.surTitre}>Informations légales</p>
        <h1 className={styles.titre}>Mentions légales</h1>
        <p className={styles.intro}>
          Informations relatives à l&apos;éditeur du logiciel, au responsable de la publication
          et à l&apos;hébergement de ce site.
        </p>
      </header>

      <nav className={`${styles.toc} cut`} aria-label="Sommaire des mentions légales">
        <p className={styles.tocTitre}>Sommaire</p>
        <ul className={styles.tocListe}>
          <li><a className={styles.tocLien} href="#editeur-logiciel">Éditeur du logiciel</a></li>
          <li><a className={styles.tocLien} href="#responsable-publication">Responsable de la publication de ce site</a></li>
          <li><a className={styles.tocLien} href="#hebergement">Hébergement</a></li>
        </ul>
      </nav>

      <div className={styles.sections}>
        <section className={`${styles.section} cut`} aria-labelledby="editeur-logiciel">
          <h2 id="editeur-logiciel" className={styles.sectionTitre}>Éditeur du logiciel</h2>
          <p>
            {editeur}, {editeurAdresse}, {editeurRcs}. Contact : {editeurContact}.
          </p>
        </section>

        <section className={`${styles.section} cut`} aria-labelledby="responsable-publication">
          <h2 id="responsable-publication" className={styles.sectionTitre}>Responsable de la publication de ce site</h2>
          <p>{clientNom}, utilisateur de la plateforme MIDAS ERP.</p>
        </section>

        <section className={`${styles.section} cut`} aria-labelledby="hebergement">
          <h2 id="hebergement" className={styles.sectionTitre}>Hébergement</h2>
          <p>
            {hebergeurNom}, {hebergeurAdresse}.
          </p>
        </section>
      </div>

      <footer className={styles.pied}>
        <div className={styles.piedMeta}>
          <BadgeMidasErp />
          <PiedPageLegal />
        </div>
        <div className={styles.piedLiens}>
          <Link className={styles.piedLien} href="/confidentialite">Politique de confidentialité</Link>
        </div>
      </footer>
    </main>
  );
}
