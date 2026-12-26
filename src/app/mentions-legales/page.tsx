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
    <main>
      <h1>Mentions légales</h1>
      <h2>Éditeur du logiciel</h2>
      <p>
        {editeur}, {editeurAdresse}, {editeurRcs}. Contact : {editeurContact}.
      </p>
      <h2>Responsable de la publication de ce site</h2>
      <p>{clientNom}, utilisateur de la plateforme MIDAS ERP.</p>
      <h2>Hébergement</h2>
      <p>
        {hebergeurNom}, {hebergeurAdresse}.
      </p>
    </main>
  );
}
