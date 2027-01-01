/**
 * Export universel No-Lock-In — structure archive 1-clic (CSV/JSON + manifest)
 * Helper PUR — aucune I/O, structure de données seulement
 */

export type ExportManifest = {
  version: string;              // ex: "1.0"
  dateExport: string;           // ISO timestamp
  application: string;          // "MidasERP"
  environnement: string;        // "production" | "staging" | "development"
  tables: ExportTable[];
  totalLignes: number;
  checksums: Record<string, string>; // table -> SHA256 (placeholder)
};

export type ExportTable = {
  nom: string;                  // nom logique
  lignes: number;
  colonnes: string[];
  format: 'csv' | 'json';
  annee?: number;               // si partitionné par année
  categorie?: string;           // catégorie métier
};

export type ArchiveStructure = {
  manifest: ExportManifest;
  dossiers: ArchiveDossier[];
};

export type ArchiveDossier = {
  chemin: string;               // chemin relatif dans l'archive
  type: 'data' | 'manifest' | 'readme';
  description: string;
};

const VERSION_EXPORT = '1.0';
const APP_NAME = 'MidasERP';

/**
 * Définit les tables exportables par catégorie
 */
const TABLES_PAR_CATEGORIE: Record<string, string[]> = {
  'billetterie': ['evenements', 'billets', 'tarifs', 'categories', 'salles'],
  'comptabilite': ['ecritures', 'comptes', 'journaux', 'lettrages', 'tva'],
  'clients': ['contacts', 'organisations', 'adhesions', 'preferences'],
  'communication': ['diffusions', 'modeles', 'campagnes', 'statistiques'],
  'caisse': ['sessions', 'mouvements', 'reglements', 'ecarts'],
  'configuration': ['parametres', 'utilisateurs', 'roles', 'modules'],
};

/**
 * Génère la structure d'archive complète
 */
export function genererStructureArchive(
  params: {
    environnement: 'production' | 'staging' | 'development';
    tablesIncluses: string[];           // noms logiques des tables
    anneePartition?: number;            // année pour partitionnement
    categoriesIncluses?: string[];      // catégories métier
  }
): ArchiveStructure {
  const { environnement, tablesIncluses, anneePartition, categoriesIncluses } = params;
  const dateExport = new Date().toISOString();
  
  // Filtre tables par catégories si spécifié
  let tablesFiltrees = tablesIncluses;
  if (categoriesIncluses && categoriesIncluses.length > 0) {
    const tablesCategorie = categoriesIncluses.flatMap(c => TABLES_PAR_CATEGORIE[c] || []);
    tablesFiltrees = tablesIncluses.filter(t => tablesCategorie.includes(t));
  }
  
  // Construire tables export
  const tablesExport: ExportTable[] = tablesFiltrees.map(nom => ({
    nom,
    lignes: 0, // sera rempli à l'exécution
    colonnes: [], // sera rempli à l'exécution
    format: 'csv',
    annee: anneePartition,
    categorie: trouverCategorie(nom),
  }));
  
  const totalLignes = tablesExport.reduce((s, t) => s + t.lignes, 0);
  
  const manifest: ExportManifest = {
    version: VERSION_EXPORT,
    dateExport,
    application: APP_NAME,
    environnement,
    tables: tablesExport,
    totalLignes,
    checksums: {}, // calculés à l'exécution
  };
  
  // Structure dossiers : racine/année/catégorie/table.csv
  const dossiers: ArchiveDossier[] = [];
  
  // README
  dossiers.push({
    chemin: 'README.md',
    type: 'readme',
    description: 'Documentation format export MidasERP No-Lock-In',
  });
  
  // Manifest
  dossiers.push({
    chemin: 'manifest.json',
    type: 'manifest',
    description: 'Manifest complet de l\'export',
  });
  
  // Données par année/catégorie
  const tablesParAnneeCategorie = new Map<string, ExportTable[]>();
  for (const t of tablesExport) {
    const cle = `${t.annee || 'global'}/${t.categorie || 'divers'}`;
    if (!tablesParAnneeCategorie.has(cle)) tablesParAnneeCategorie.set(cle, []);
    tablesParAnneeCategorie.get(cle)!.push(t);
  }
  
  for (const [chemin, tables] of tablesParAnneeCategorie) {
    for (const t of tables) {
      dossiers.push({
        chemin: `data/${chemin}/${t.nom}.${t.format}`,
        type: 'data',
        description: `Table ${t.nom} (${t.lignes} lignes, ${t.colonnes.length} colonnes)`,
      });
    }
  }
  
  return { manifest, dossiers };
}

/**
 * Trouve la catégorie d'une table
 */
function trouverCategorie(nomTable: string): string | undefined {
  for (const [categorie, tables] of Object.entries(TABLES_PAR_CATEGORIE)) {
    if (tables.includes(nomTable)) return categorie;
  }
  return undefined;
}

/**
 * Génère le contenu CSV d'une table (structure seulement)
 */
export function genererCsvHeader(colonnes: string[]): string {
  return colonnes.join(',') + '\n';
}

/**
 * Génère le contenu JSON Lines d'une table (structure seulement)
 */
export function genererJsonLinesHeader(): string {
  return ''; // JSON Lines n'a pas de header
}

/**
 * Valide qu'une structure d'export est cohérente
 */
export function validerStructureExport(structure: ArchiveStructure): { valide: boolean; erreurs: string[] } {
  const erreurs: string[] = [];
  
  if (!structure.manifest) erreurs.push('Manifest manquant');
  if (!structure.dossiers || structure.dossiers.length === 0) erreurs.push('Aucun dossier');
  
  const aManifest = structure.dossiers.some(d => d.type === 'manifest' && d.chemin === 'manifest.json');
  if (!aManifest) erreurs.push('Fichier manifest.json manquant dans les dossiers');
  
  const aReadme = structure.dossiers.some(d => d.type === 'readme');
  if (!aReadme) erreurs.push('README.md manquant');
  
  const aData = structure.dossiers.some(d => d.type === 'data');
  if (!aData) erreurs.push('Aucun fichier de données');
  
  // Vérifie cohérence manifest/dossiers
  if (structure.manifest) {
    const tablesManifest = new Set(structure.manifest.tables.map(t => t.nom));
    const tablesDossiers = new Set(
      structure.dossiers
        .filter(d => d.type === 'data')
        .map(d => d.chemin.split('/').pop()?.replace('.csv', '').replace('.json', ''))
        .filter(Boolean)
    );
    
    for (const t of tablesManifest) {
      if (!tablesDossiers.has(t)) {
        erreurs.push(`Table ${t} dans manifest mais absente des dossiers`);
      }
    }
  }
  
  return { valide: erreurs.length === 0, erreurs };
}

/**
 * Génère un nom de fichier d'archive standardisé
 */
export function genererNomArchive(
  environnement: 'production' | 'staging' | 'development',
  annee?: number
): string {
  const date = new Date().toISOString().split('T')[0].replace(/-/g, '');
  const suffixe = annee ? `-${annee}` : '';
  return `midas-export-${environnement}${suffixe}-${date}.zip`;
}

/**
 * Tables par catégorie exportées pour tests
 */
export { TABLES_PAR_CATEGORIE };
