// Journal éditorial des nouveautés affichées aux utilisateurs via le
// widget discret "Nouveautés" (barre de navigation). Mis à jour par
// l'éditeur à chaque version livrée. Distinct du suivi technique des
// déploiements (table "versions" du registre central, schema.ts) : ce
// fichier-ci est le contenu présenté dans l'application, versionné avec
// le code plutôt qu'appelé depuis le registre central, pour continuer à
// fonctionner même quand le registre est injoignable (même tolérance que
// D13).
export type EntreeNouveaute = {
  version: string;
  date: string;
  titre: string;
  description: string;
};

// Le plus récent en premier.
export const NOUVEAUTES: EntreeNouveaute[] = [
  {
    version: "2.45",
    date: "2026-12-27",
    titre: "Export complet de vos données",
    description:
      "Exportez l'intégralité de vos données et pièces justificatives en une archive téléchargeable, depuis Paramètres > Export global.",
  },
  {
    version: "2.45",
    date: "2026-12-27",
    titre: "API publique versionnée",
    description:
      "L'API publique par clé est désormais accessible sous /api/public/v1, avec l'ancien chemin conservé en alias.",
  },
  {
    version: "2.44",
    date: "2026-12-24",
    titre: "API publique par clé",
    description:
      "Connectez un outil tiers à MIDAS via une clé API dédiée (Paramètres > API publique).",
  },
];

export function derniereVersion(): string {
  return NOUVEAUTES[0]?.version ?? "0.0";
}
