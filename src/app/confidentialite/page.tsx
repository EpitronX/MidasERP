import Link from "next/link";
import BadgeMidasErp from "@/components/badge-midaserp";
import PiedPageLegal from "@/components/pied-page-legal";
import styles from "./page-legale.module.css";

export const dynamic = "force-dynamic";

// Politique de confidentialité destinée aux visiteurs de la vitrine
// publique d'un client (pas aux utilisateurs internes de l'ERP, qui ont
// leur propre information lors de la création de leur compte). Gabarit à
// faire relire par un juriste avant publication, voir le cadrage RGPD du
// thread "Cadrer la conformité RGPD et les consentements".
// Complément T-048g partie B (art. 13 RGPD) : base légale par finalité,
// durées de conservation, destinataires/sous-traitants, transferts hors UE
// et cookie de session. Seules des durées réellement codées sont chiffrées
// (session : 12 heures, cf. src/lib/auth.ts et la route de connexion) ;
// aucune autre durée ni sous-traitant n'est inventé.
export default function ConfidentialitePage() {
  const clientNom = process.env.CLIENT_NOM ?? "[nom de l'association cliente à renseigner]";
  const contactDpo = process.env.CLIENT_CONTACT_RGPD ?? "[contact RGPD de l'association à renseigner]";

  // Hébergeur : mêmes variables d'environnement que la page de mentions
  // légales (HEBERGEUR_NOM / HEBERGEUR_ADRESSE) ; à défaut de coordonnées
  // renseignées, on ne cite aucun nom et on recourt à une formulation
  // générique exacte.
  const hebergeurNom = process.env.HEBERGEUR_NOM?.trim() ?? "";
  const hebergeurAdresse = process.env.HEBERGEUR_ADRESSE?.trim() ?? "";

  // Suivi d'expérience OpenReplay (complément T-048g) : la section n'est
  // affichée que si l'outil est provisionné — même condition de démarrage
  // que le tracker côté client (NEXT_PUBLIC_OPENREPLAY_PROJECT_KEY, lue à la
  // compilation). Sans projet OpenReplay, rien ne tourne : rien à déclarer.
  const suiviUxActif = Boolean(process.env.NEXT_PUBLIC_OPENREPLAY_PROJECT_KEY);

  return (
    <main className={styles.page}>
      <header className={styles.entete}>
        <p className={styles.surTitre}>Informations légales</p>
        <h1 className={styles.titre}>Politique de confidentialité</h1>
        <p className={styles.intro}>
          Ce site est publié par {clientNom}, responsable du traitement des
          données que vous nous transmettez (par exemple via un formulaire de
          contact, le cas échéant).
        </p>
      </header>

      <nav className={`${styles.toc} cut`} aria-label="Sommaire de la politique de confidentialité">
        <p className={styles.tocTitre}>Sommaire</p>
        <ul className={styles.tocListe}>
          <li><a className={styles.tocLien} href="#finalites">Finalités</a></li>
          <li><a className={styles.tocLien} href="#bases-legales">Bases légales du traitement</a></li>
          <li><a className={styles.tocLien} href="#destinataires">Destinataires des données</a></li>
          <li><a className={styles.tocLien} href="#transferts-hors-ue">Transferts hors de l&apos;Union européenne</a></li>
          <li><a className={styles.tocLien} href="#duree-conservation">Durée de conservation</a></li>
          <li><a className={styles.tocLien} href="#cookies">Cookies</a></li>
          <li><a className={styles.tocLien} href="#vos-droits">Vos droits</a></li>
          {suiviUxActif && (
            <li><a className={styles.tocLien} href="#suivi-experience">Suivi d&apos;expérience utilisateur</a></li>
          )}
        </ul>
      </nav>

      <div className={styles.sections}>
        <section className={`${styles.section} cut`} aria-labelledby="finalites">
          <h2 id="finalites" className={styles.sectionTitre}>Finalités</h2>
          <p>
            Les données collectées servent uniquement à répondre à vos demandes
            et, si vous y consentez explicitement, à vous informer de nos
            actualités par e-mail.
          </p>
        </section>

        <section className={`${styles.section} cut`} aria-labelledby="bases-legales">
          <h2 id="bases-legales" className={styles.sectionTitre}>Bases légales du traitement</h2>
          <p>Selon la finalité poursuivie, le traitement repose sur :</p>
          <ul>
            <li>
              la réponse à vos demandes et l&apos;exécution des commandes que
              vous passez (billets, souscriptions) : exécution de votre commande
              ou de mesures précontractuelles prises à votre demande ;
            </li>
            <li>
              l&apos;envoi de nos actualités par e-mail, si vous y consentez
              explicitement : votre consentement, que vous pouvez retirer à tout
              moment ;
            </li>
            <li>
              le suivi d&apos;expérience utilisateur (le cas échéant) : votre
              consentement explicite, recueilli avant tout démarrage ;
            </li>
            <li>
              la facturation et la tenue de la comptabilité : le respect de nos
              obligations légales ;
            </li>
            <li>
              la sécurité du site, la prévention des abus, la détection des
              erreurs et l&apos;exploitation du service (journalisation technique,
              supervision des erreurs) : notre intérêt légitime, proportionné et
              minimisé (données pseudonymisées, masquage applicatif des données
              personnelles dans les événements techniques).
            </li>
          </ul>
        </section>

        <section className={`${styles.section} cut`} aria-labelledby="destinataires">
          <h2 id="destinataires" className={styles.sectionTitre}>Destinataires des données</h2>
          <p>
            Vos données sont destinées à {clientNom} et, selon la configuration
            de ce site, aux prestataires techniques suivants, uniquement dans le
            cadre des finalités décrites ci-dessus :
          </p>
          <ul>
            <li>
              le prestataire technique d&apos;hébergement du site
              {hebergeurNom !== "" && (
                <>
                  {" "}
                  ({hebergeurNom}
                  {hebergeurAdresse !== "" ? `, ${hebergeurAdresse}` : ""})
                </>
              )}
              {" "}— hébergement et exploitation de l&apos;application ;
            </li>
            <li>
              le registre central de la plateforme MIDAS — vérification de licence
              (transmission bornée aux informations techniques nécessaires à cette
              vérification) et routage des demandes de support ;
            </li>
            <li>
              Brevo — envoi d&apos;e-mails transactionnels et, le cas échéant, de
              communications auxquelles vous avez consenti (si l&apos;envoi
              d&apos;e-mails est activé) ;
            </li>
            <li>
              Stripe — encaissement des paiements en ligne (si le paiement en
              ligne est activé) ;
            </li>
            <li>
              DeepL — traduction automatique des contenus de vitrine (texte
              transmis pour traduction, uniquement si la traduction est activée) ;
            </li>
            <li>
              OpenReplay (outil de mesure d&apos;audience / session replay,
              auto-hébergé) — mesure d&apos;expérience utilisateur, uniquement si
              activé et uniquement après votre consentement préalable explicite ;
            </li>
            <li>
              le service de notifications push du navigateur (protocole
              VAPID/Web Push) — envoi de notifications si vous y avez consenti ;
            </li>
            <li>
              GlitchTip / Sentry (compatible SDK Sentry, auto-hébergeable) —
              collecte des erreurs techniques et mesures de performance minimisées,
              pour la sécurité et l&apos;exploitation du service (intérêt légitime
              minimisé, scrubbing applicatif des données personnelles, pas de
              cookies ni d&apos;IP joints par défaut) ;
            </li>
            <li>
              le cas échéant, d&apos;autres services optionnels (signature
              électronique, messagerie WhatsApp), uniquement lorsqu&apos;ils sont
              activés et utilisés.
            </li>
          </ul>
        </section>

        <section className={`${styles.section} cut`} aria-labelledby="transferts-hors-ue">
          <h2 id="transferts-hors-ue" className={styles.sectionTitre}>Transferts hors de l&apos;Union européenne</h2>
          <p>
            Selon les sous-traitants listés ci-dessus et leur configuration, des
            données peuvent être traitées hors de l&apos;Union européenne. Le cas
            échéant, ces transferts sont encadrés par des garanties appropriées
            (clauses contractuelles types / accord de traitement des données) à
            solliciter auprès du responsable de traitement.
          </p>
        </section>

        <section className={`${styles.section} cut`} aria-labelledby="duree-conservation">
          <h2 id="duree-conservation" className={styles.sectionTitre}>Durée de conservation</h2>
          <p>
            Les données sont conservées pour la durée nécessaire à ces finalités,
            puis supprimées ou anonymisées, sauf obligation légale contraire.
          </p>
          <ul>
            <li>
              cookie et session de connexion : 12 heures (voir « Cookies »
              ci-dessous) ;
            </li>
            <li>
              données transmises via un formulaire de contact : conservées le
              temps nécessaire pour répondre à votre demande, puis supprimées ou
              anonymisées ;
            </li>
            <li>
              inscriptions à la newsletter et historique de vos consentements :
              conservés le temps de votre inscription, puis supprimés ou
              anonymisés après retrait de votre consentement ;
            </li>
            <li>
              pièces de facturation : conservées le temps prévu par les
              obligations comptables et fiscales applicables ;
            </li>
            <li>
              journal des erreurs techniques (erreurs applicatives) : conservé 90
              jours par défaut, puis purgé automatiquement ;
            </li>
            <li>
              journal d&apos;audit de traçabilité (actions métier) : conservation
              liée aux obligations légales/comptables et à la sécurité ; aucune
              purge automatique par défaut (durée à statuer par le responsable de
              traitement) ;
            </li>
            <li>
              traces techniques de webhooks de paiement (identifiant d&apos;événement,
              charge utile) : conservées pour l&apos;idempotence puis purgées
              automatiquement après la durée de rétention configurée (180 jours
              par défaut) ;
            </li>
            <li>
              demandes d&apos;amélioration / retours utilisateurs : conservées le
              temps du traitement du retour (pas de purge automatique par défaut) ;
            </li>
            <li>
              indicateurs d&apos;usage agrégés affichés dans le pilotage (activation,
              temps de mise en valeur, adoption par module, activité sur 7 et 30
              jours) : finalité de pilotage qualité interne, données agrégées sans
              identifiant personnel exposé, base de l&apos;intérêt légitime
              minimisé, aucune nouvelle collecte de donnée personnelle ;
            </li>
            <li>
              séances de suivi d&apos;expérience (le cas échéant) : conservées
              jusqu&apos;au retrait de votre accord ; leur suppression peut être
              demandée à {contactDpo}.
            </li>
          </ul>
        </section>

        <section className={`${styles.section} cut`} aria-labelledby="cookies">
          <h2 id="cookies" className={styles.sectionTitre}>Cookies</h2>
          <p>
            Ce site utilise un cookie strictement nécessaire à votre session de
            connexion, nommé « session ». Il est signé par le serveur
            (empreinte HMAC), accessible uniquement à ce dernier (HttpOnly) et
            transmis en HTTPS en production ; il expire automatiquement après 12
            heures. Il sert uniquement à maintenir votre authentification et
            n&apos;est pas utilisé à des fins de mesure d&apos;audience ni de
            publicité.
          </p>
        </section>

        <section className={`${styles.section} cut`} aria-labelledby="vos-droits">
          <h2 id="vos-droits" className={styles.sectionTitre}>Vos droits</h2>
          <p>
            Vous disposez d&apos;un droit d&apos;accès, de rectification,
            d&apos;effacement et de portabilité de vos données, ainsi que du
            droit de retirer votre consentement à tout moment. Pour exercer ces
            droits, contactez {contactDpo} ou utilisez le canal de support (SAV)
            disponible dans l&apos;application. Vous disposez aussi du droit
            d&apos;introduire une réclamation auprès de la CNIL (www.cnil.fr).
          </p>
        </section>

        {suiviUxActif && (
          <section className={`${styles.section} cut`} aria-labelledby="suivi-experience">
            <h2 id="suivi-experience" className={styles.sectionTitre}>Suivi d&apos;expérience utilisateur</h2>
            <p>
              Avec votre accord explicite, ce site enregistre des séances
              d&apos;utilisation (replays) à l&apos;aide d&apos;un outil de
              mesure auto-hébergé, OpenReplay, afin de détecter les
              difficultés d&apos;usage. Rien ne démarre sans votre accord, et
              vous pouvez le retirer à tout moment, sans impact sur les
              fonctionnalités.
            </p>
            <p>
              Ce suivi dure jusqu&apos;au retrait de votre accord : au-delà,
              plus aucune nouvelle séance n&apos;est enregistrée.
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
          </section>
        )}
      </div>

      <footer className={styles.pied}>
        <div className={styles.piedMeta}>
          <BadgeMidasErp />
          <PiedPageLegal />
        </div>
        <div className={styles.piedLiens}>
          <Link className={styles.piedLien} href="/mentions-legales">Mentions légales</Link>
        </div>
      </footer>
    </main>
  );
}
