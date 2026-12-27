// Palette issue du skill dataviz (references/palette.md), instance de
// référence déjà validée (contraste, daltonisme) sur fond blanc : on ne
// réordonne ni ne recolore rien ici, on reprend les valeurs telles quelles.
const COULEURS_CATEGORIELLES = [
  "#257de0", // 1 bleu
  "#f47230", // 2 orange
  "#00b894", // 3 aqua
  "#f2a600", // 4 jaune
  "#ee7fac", // 5 magenta
  "#008a17", // 6 vert
  "#6a4ce2", // 7 violet
  "#ec4647", // 8 rouge
];
const COULEUR_DIVERGENTE_POSITIF = "#257de0"; // bleu
const COULEUR_DIVERGENTE_NEGATIF = "#ec4647"; // rouge
const COULEUR_AXE = "#c2c2c2";
const COULEUR_TEXTE_SECONDAIRE = "#666666";
const COULEUR_TEXTE = "#191919";

// Répartition des événements par statut : magnitude par catégorie, une
// couleur catégorielle par statut (ordre fixe de la palette), étiquettes
// directes (peu de statuts en pratique), pli des statuts au-delà de 8 dans
// "Autres" (règle du skill : jamais de 9e teinte générée).
export function RepartitionStatutsGraphique({
  repartition,
}: {
  repartition: Record<string, number>;
}) {
  const entrees = Object.entries(repartition).sort((a, b) => b[1] - a[1]);
  const principales = entrees.slice(0, 8);
  const autresTotal = entrees.slice(8).reduce((acc, [, total]) => acc + total, 0);
  const barres = autresTotal > 0 ? [...principales, ["Autres", autresTotal] as const] : principales;

  if (barres.length === 0) return null;

  const maxValeur = Math.max(...barres.map(([, total]) => total));
  const largeur = 480;
  const hauteurBarre = 28;
  const espaceBarre = 12;
  const hauteur = barres.length * (hauteurBarre + espaceBarre);
  const largeurEtiquette = 130;
  const largeurZoneBarres = largeur - largeurEtiquette - 50;

  return (
    <svg
      role="img"
      aria-label="Répartition des événements par statut"
      viewBox={`0 0 ${largeur} ${hauteur}`}
      width="100%"
      height={hauteur}
      style={{ maxWidth: largeur }}
    >
      {barres.map(([statut, total], index) => {
        const y = index * (hauteurBarre + espaceBarre);
        const largeurBarre = maxValeur > 0 ? (total / maxValeur) * largeurZoneBarres : 0;
        const couleur = COULEURS_CATEGORIELLES[index % COULEURS_CATEGORIELLES.length];
        return (
          <g key={statut}>
            <title>{`${statut} : ${total}`}</title>
            <text
              x={largeurEtiquette - 8}
              y={y + hauteurBarre / 2}
              textAnchor="end"
              dominantBaseline="middle"
              fontSize="13"
              fill={COULEUR_TEXTE}
            >
              {statut}
            </text>
            <rect
              x={largeurEtiquette}
              y={y}
              width={Math.max(largeurBarre, 2)}
              height={hauteurBarre}
              rx={4}
              fill={couleur}
            />
            <text
              x={largeurEtiquette + largeurBarre + 8}
              y={y + hauteurBarre / 2}
              dominantBaseline="middle"
              fontSize="13"
              fill={COULEUR_TEXTE_SECONDAIRE}
            >
              {total}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

// Résultat net mensuel de trésorerie (recettes - dépenses) : donnée de
// polarité, encodage divergent bleu/rouge avec ligne zéro neutre, barres
// ancrées à la ligne de base, étiquettes directes (6 points seulement).
export function TresorerieTendanceGraphique({
  points,
}: {
  points: { libelle: string; montant: number }[];
}) {
  if (points.length === 0) return null;

  const largeur = 480;
  const hauteur = 200;
  const margeBas = 40;
  const margeHaut = 24;
  const zoneHauteur = hauteur - margeBas - margeHaut;
  const maxAbs = Math.max(1, ...points.map((p) => Math.abs(p.montant)));
  const ligneZero = margeHaut + zoneHauteur / 2;
  const echelle = zoneHauteur / 2 / maxAbs;
  const largeurColonne = largeur / points.length;
  const largeurBarre = Math.min(40, largeurColonne * 0.5);

  return (
    <svg
      role="img"
      aria-label="Résultat net mensuel de trésorerie, six derniers mois"
      viewBox={`0 0 ${largeur} ${hauteur}`}
      width="100%"
      height={hauteur}
      style={{ maxWidth: largeur }}
    >
      <line
        x1={0}
        y1={ligneZero}
        x2={largeur}
        y2={ligneZero}
        stroke={COULEUR_AXE}
      />
      {points.map((point, index) => {
        const centreX = largeurColonne * index + largeurColonne / 2;
        const hauteurBarre = Math.abs(point.montant) * echelle;
        const positif = point.montant >= 0;
        const y = positif ? ligneZero - hauteurBarre : ligneZero;
        return (
          <g key={point.libelle}>
            <title>{`${point.libelle} : ${Math.round(point.montant).toLocaleString("fr-FR")} €`}</title>
            <rect
              x={centreX - largeurBarre / 2}
              y={y}
              width={largeurBarre}
              height={Math.max(hauteurBarre, 1)}
              rx={3}
              fill={positif ? COULEUR_DIVERGENTE_POSITIF : COULEUR_DIVERGENTE_NEGATIF}
            />
            <text
              x={centreX}
              y={positif ? y - 6 : y + hauteurBarre + 14}
              textAnchor="middle"
              fontSize="11"
              fill={COULEUR_TEXTE_SECONDAIRE}
            >
              {Math.round(point.montant).toLocaleString("fr-FR")} €
            </text>
            <text
              x={centreX}
              y={hauteur - 4}
              textAnchor="middle"
              fontSize="11"
              fill={COULEUR_TEXTE_SECONDAIRE}
            >
              {point.libelle}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
