export const dynamic = "force-dynamic";

// Politique de confidentialité destinée aux visiteurs de la vitrine
// publique d'un client (pas aux utilisateurs internes de l'ERP, qui ont
// leur propre information lors de la création de leur compte). Gabarit à
// faire relire par un juriste avant publication, voir le cadrage RGPD du
// thread "Cadrer la conformité RGPD et les consentements".
export default function ConfidentialitePage() {
  const clientNom = process.env.CLIENT_NOM ?? "[nom de l'association cliente à renseigner]";
  const contactDpo = process.env.CLIENT_CONTACT_RGPD ?? "[contact RGPD de l'association à renseigner]";

  return (
    <main>
      <h1>Politique de confidentialité</h1>
      <p>
        Ce site est publié par {clientNom}, responsable du traitement des
        données que vous nous transmettez (par exemple via un formulaire de
        contact, le cas échéant).
      </p>
      <h2>Finalités</h2>
      <p>
        Les données collectées servent uniquement à répondre à vos demandes
        et, si vous y consentez explicitement, à vous informer de nos
        actualités par e-mail.
      </p>
      <h2>Durée de conservation</h2>
      <p>
        Les données sont conservées pour la durée nécessaire à ces finalités,
        et supprimées ou anonymisées au-delà.
      </p>
      <h2>Vos droits</h2>
      <p>
        Vous disposez d&apos;un droit d&apos;accès, de rectification,
        d&apos;effacement et de portabilité de vos données, ainsi que du
        droit de retirer votre consentement à tout moment. Pour exercer ces
        droits, contactez {contactDpo}. Vous disposez aussi du droit
        d&apos;introduire une réclamation auprès de la CNIL
        (www.cnil.fr).
      </p>
    </main>
  );
}
