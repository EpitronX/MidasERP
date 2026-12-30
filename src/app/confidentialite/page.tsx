export const dynamic = "force-dynamic";

// Politique de confidentialité destinée aux visiteurs de la vitrine
// publique d'un client (pas aux utilisateurs internes de l'ERP, qui ont
// leur propre information lors de la création de leur compte). Gabarit à
// faire relire par un juriste avant publication, voir le cadrage RGPD du
// thread "Cadrer la conformité RGPD et les consentements".
export default function ConfidentialitePage() {
  const clientNom = process.env.CLIENT_NOM ?? "[nom de l'association cliente à renseigner]";
  const contactDpo = process.env.CLIENT_CONTACT_RGPD ?? "[contact RGPD de l'association à renseigner]";

  // Suivi d'expérience OpenReplay (complément T-048g) : la section n'est
  // affichée que si l'outil est provisionné — même condition de démarrage
  // que le tracker côté client (NEXT_PUBLIC_OPENREPLAY_PROJECT_KEY, lue à la
  // compilation). Sans projet OpenReplay, rien ne tourne : rien à déclarer.
  const suiviUxActif = Boolean(process.env.NEXT_PUBLIC_OPENREPLAY_PROJECT_KEY);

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
      {suiviUxActif && (
        <>
          <h2>Suivi d&apos;expérience utilisateur</h2>
          <p>
            Avec votre accord explicite, ce site enregistre des séances
            d&apos;utilisation (replays) à l&apos;aide d&apos;un outil de
            mesure auto-hébergé, OpenReplay, afin de détecter les
            difficultés d&apos;usage. Rien ne démarre sans votre accord, et
            vous pouvez le retirer à tout moment, sans impact sur les
            fonctionnalités.
          </p>
          <p>Ce suivi est encadré par les garanties suivantes :</p>
          <ul>
            <li>
              le contenu des pages est masqué par défaut dans les replays :
              seules les zones explicitement marquées comme anodines peuvent
              apparaître, et les champs de saisie, adresses e-mail, numéros
              de téléphone et montants sont obscurcis ;
            </li>
            <li>
              votre identifiant de session est pseudonymisé : nom, prénom et
              coordonnées ne figurent jamais en clair dans un replay ;
            </li>
            <li>
              le serveur de collecte reçoit toutefois votre adresse IP et
              des informations techniques sur votre navigateur, nécessaires
              à la délivrance du service de mesure ;
            </li>
            <li>
              les pages publiques (connexion, mentions légales, réponses aux
              questionnaires, vitrine, widget) ainsi que cette page de
              politique de confidentialité ne sont jamais enregistrées ;
            </li>
            <li>
              le signal Do Not Track de votre navigateur est respecté.
            </li>
          </ul>
          <p>
            Vous pouvez changer d&apos;avis ou retirer votre accord à tout
            moment via le lien « Gérer le suivi d&apos;expérience » en bas à
            droite de chaque page. Pour demander la suppression de séances
            déjà enregistrées, écrivez à {contactDpo}.
          </p>
        </>
      )}
    </main>
  );
}
