/**
 * Générateur d'affiche typographique — SVG pur (titre, date, lieu, couleur accent)
 * Helper PUR — aucune I/O, aucune dépendance externe
 */

export type AfficheTypoParams = {
  titre: string;
  sousTitre?: string;
  dateDebut: string;        // AAAA-MM-JJ
  dateFin?: string;         // AAAA-MM-JJ (si différent)
  heureDebut?: string;      // HH:MM
  lieu: string;
  adresse?: string;
  couleurAccent: string;    // #RRGGBB ou nom CSS
  couleurFond?: string;     // défaut #ffffff
  couleurTexte?: string;    // défaut #1a1a1a
  logoBase64?: string;      // optionnel, data URI PNG/SVG
  largeur?: number;         // défaut 800
  hauteur?: number;         // défaut 1131 (ratio A4 portrait ~1:1.414)
};

const DEFAUT_LARGEUR = 800;
const DEFAUT_HAUTEUR = 1131;
const DEFAUT_COULEUR_FOND = '#ffffff';
const DEFAUT_COULEUR_TEXTE = '#1a1a1a';
const MARGE = 60;
const ESPACEMENT = 24;

/**
 * Échappe une chaîne pour inclusion dans XML/SVG
 */
function echapperXML(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Formate une date AAAA-MM-JJ en "JJ mois AAAA" (FR)
 */
export function formaterDateFR(dateISO: string): string {
  const d = new Date(dateISO + 'T00:00:00');
  if (isNaN(d.getTime())) return dateISO;
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
}

/**
 * Génère le SVG de l'affiche
 */
export function genererAfficheTypographique(params: AfficheTypoParams): string {
  const {
    titre,
    sousTitre,
    dateDebut,
    dateFin,
    heureDebut,
    lieu,
    adresse,
    couleurAccent,
    couleurFond = DEFAUT_COULEUR_FOND,
    couleurTexte = DEFAUT_COULEUR_TEXTE,
    logoBase64,
    largeur = DEFAUT_LARGEUR,
    hauteur = DEFAUT_HAUTEUR,
  } = params;

  const titreEch = echapperXML(titre);
  const sousTitreEch = sousTitre ? echapperXML(sousTitre) : '';
  const lieuEch = echapperXML(lieu);
  const adresseEch = adresse ? echapperXML(adresse) : '';
  const dateDebutFR = formaterDateFR(dateDebut);
  const dateFinFR = dateFin ? formaterDateFR(dateFin) : '';
  const memeJour = dateFin && dateFin === dateDebut;

  let y = MARGE + 80; // position de départ après logo/titre

  const parties: string[] = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${largeur}" height="${hauteur}" viewBox="0 0 ${largeur} ${hauteur}">`,
    `  <rect width="${largeur}" height="${hauteur}" fill="${couleurFond}"/>`,
  ];

  // Bandeau accent en haut
  parties.push(`  <rect width="${largeur}" height="8" fill="${couleurAccent}"/>`);

  // Logo optionnel
  if (logoBase64) {
    const logoSize = 100;
    parties.push(`  <image x="${MARGE}" y="${MARGE}" width="${logoSize}" height="${logoSize}" href="${logoBase64}"/>`);
    y = MARGE + logoSize + ESPACEMENT;
  }

  // Titre principal
  const titreSize = Math.min(56, Math.max(32, Math.floor(largeur / (titre.length * 0.15))));
  parties.push(
    `  <text x="${largeur / 2}" y="${y}" ` +
    `font-family="system-ui, -apple-system, sans-serif" ` +
    `font-size="${titreSize}" font-weight="700" fill="${couleurTexte}" ` +
    `text-anchor="middle" dominant-baseline="hanging">` +
    `${titreEch}</text>`
  );
  y += titreSize + ESPACEMENT * 1.5;

  // Sous-titre
  if (sousTitreEch) {
    const stSize = Math.floor(titreSize * 0.55);
    parties.push(
      `  <text x="${largeur / 2}" y="${y}" ` +
      `font-family="system-ui, -apple-system, sans-serif" ` +
      `font-size="${stSize}" font-weight="400" fill="${couleurTexte}" opacity="0.7" ` +
      `text-anchor="middle" dominant-baseline="hanging">` +
      `${sousTitreEch}</text>`
    );
    y += stSize + ESPACEMENT * 2;
  }

  // Ligne de séparation accent
  const sepLargeur = Math.min(200, largeur * 0.3);
  parties.push(
    `  <line x1="${(largeur - sepLargeur) / 2}" y1="${y}" ` +
    `x2="${(largeur + sepLargeur) / 2}" y2="${y}" ` +
    `stroke="${couleurAccent}" stroke-width="3" stroke-linecap="round"/>`
  );
  y += ESPACEMENT * 2;

  // Date(s)
  let dateTexte = dateDebutFR;
  if (dateFinFR && !memeJour) dateTexte += ` — ${dateFinFR}`;
  if (heureDebut) dateTexte += ` • ${heureDebut}`;

  const dateSize = Math.floor(titreSize * 0.45);
  parties.push(
    `  <text x="${largeur / 2}" y="${y}" ` +
    `font-family="system-ui, -apple-system, sans-serif" ` +
    `font-size="${dateSize}" font-weight="500" fill="${couleurAccent}" ` +
    `text-anchor="middle" dominant-baseline="hanging">` +
    `${echapperXML(dateTexte)}</text>`
  );
  y += dateSize + ESPACEMENT * 1.5;

  // Lieu
  const lieuSize = Math.floor(titreSize * 0.4);
  parties.push(
    `  <text x="${largeur / 2}" y="${y}" ` +
    `font-family="system-ui, -apple-system, sans-serif" ` +
    `font-size="${lieuSize}" font-weight="600" fill="${couleurTexte}" ` +
    `text-anchor="middle" dominant-baseline="hanging">` +
    `${lieuEch}</text>`
  );
  y += lieuSize + ESPACEMENT * 0.5;

  // Adresse
  if (adresseEch) {
    const adrSize = Math.floor(lieuSize * 0.85);
    parties.push(
      `  <text x="${largeur / 2}" y="${y}" ` +
      `font-family="system-ui, -apple-system, sans-serif" ` +
      `font-size="${adrSize}" font-weight="400" fill="${couleurTexte}" opacity="0.6" ` +
      `text-anchor="middle" dominant-baseline="hanging">` +
      `${adresseEch}</text>`
    );
    y += adrSize + ESPACEMENT;
  }

  // Bandeau bas accent
  parties.push(`  <rect x="0" y="${hauteur - 8}" width="${largeur}" height="8" fill="${couleurAccent}"/>`);

  parties.push(`</svg>`);

  return parties.join('\n');
}

/**
 * Génère un data URI SVG (pour <img src="data:image/svg+xml,..."/>)
 */
export function genererAfficheDataURI(params: AfficheTypoParams): string {
  const svg = genererAfficheTypographique(params);
  // Encodage minimal pour data URI (pas de base64, plus lisible)
  const encoded = encodeURIComponent(svg).replace(/%20/g, ' ').replace(/%3D/g, '=').replace(/%3A/g, ':').replace(/%2F/g, '/').replace(/%22/g, '"');
  return `data:image/svg+xml,${encoded}`;
}

/**
 * Valide les paramètres minimaux
 */
export function validerParamsAffiche(params: Partial<AfficheTypoParams>): { valide: boolean; erreurs: string[] } {
  const erreurs: string[] = [];
  if (!params.titre?.trim()) erreurs.push('Titre requis');
  if (!params.lieu?.trim()) erreurs.push('Lieu requis');
  if (!params.dateDebut?.trim()) erreurs.push('Date de début requise');
  if (!params.couleurAccent?.trim()) erreurs.push('Couleur accent requise');
  // Validation basique couleur hex
  if (params.couleurAccent && !/^#[0-9a-fA-F]{6}$/.test(params.couleurAccent) && !/^[a-zA-Z]+$/.test(params.couleurAccent)) {
    erreurs.push('Couleur accent invalide (attendu #RRGGBB ou nom CSS)');
  }
  return { valide: erreurs.length === 0, erreurs };
}