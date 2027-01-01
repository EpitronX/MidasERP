import { describe, it, expect } from 'vitest';
import { 
  genererStructureArchive, 
  validerStructureExport, 
  genererNomArchive,
  genererCsvHeader,
  TABLES_PAR_CATEGORIE 
} from './export-no-lockin';

describe('export-no-lockin — structure archive universelle 1-clic', () => {
  describe('genererStructureArchive — structure complète', () => {
    it('génère manifest + dossiers pour production', () => {
      const structure = genererStructureArchive({
        environnement: 'production',
        tablesIncluses: ['evenements', 'billets', 'contacts', 'ecritures'],
      });
      expect(structure.manifest).toBeDefined();
      expect(structure.manifest.version).toBe('1.0');
      expect(structure.manifest.application).toBe('MidasERP');
      expect(structure.manifest.environnement).toBe('production');
      expect(structure.manifest.tables.length).toBe(4);
      expect(structure.dossiers.length).toBeGreaterThan(0);
    });

    it('inclut manifest.json et README.md', () => {
      const structure = genererStructureArchive({
        environnement: 'staging',
        tablesIncluses: ['evenements'],
      });
      const aManifest = structure.dossiers.some(d => d.chemin === 'manifest.json' && d.type === 'manifest');
      const aReadme = structure.dossiers.some(d => d.chemin === 'README.md' && d.type === 'readme');
      expect(aManifest).toBe(true);
      expect(aReadme).toBe(true);
    });

    it('partitionne par année si fournie', () => {
      const structure = genererStructureArchive({
        environnement: 'production',
        tablesIncluses: ['evenements', 'billets'],
        anneePartition: 2025,
      });
      for (const t of structure.manifest.tables) {
        expect(t.annee).toBe(2025);
      }
      // Dossiers sous data/2025/
      const aAnnee = structure.dossiers.some(d => d.chemin.includes('data/2025/'));
      expect(aAnnee).toBe(true);
    });

    it('filtre par catégories métier', () => {
      const structure = genererStructureArchive({
        environnement: 'production',
        tablesIncluses: ['evenements', 'billets', 'ecritures', 'comptes'],
        categoriesIncluses: ['billetterie'],
      });
      // Seules evenements, billets (billetterie) gardées
      const noms = structure.manifest.tables.map(t => t.nom);
      expect(noms).toContain('evenements');
      expect(noms).toContain('billets');
      expect(noms).not.toContain('ecritures');
      expect(noms).not.toContain('comptes');
    });

    it('attribue catégories aux tables', () => {
      const structure = genererStructureArchive({
        environnement: 'production',
        tablesIncluses: ['evenements', 'ecritures', 'contacts'],
      });
      const ev = structure.manifest.tables.find(t => t.nom === 'evenements');
      const ec = structure.manifest.tables.find(t => t.nom === 'ecritures');
      const co = structure.manifest.tables.find(t => t.nom === 'contacts');
      expect(ev?.categorie).toBe('billetterie');
      expect(ec?.categorie).toBe('comptabilite');
      expect(co?.categorie).toBe('clients');
    });
  });

  describe('validerStructureExport — validation cohérence', () => {
    it('valide si structure correcte', () => {
      const structure = genererStructureArchive({
        environnement: 'production',
        tablesIncluses: ['evenements'],
      });
      const res = validerStructureExport(structure);
      expect(res.valide).toBe(true);
      expect(res.erreurs).toEqual([]);
    });

    it('erreur si manifest manquant', () => {
      const res = validerStructureExport({ manifest: null, dossiers: [] } as unknown as import('./export-no-lockin').ArchiveStructure);
      expect(res.valide).toBe(false);
      expect(res.erreurs).toContain('Manifest manquant');
    });

    it('erreur si pas de dossier data', () => {
      const structure = { 
        manifest: { version: '1.0', dateExport: '', application: '', environnement: '', tables: [], totalLignes: 0, checksums: {} },
        dossiers: [{ chemin: 'manifest.json', type: 'manifest' as const, description: '' }]
      };
      const res = validerStructureExport(structure);
      expect(res.valide).toBe(false);
      expect(res.erreurs).toContain('Aucun fichier de données');
    });

    it('erreur si table dans manifest mais pas dans dossiers', () => {
      const structure = genererStructureArchive({
        environnement: 'production',
        tablesIncluses: ['evenements'],
      });
      // Corrompt : retire dossier data
      structure.dossiers = structure.dossiers.filter(d => d.type !== 'data');
      const res = validerStructureExport(structure);
      expect(res.valide).toBe(false);
      expect(res.erreurs.some(e => e.includes('absente des dossiers'))).toBe(true);
    });
  });

  describe('genererNomArchive — nommage standardisé', () => {
    it('production sans année', () => {
      const nom = genererNomArchive('production');
      expect(nom).toMatch(/^midas-export-production-\d{8}\.zip$/);
    });

    it('staging avec année', () => {
      const nom = genererNomArchive('staging', 2025);
      expect(nom).toMatch(/^midas-export-staging-2025-\d{8}\.zip$/);
    });

    it('development', () => {
      const nom = genererNomArchive('development');
      expect(nom).toMatch(/^midas-export-development-\d{8}\.zip$/);
    });
  });

  describe('genererCsvHeader — header CSV', () => {
    it('joint colonnes par virgule', () => {
      expect(genererCsvHeader(['id', 'nom', 'email'])).toBe('id,nom,email\n');
    });

    it('vide si pas de colonnes', () => {
      expect(genererCsvHeader([])).toBe('\n');
    });
  });

  describe('TABLES_PAR_CATEGORIE — constantes', () => {
    it('contient catégories attendues', () => {
      expect(TABLES_PAR_CATEGORIE.billetterie).toContain('evenements');
      expect(TABLES_PAR_CATEGORIE.comptabilite).toContain('ecritures');
      expect(TABLES_PAR_CATEGORIE.clients).toContain('contacts');
    });
  });
});