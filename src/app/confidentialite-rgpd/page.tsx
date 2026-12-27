export const dynamic = "force-dynamic";

// Politique de confidentialité RGPD destinée aux clients de la plateforme
// (association/auto-entrepreneur/PME) et à leurs utilisateurs internes,
// complétée d'un modèle d'accord de sous-traitance (DPA). Distincte de
// /confidentialite, qui vise les visiteurs de la vitrine publique d'un
// client donné. Gabarit à faire relire par un juriste avant publication
// (cadrage RGPD, thread "Cadrer la conformité RGPD et les consentements").
export default function ConfidentialiteRgpdPage() {
  const editeur =
    process.env.EDITEUR_RAISON_SOCIALE ?? "[raison sociale de l'éditeur à renseigner]";
  const editeurAdresse =
    process.env.EDITEUR_ADRESSE ?? "[adresse de l'éditeur à renseigner]";
  const editeurContactRgpd =
    process.env.EDITEUR_CONTACT_RGPD ?? "[contact RGPD de l'éditeur à renseigner]";
  const hebergeurNom = process.env.HEBERGEUR_NOM ?? "[nom de l'hébergeur à renseigner]";
  const hebergeurAdresse =
    process.env.HEBERGEUR_ADRESSE ?? "[adresse de l'hébergeur à renseigner]";

  return (
    <main>
      <h1>Politique de confidentialité et conformité RGPD</h1>
      <p>
        {editeur} ({editeurAdresse}) édite la plateforme MIDAS ERP. Cette page
        décrit le traitement des données à caractère personnel des
        utilisateurs internes de la plateforme (adhérents, bénévoles,
        salariés, contacts) et les engagements de l&apos;éditeur en tant que
        sous-traitant au sens du RGPD.
      </p>

      <h2>Rôles au sens du RGPD</h2>
      <p>
        Chaque client (association, auto-entrepreneur ou PME) est responsable
        du traitement des données qu&apos;il saisit dans son espace MIDAS ERP
        (adhérents, contacts, paiements, etc.). {editeur} agit en qualité de
        sous-traitant : il héberge, stocke et traite ces données uniquement
        sur instruction du client, pour les finalités de fonctionnement de la
        plateforme.
      </p>

      <h2>Données traitées</h2>
      <p>
        Selon les modules activés par le client : identité et coordonnées des
        adhérents/contacts, historique d&apos;adhésion et de cotisation,
        données de paiement (jamais les coordonnées bancaires complètes, qui
        transitent par un prestataire de paiement tiers conforme PCI-DSS),
        comptes des utilisateurs internes (nom, e-mail, rôle).
      </p>

      <h2>Durée de conservation</h2>
      <p>
        Les données sont conservées pour la durée de la relation contractuelle
        avec le client, puis archivées ou supprimées selon les instructions du
        client et les obligations légales de conservation (notamment
        comptables et fiscales).
      </p>

      <h2>Sécurité et hébergement</h2>
      <p>
        Les données sont hébergées par {hebergeurNom} ({hebergeurAdresse}),
        dans un conteneur et une base de données dédiés à chaque client,
        isolés des autres clients de la plateforme.
      </p>

      <h2>Vos droits</h2>
      <p>
        Pour exercer vos droits d&apos;accès, de rectification,
        d&apos;effacement, de limitation, de portabilité ou d&apos;opposition
        sur des données traitées par un client de la plateforme, adressez-vous
        directement à ce client, responsable du traitement. Pour toute
        question sur le rôle de sous-traitant de {editeur}, contactez{" "}
        {editeurContactRgpd}. Vous disposez aussi du droit d&apos;introduire
        une réclamation auprès de la CNIL (www.cnil.fr).
      </p>

      <hr />

      <h2>Annexe : modèle d&apos;accord de sous-traitance RGPD (DPA)</h2>
      <p>
        Ce modèle résume les clauses de l&apos;article 28 du RGPD liant{" "}
        {editeur} (le sous-traitant) à chaque client (le responsable de
        traitement). Un exemplaire signé peut être fourni sur demande à{" "}
        {editeurContactRgpd}.
      </p>
      <h3>Objet et durée</h3>
      <p>
        Le sous-traitant traite les données du client pour la seule durée de
        fonctionnement de la plateforme MIDAS ERP, pour le compte du client et
        sur ses instructions documentées.
      </p>
      <h3>Nature et finalité du traitement</h3>
      <p>
        Hébergement, stockage, sauvegarde et mise à disposition applicative
        des données saisies par le client dans les modules qu&apos;il active
        (gestion des adhérents, événements, billetterie, paiements,
        documents).
      </p>
      <h3>Obligations du sous-traitant</h3>
      <ul>
        <li>Ne traiter les données que sur instruction documentée du client.</li>
        <li>Garantir la confidentialité des personnes autorisées à traiter les données.</li>
        <li>
          Mettre en œuvre les mesures de sécurité appropriées (isolation par
          client, chiffrement des mots de passe, sauvegardes).
        </li>
        <li>
          N&apos;avoir recours à un sous-traitant ultérieur (hébergeur,
          prestataire d&apos;envoi d&apos;e-mails, etc.) qu&apos;avec
          l&apos;autorisation préalable du client, et sous les mêmes
          obligations de protection des données.
        </li>
        <li>
          Notifier le client de toute violation de données dans les meilleurs
          délais après en avoir pris connaissance.
        </li>
        <li>
          Aider le client à répondre aux demandes d&apos;exercice des droits
          des personnes concernées.
        </li>
        <li>
          Au terme de la relation contractuelle, selon le choix du client,
          restituer les données dans un format réutilisable ou les supprimer,
          sauf obligation légale de conservation.
        </li>
      </ul>
      <h3>Sous-traitants ultérieurs connus à ce jour</h3>
      <p>
        Hébergeur ({hebergeurNom}), prestataire d&apos;envoi d&apos;e-mails
        transactionnels et d&apos;emailing (Brevo), prestataire de paiement en
        ligne (Stripe) lorsque ces modules sont activés par le client.
      </p>
    </main>
  );
}
