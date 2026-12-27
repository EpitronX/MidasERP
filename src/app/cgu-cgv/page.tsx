export const dynamic = "force-dynamic";

// Conditions générales d'utilisation (accès à la plateforme) et de vente
// (abonnement payant), pour les clients de MIDAS ERP. Gabarit à faire
// relire par un juriste avant publication, même esprit que
// /mentions-legales et /confidentialite-rgpd (cadrage RGPD, thread
// "Cadrer la conformité RGPD et les consentements").
export default function CguCgvPage() {
  const editeur =
    process.env.EDITEUR_RAISON_SOCIALE ?? "[raison sociale de l'éditeur à renseigner]";
  const editeurContact =
    process.env.EDITEUR_CONTACT ?? "[contact de l'éditeur à renseigner]";

  return (
    <main>
      <h1>Conditions générales d&apos;utilisation et de vente</h1>
      <p>
        Les présentes conditions régissent l&apos;accès et l&apos;usage de la
        plateforme MIDAS ERP, éditée par {editeur}, ainsi que la souscription
        à une offre payante le cas échéant.
      </p>

      <h2>1. Objet</h2>
      <p>
        MIDAS ERP est un logiciel de gestion proposé en mode logiciel en tant
        que service (SaaS), à destination des associations, auto-entrepreneurs
        et petites et moyennes entreprises. Chaque client dispose d&apos;un
        espace dédié (conteneur et base de données propres).
      </p>

      <h2>2. Offres et paliers</h2>
      <p>
        La plateforme est proposée selon plusieurs paliers, dont un palier
        gratuit à fonctionnalités et volumes limités. Le détail des paliers,
        de leurs plafonds d&apos;usage et de leurs tarifs est communiqué au
        client avant toute souscription payante. Le passage à un palier
        supérieur ne prend effet qu&apos;après confirmation du client.
      </p>

      <h2>3. Compte et responsabilités du client</h2>
      <p>
        Le client est responsable de l&apos;exactitude des informations
        fournies, de la confidentialité des identifiants de ses utilisateurs,
        et du contenu qu&apos;il saisit ou publie via la plateforme (y compris
        sur sa vitrine publique le cas échéant).
      </p>

      <h2>4. Disponibilité et support</h2>
      <p>
        L&apos;éditeur met en œuvre des moyens raisonnables pour assurer la
        disponibilité du service, sans garantie de disponibilité continue. Le
        support est assuré selon les modalités propres à chaque palier.
      </p>

      <h2>5. Durée, résiliation et réversibilité</h2>
      <p>
        L&apos;abonnement est conclu pour la durée choisie à la souscription
        (mensuelle ou annuelle) et se renouvelle tacitement sauf résiliation.
        En cas de résiliation, le client peut demander un export de ses
        données dans un format réutilisable, dans les conditions précisées à
        la politique de confidentialité et RGPD.
      </p>

      <h2>6. Propriété intellectuelle</h2>
      <p>
        Le logiciel MIDAS ERP, sa documentation et ses éléments graphiques
        restent la propriété de l&apos;éditeur. Les données saisies par le
        client (adhérents, événements, pièces comptables, etc.) restent sa
        propriété exclusive.
      </p>

      <h2>7. Droit applicable</h2>
      <p>
        Les présentes conditions sont soumises au droit français. Tout litige
        relève, à défaut de résolution amiable, des tribunaux compétents.
      </p>

      <h2>8. Contact</h2>
      <p>
        Pour toute question relative aux présentes conditions : {editeurContact}.
      </p>
    </main>
  );
}
