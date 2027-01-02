/**
 * Enrichissement auto domaine email — nom org candidat depuis domaine email pro + patterns favicon/logo
 * Helper PUR — aucune I/O, aucune dépendance externe (logique déterministe)
 */

export type EnrichissementDomaine = {
  domaine: string;              // ex: "entreprise.fr"
  nomOrganisationCandidate: string | null;  // nom déduit
  type: 'corporate' | 'education' | 'gouvernement' | 'non-profit' | 'personnel' | 'inconnu';
  confiance: 'forte' | 'moyenne' | 'faible';
  faviconUrl: string | null;    // pattern Google favicon
  logoClearbitUrl: string | null; // pattern Clearbit logo
  emailValide: boolean;
};

const TLD_CORPORATE = ['.com', '.fr', '.net', '.org', '.io', '.co', '.biz', '.eu', '.tech', '.app'];
const TLD_EDUCATION = ['.edu', '.ac.', '.univ.'];
const TLD_GOUVERNEMENT = ['.gouv.', '.gov.', '.admin.'];
const TLD_NON_PROFIT = ['.asso.', '.association', '.fondation', '.ong'];

// Mots-clés dans le sous-domaine pour type d'organisation
const MOTS_CLES_CORPORATE = ['sarl', 'sas', 'sa', 'eurl', 'entreprise', 'group', 'holding', 'services', 'conseil', 'consulting', 'tech', 'digital', 'software', 'solutions', 'systems', 'labs', 'studio', 'agency', 'factory', 'works', 'partner', 'partners'];
const MOTS_CLES_EDUCATION = ['ecole', 'univ', 'universite', 'college', 'lycee', 'formation', 'campus', 'institut', 'institute', 'school', 'academy'];
const MOTS_CLES_GOUVERNEMENT = ['mairie', 'ville', 'departement', 'region', 'prefecture', 'ministere', 'admin', 'etat', 'public', 'service-public'];
const MOTS_CLES_NON_PROFIT = ['asso', 'association', 'fondation', 'fond', 'charite', 'charity', 'benevolat', 'nonprofit', 'ong', 'humanitaire'];

/**
 * Extrait le domaine principal (sans sous-domaine www/mail/autodiscover)
 */
function extraireDomainePrincipal(emailOuDomaine: string): string {
  let domaine = emailOuDomaine.toLowerCase().trim();
  
  // Si email, prend la partie après @
  if (domaine.includes('@')) {
    domaine = domaine.split('@')[1];
  }
  
  // Supprime préfixes courants
  domaine = domaine.replace(/^(www\.|mail\.|autodiscover\.|smtp\.|imap\.|pop\.)/, '');
  
  return domaine;
}

/**
 * Déduit le nom d'organisation candidate depuis le domaine
 */
function deduireNomOrganisation(domaine: string): string | null {
  // Retire TLD (gère les TLD composés courants puis TLD simple)
  let nom = domaine.replace(/\.(gouv\.fr|gov\.uk|co\.uk|ac\.uk)$/i, '');
  nom = nom.replace(/\.(com|fr|net|org|io|co|biz|eu|tech|app|edu|gouv|gov|admin|asso|association|fondation|ong)$/i, '');

  // Retire sous-domaines courants
  nom = nom.replace(/^(www|mail|autodiscover|smtp|imap|pop)\./i, '');

  // Sépare par points (sous-domaines restants), garde la partie la plus significative
  const parties = nom.split('.').filter((p) => p.length > 1);

  if (parties.length === 0) return null;

  // Prend la plus longue partie (souvent le nom de marque), en préservant les tirets
  const principale = parties.reduce((a, b) => (a.length >= b.length ? a : b));

  // Capitalise première lettre
  return principale.charAt(0).toUpperCase() + principale.slice(1);
}

/**
 * Détermine le type d'organisation
 */
function determinerType(domaine: string, nomOrganisation: string | null): EnrichissementDomaine['type'] {
  const domaineLower = domaine.toLowerCase();
  const nomLower = nomOrganisation?.toLowerCase() || '';

  // Email personnel typique (gmail, outlook, yahoo, proton, etc.) — vérifié en premier
  const domainesPersonnels = ['gmail.com', 'outlook.com', 'hotmail.com', 'yahoo.com', 'proton.me', 'protonmail.com', 'icloud.com', 'live.fr', 'orange.fr', 'sfr.fr', 'free.fr', 'laposte.net'];
  if (domainesPersonnels.includes(domaineLower)) return 'personnel';

  // Vérifie TLD
  for (const tld of TLD_GOUVERNEMENT) {
    if (domaineLower.includes(tld)) return 'gouvernement';
  }
  for (const tld of TLD_EDUCATION) {
    if (domaineLower.includes(tld)) return 'education';
  }
  for (const tld of TLD_NON_PROFIT) {
    if (domaineLower.includes(tld)) return 'non-profit';
  }

  // Vérifie mots-clés dans nom/domaine
  const texte = `${domaineLower} ${nomLower}`;

  for (const mot of MOTS_CLES_GOUVERNEMENT) {
    if (texte.includes(mot)) return 'gouvernement';
  }
  for (const mot of MOTS_CLES_EDUCATION) {
    if (texte.includes(mot)) return 'education';
  }
  for (const mot of MOTS_CLES_NON_PROFIT) {
    if (texte.includes(mot)) return 'non-profit';
  }
  for (const mot of MOTS_CLES_CORPORATE) {
    if (texte.includes(mot)) return 'corporate';
  }

  // Par défaut selon TLD
  for (const tld of TLD_CORPORATE) {
    if (domaineLower.endsWith(tld)) return 'corporate';
  }

  return 'inconnu';
}

/**
 * Calcule la confiance
 */
function calculerConfiance(type: EnrichissementDomaine['type'], nomOrganisation: string | null): EnrichissementDomaine['confiance'] {
  if (type === 'personnel') return 'faible';
  if (type === 'inconnu') return 'faible';
  if (!nomOrganisation || nomOrganisation.length < 3) return 'faible';
  if (nomOrganisation.length > 10) return 'forte';
  return 'moyenne';
}

/**
 * Génère URL favicon Google
 */
function genererFaviconUrl(domaine: string): string {
  return `https://www.google.com/s2/favicons?domain=${domaine}&sz=64`;
}

/**
 * Génère URL logo Clearbit (pattern public)
 */
function genererLogoClearbitUrl(domaine: string): string {
  return `https://logo.clearbit.com/${domaine}?size=128`;
}

/**
 * Valide format email basique
 */
function validerEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

/**
 * Valide format domaine basique
 */
function validerDomaine(domaine: string): boolean {
  return /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/i.test(domaine.trim());
}

/**
 * Enrichit un domaine/email
 */
export function enrichirDomaine(emailOuDomaine: string): EnrichissementDomaine {
  const domaine = extraireDomainePrincipal(emailOuDomaine);
  const estEmail = emailOuDomaine.includes('@');
  const emailValide = estEmail ? validerEmail(emailOuDomaine) : validerDomaine(domaine);

  const nomOrganisationCandidate = deduireNomOrganisation(domaine);
  const type = determinerType(domaine, nomOrganisationCandidate);
  const confiance = calculerConfiance(type, nomOrganisationCandidate);

  return {
    domaine,
    nomOrganisationCandidate,
    type,
    confiance,
    faviconUrl: genererFaviconUrl(domaine),
    logoClearbitUrl: genererLogoClearbitUrl(domaine),
    emailValide,
  };
}

/**
 * Version batch pour plusieurs domaines
 */
export function enrichirDomainesBatch(emailsOuDomaines: string[]): EnrichissementDomaine[] {
  return emailsOuDomaines.map(enrichirDomaine);
}

/**
 * Filtre seulement les domaines corporate (B2B)
 */
export function filtrerCorporate(enrichissements: EnrichissementDomaine[]): EnrichissementDomaine[] {
  return enrichissements.filter(e => e.type === 'corporate' && e.confiance !== 'faible');
}
