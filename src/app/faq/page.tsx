import Link from "next/link";

export const metadata = {
  title: "Questions fréquentes — MIDAS ERP",
  description:
    "Réponses aux questions courantes sur MIDAS ERP : tarifs, paliers, modules, vitrine publique et utilisation au quotidien.",
};

type Question = {
  id: string;
  question: string;
  reponse: React.ReactNode;
};

type Categorie = {
  id: string;
  titre: string;
  questions: Question[];
};

const CATEGORIES: Categorie[] = [
  {
    id: "decouvrir",
    titre: "Découvrir MIDAS ERP",
    questions: [
      {
        id: "quest-ce-que",
        question: "Qu'est-ce que MIDAS ERP ?",
        reponse: (
          <>
            <p>
              MIDAS ERP est une plateforme de gestion pensée pour les
              associations, les PME et les tiers-lieux du spectacle vivant et
              de l'événementiel. Elle regroupe en un seul endroit la gestion
              des événements, des lieux, des artistes, des contacts, des
              billets, des paiements, du budget, des adhérents et bien
              d'autres modules, avec une interface accessible sans
              installation.
            </p>
          </>
        ),
      },
      {
        id: "a-qui",
        question: "À qui s'adresse MIDAS ERP ?",
        reponse: (
          <p>
            À toute structure qui organise des événements et doit suivre ses
            artistes, ses contacts, ses finances et ses adhésions :
            associations, PME et tiers-lieux. La tarification distingue les
            associations des PME, pour tenir compte de réalités économiques
            différentes.
          </p>
        ),
      },
      {
        id: "modules",
        question: "Que puis-je gérer avec MIDAS ERP ?",
        reponse: (
          <>
            <p>Les modules couvrent notamment :</p>
            <ul>
              <li>Événements, lieux et artistes</li>
              <li>Contacts et consentements (démarchage par e-mail)</li>
              <li>Billets, paiements et mouvements financiers</li>
              <li>Échéances, financements et budget</li>
              <li>Adhérents et cotisations</li>
              <li>Matériel et échanges</li>
              <li>Questionnaires (éditeur de formulaires et statistiques)</li>
              <li>
                Vitrine publique (actualités, événements à venir, informations
                pratiques)
              </li>
            </ul>
          </>
        ),
      },
      {
        id: "isolation",
        question:
          "Mes données sont-elles séparées de celles des autres associations ?",
        reponse: (
          <p>
            Oui. Chaque client dispose de son propre conteneur applicatif et
            de sa propre base de données, même au palier gratuit. Rien n'est
            partagé entre clients au niveau des données : l'isolation vient
            de l'infrastructure, pas d'un simple filtre dans l'application.
          </p>
        ),
      },
      {
        id: "essai",
        question: "Puis-je essayer MIDAS ERP avant de m'engager ?",
        reponse: (
          <p>
            Oui, le palier Découverte est gratuit et donne accès à
            l'ensemble des modules de gestion, avec quelques limites sur la
            vitrine publique et l'envoi d'e-mails. Il permet de prendre en
            main l'outil avant de choisir un palier payant si vos besoins
            grandissent.
          </p>
        ),
      },
    ],
  },
  {
    id: "tarifs",
    titre: "Tarifs et paliers",
    questions: [
      {
        id: "grille",
        question: "Quels sont les paliers disponibles et leurs tarifs ?",
        reponse: (
          <>
            <p>Quatre paliers, avec un tarif mensuel ou annuel au choix :</p>
            <ul>
              <li>
                <strong>Découverte</strong> : gratuit.
              </li>
              <li>
                <strong>Essentiel</strong> : 29 € par mois (association) ou
                49 € par mois (PME), soit 290 € ou 490 € par an en
                facturation annuelle.
              </li>
              <li>
                <strong>Pro</strong> : 39 € par mois (association) ou 65 €
                par mois (PME), soit 390 € ou 650 € par an en facturation
                annuelle.
              </li>
              <li>
                <strong>Custom</strong> : sur devis, selon vos besoins
                spécifiques.
              </li>
            </ul>
          </>
        ),
      },
      {
        id: "association-pme",
        question:
          "Pourquoi deux tarifs différents selon que je suis une association ou une PME ?",
        reponse: (
          <p>
            La tarification association s'applique en dessous d'environ
            81 000 € de recettes annuelles. Au delà, la tarification PME
            s'applique, pour refléter une capacité financière différente.
          </p>
        ),
      },
      {
        id: "mensuel-annuel",
        question:
          "Quelle est la différence entre facturation mensuelle et annuelle ?",
        reponse: (
          <p>
            La facturation annuelle revient moins cher : elle correspond à
            environ dix mois facturés sur douze, par rapport au même tarif
            payé chaque mois.
          </p>
        ),
      },
      {
        id: "essentiel-pro",
        question: "Quelle est la différence entre Essentiel et Pro ?",
        reponse: (
          <p>
            Les deux paliers donnent accès à l'ensemble des modules de
            gestion. Le palier Essentiel inclut un envoi d'e-mails limité
            (compte mutualisé) et affiche le bandeau "Fait avec MIDAS ERP"
            sur votre vitrine publique. Le palier Pro offre un volume d'envoi
            d'e-mails plus important sur un compte dédié et permet de
            masquer ce bandeau.
          </p>
        ),
      },
      {
        id: "custom",
        question: "Comment fonctionne le palier Custom ?",
        reponse: (
          <p>
            Le palier Custom est construit sur devis, pour les besoins qui
            dépassent les paliers standards (volumes importants, intégration
            particulière). Contactez votre interlocuteur MIDAS ERP pour en
            discuter.
          </p>
        ),
      },
      {
        id: "changer-palier",
        question: "Puis-je changer de palier en cours de route ?",
        reponse: (
          <p>
            Oui. Rapprochez-vous de votre interlocuteur MIDAS ERP pour faire
            évoluer votre palier ou votre cycle de facturation.
          </p>
        ),
      },
    ],
  },
  {
    id: "vitrine",
    titre: "Vitrine publique et visibilité en ligne",
    questions: [
      {
        id: "vitrine-quoi",
        question: "Qu'est-ce que la vitrine publique de mon association ?",
        reponse: (
          <p>
            C'est un espace visible sans connexion, accessible aux visiteurs
            extérieurs, où vous publiez de courtes annonces (titre, date,
            texte, photos). Elle est incluse dans tous les paliers, y compris
            Découverte.
          </p>
        ),
      },
      {
        id: "portfolio",
        question: "Qu'est-ce que le portfolio vitrine ?",
        reponse: (
          <p>
            C'est une option payante (10 € par mois) qui complète la vitrine
            de base : une page de présentation (adresse, contact, horaires)
            et une page listant automatiquement vos prochains événements
            publics, générée depuis votre module Événements.
          </p>
        ),
      },
      {
        id: "widget",
        question: "Puis-je intégrer mes événements sur mon propre site ?",
        reponse: (
          <p>
            Oui, un encadré intégrable (widget) affiche vos prochaines dates
            et vos dernières actualités. Il se colle en quelques lignes sur
            votre site existant, le code à copier est fourni directement
            dans l'application.
          </p>
        ),
      },
      {
        id: "langues",
        question: "Ma vitrine peut elle s'afficher en plusieurs langues ?",
        reponse: (
          <p>
            Oui, la vitrine publique peut être traduite automatiquement dans
            les langues que vous choisissez. La traduction est recalculée
            chaque nuit, un sélecteur de langue apparaît sur les pages
            publiques concernées.
          </p>
        ),
      },
      {
        id: "badge",
        question: "Le bandeau « Fait avec MIDAS ERP » est il obligatoire ?",
        reponse: (
          <p>
            Il s'affiche par défaut en pied de vitrine. Les paliers Pro et
            Custom peuvent le masquer ; il reste toujours affiché au palier
            Découverte et au palier Essentiel.
          </p>
        ),
      },
    ],
  },
  {
    id: "quotidien",
    titre: "Utilisation au quotidien",
    questions: [
      {
        id: "roles",
        question: "Quels rôles existent dans l'application ?",
        reponse: (
          <>
            <p>
              Un administrateur gère l'ensemble des modules et des comptes.
              Un gestionnaire a accès à la gestion courante. Un compte MC a
              un accès plus restreint. Un compte artiste consulte uniquement
              ses propres dates et ses propres paiements. Un compte pilotage
              consulte uniquement les statistiques de questionnaires.
            </p>
          </>
        ),
      },
      {
        id: "ajouter-utilisateur",
        question: "Comment ajouter un nouvel utilisateur ?",
        reponse: (
          <p>
            Un administrateur crée le compte depuis la page « Utilisateurs »,
            en choisissant son rôle. L'application n'a volontairement aucune
            inscription publique.
          </p>
        ),
      },
      {
        id: "mot-de-passe-oublie",
        question: "J'ai oublié mon mot de passe, que faire ?",
        reponse: (
          <p>
            Demandez à un administrateur de votre association de
            réinitialiser votre mot de passe depuis la page
            « Utilisateurs ».
          </p>
        ),
      },
      {
        id: "questionnaire",
        question: "Comment créer un questionnaire pour mon événement ?",
        reponse: (
          <p>
            Depuis la page « Questionnaires », créez un questionnaire à
            partir d'un modèle (satisfaction après événement, inscription)
            ou entièrement sur mesure, puis publiez le et choisissez s'il est
            accessible sans connexion.
          </p>
        ),
      },
      {
        id: "publier-annonce",
        question: "Comment publier une annonce sur ma vitrine ?",
        reponse: (
          <p>
            Depuis la page « Pages publiques » (administrateur ou
            gestionnaire), créez une annonce avec un titre, une date
            facultative, un texte et des photos, puis publiez la.
          </p>
        ),
      },
    ],
  },
  {
    id: "securite",
    titre: "Sécurité et données",
    questions: [
      {
        id: "isolation-2",
        question:
          "Les autres clients de MIDAS ERP peuvent-ils voir mes données ?",
        reponse: (
          <p>
            Non. Chaque client a son propre conteneur et sa propre base de
            données, sans serveur mutualisé entre clients au niveau des
            données.
          </p>
        ),
      },
      {
        id: "migration",
        question:
          "J'utilise déjà un tableur ou un autre outil, puis-je reprendre mes données existantes ?",
        reponse: (
          <p>
            Contactez votre interlocuteur MIDAS ERP : la reprise de données
            existantes s'étudie au cas par cas, selon le format de votre
            fichier d'origine.
          </p>
        ),
      },
      {
        id: "consentement",
        question:
          "MIDAS ERP m'aide t il à respecter les règles sur le démarchage par e-mail ?",
        reponse: (
          <p>
            Oui. Un contact importé ou créé sans preuve d'accord explicite
            n'est jamais inclus dans un envoi de prospection ; seul un accord
            explicite et non retiré permet l'envoi.
          </p>
        ),
      },
    ],
  },
  {
    id: "assistance",
    titre: "Assistance",
    questions: [
      {
        id: "contact-support",
        question: "Comment contacter le support ?",
        reponse: (
          <p>
            Si vous êtes déjà client, rapprochez-vous de votre interlocuteur
            MIDAS ERP ou de l'administrateur de votre espace. Si vous
            envisagez de souscrire, contactez l'éditeur par le canal qui vous
            a amené jusqu'ici.
          </p>
        ),
      },
    ],
  },
];

export default function FaqPage() {
  return (
    <main className="faq">
      <h1>Questions fréquentes</h1>
      <p className="faq__intro">
        Vous vous demandez ce que MIDAS ERP peut faire pour votre association
        ou vous utilisez déjà l'application au quotidien : voici les
        réponses aux questions les plus courantes, classées par thème.
      </p>

      <nav className="faq__sommaire" aria-label="Sommaire des catégories">
        <ul>
          {CATEGORIES.map((categorie) => (
            <li key={categorie.id}>
              <Link href={`#${categorie.id}`}>{categorie.titre}</Link>
            </li>
          ))}
        </ul>
      </nav>

      {CATEGORIES.map((categorie) => (
        <section
          key={categorie.id}
          id={categorie.id}
          className="faq__categorie"
        >
          <h2>{categorie.titre}</h2>
          {categorie.questions.map((item) => (
            <details key={item.id} className="faq__question">
              <summary>{item.question}</summary>
              {item.reponse}
            </details>
          ))}
        </section>
      ))}

      <p>
        <Link href="/">Retour à l'accueil</Link>
      </p>
    </main>
  );
}
