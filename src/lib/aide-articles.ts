// Contenu du centre d'aide (/aide), en Markdown (voir
// src/lib/markdown-aide.ts pour le rendu). Structuré par profil
// d'organisation : "commun" (tous profils), "auto_entrepreneur",
// "association", "pme". Ce profil est indépendant de celui en cours de
// conception sur le fil "Gérer les profils d'organisation" (profil métier
// stocké en base, vocabulaire/TVA) : ici il ne sert qu'à filtrer la
// documentation. Quand ce profil métier sera disponible, la page /aide
// pourra l'utiliser pour présélectionner l'onglet au lieu de "commun".
export type ProfilAide = "commun" | "auto_entrepreneur" | "association" | "pme";

export const LIBELLES_PROFIL: Record<ProfilAide, string> = {
  commun: "Tous profils",
  auto_entrepreneur: "Auto-entrepreneur",
  association: "Association",
  pme: "PME",
};

export type ArticleAide = {
  slug: string;
  profil: ProfilAide;
  titre: string;
  contenu: string;
};

export const ARTICLES_AIDE: ArticleAide[] = [
  {
    slug: "bienvenue",
    profil: "commun",
    titre: "Bien démarrer avec MIDAS ERP",
    contenu: `# Bien démarrer avec MIDAS ERP

MIDAS ERP s'adapte à votre type de structure. Choisissez votre profil
ci-dessus (Auto-entrepreneur, Association ou PME) pour n'afficher que les
articles qui vous concernent, en plus des articles communs à tous.

## Les grandes familles de fonctions

- Événements, lieux et artistes : la programmation.
- Billetterie et paiements : la vente et l'encaissement.
- Contacts, adhérents et cotisations : votre base de relations.
- Documents : vos pièces justificatives, stockées de façon sécurisée.

Besoin d'aide sur un point précis ? Utilisez la recherche en haut de cette
page, ou la recherche globale \`Ctrl/Cmd + K\` de l'application une fois
disponible dans votre version.`,
  },
  {
    slug: "plans-et-quotas",
    profil: "commun",
    titre: "Comprendre votre offre et ses limites",
    contenu: `# Comprendre votre offre et ses limites

Chaque offre (palier) inclut un nombre d'adhérents, d'utilisateurs et, selon
votre profil, de factures mensuelles. Ces limites protègent la performance
de la plateforme pour tous les clients.

## Que se passe-t-il au plafond ?

Quand une limite est atteinte, l'action concernée (par exemple créer un
nouvel adhérent) est refusée et une fenêtre vous propose de passer à
l'offre supérieure. Le reste de l'application continue de fonctionner
normalement : rien n'est bloqué ailleurs.

## Passer à l'offre supérieure

Contactez l'éditeur depuis la fenêtre de mise à niveau, ou consultez les
[mentions légales](/mentions-legales) pour ses coordonnées.`,
  },
  {
    slug: "urssaf-et-livre-des-recettes",
    profil: "auto_entrepreneur",
    titre: "Livre des recettes et cotisations URSSAF",
    contenu: `# Livre des recettes et cotisations URSSAF

En tant qu'auto-entrepreneur, MIDAS ERP tient automatiquement votre livre
des recettes chronologique à partir de vos paiements enregistrés.

## Ce que fait l'application

- Chaque paiement encaissé est daté et horodaté, dans l'ordre chronologique.
- Un export du livre des recettes est disponible depuis l'écran Paiements.
- Le calcul des cotisations URSSAF se base sur les mêmes montants.

## Ce qui reste de votre responsabilité

La déclaration et le paiement effectif de vos cotisations auprès de
l'URSSAF restent à votre charge : MIDAS ERP produit les chiffres, pas la
télédéclaration elle-même.`,
  },
  {
    slug: "plafond-micro-entreprise",
    profil: "auto_entrepreneur",
    titre: "Suivre le plafond de chiffre d'affaires",
    contenu: `# Suivre le plafond de chiffre d'affaires

Le statut de micro-entreprise impose un plafond annuel de chiffre
d'affaires. MIDAS ERP affiche votre cumul de l'année en cours sur votre
tableau de bord.

## Mention légale TVA

Tant que vous restez sous le seuil de franchise en base de TVA, vos
factures portent automatiquement la mention légale *"TVA non applicable,
art. 293 B du CGI"*.`,
  },
  {
    slug: "adhesions-et-recus-fiscaux",
    profil: "association",
    titre: "Adhésions annuelles et reçus fiscaux (Cerfa)",
    contenu: `# Adhésions annuelles et reçus fiscaux (Cerfa)

Chaque adhérent est lié à un contact et à une date d'adhésion. Les
cotisations réglées génèrent un reçu fiscal numéroté (formulaire Cerfa),
à condition que votre association soit habilitée à en délivrer.

## Étapes

1. Créez l'adhérent depuis l'écran Adhérents.
2. Enregistrez sa cotisation de l'année.
3. Générez le reçu fiscal depuis la fiche de la cotisation.`,
  },
  {
    slug: "subventions-et-budget",
    profil: "association",
    titre: "Suivi budgétaire par subvention",
    contenu: `# Suivi budgétaire par subvention

L'écran Budget vous permet de suivre vos dépenses et recettes par exercice.
Associez chaque ligne budgétaire à un financement (subvention, mécénat) pour
suivre son taux de consommation.`,
  },
  {
    slug: "fec-et-facturx",
    profil: "pme",
    titre: "Export FEC et facturation électronique (Factur-X)",
    contenu: `# Export FEC et facturation électronique (Factur-X)

En tant que PME, vous pouvez exporter le Fichier des Écritures Comptables
(FEC) depuis l'écran dédié, au format attendu par l'administration fiscale
en cas de contrôle.

## Factur-X

Les factures émises peuvent inclure un fichier Factur-X (PDF + XML
embarqué), lisible à la fois par un humain et par le logiciel comptable de
votre client ou de votre expert-comptable.`,
  },
  {
    slug: "multi-utilisateurs-et-roles",
    profil: "pme",
    titre: "Comptes utilisateurs et rôles",
    contenu: `# Comptes utilisateurs et rôles

Chaque collaborateur dispose de son propre compte, avec un rôle qui
détermine ce qu'il peut voir et modifier. Le nombre de comptes utilisateurs
inclus dépend de votre offre : au-delà, une fenêtre de mise à niveau non
bloquante s'affiche lors de la création d'un nouveau compte.`,
  },
];

export function articlesParProfil(profil: ProfilAide): ArticleAide[] {
  return ARTICLES_AIDE.filter((article) => article.profil === profil);
}

export function obtenirArticleAide(slug: string): ArticleAide | undefined {
  return ARTICLES_AIDE.find((article) => article.slug === slug);
}

// Recherche simple, prête à être branchée sur la recherche globale
// Ctrl/Cmd+K (cmdk, PR #30, pas encore fusionnée) : importer
// ARTICLES_AIDE ou rechercherArticlesAide depuis ce module pour y ajouter
// les articles d'aide comme résultats, au même titre que les écrans et
// actions déjà indexés.
export function rechercherArticlesAide(requete: string): ArticleAide[] {
  const q = requete.trim().toLowerCase();
  if (!q) return ARTICLES_AIDE;
  return ARTICLES_AIDE.filter(
    (article) =>
      article.titre.toLowerCase().includes(q) || article.contenu.toLowerCase().includes(q),
  );
}
