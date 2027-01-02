import { describe, it, expect } from 'vitest';
import { 
  suggererImputation, 
  getMeilleureImputation, 
  listerCategories,
  ajouterCategorie,
  CategorieComptable
} from './imputation-auto';

describe('imputation-auto — heuristique libellé/fournisseur → catégorie/TVA', () => {
  describe('suggererImputation — matching mots-clés', () => {
    it('achat marchandises → 6061', () => {
      const res = suggererImputation('Achat marchandises stock Metro');
      expect(res.meilleure).not.toBeNull();
      expect(res.meilleure!.categorie.code).toBe('6061');
      // Score 3/8 = 0.375 (3 mots-clés sur 6, sans bonus fournisseur) => confiance faible
      expect(['faible', 'moyenne']).toContain(res.confiance);
    });

    it('fournisseur connu Metro → bonus score', () => {
      const res = suggererImputation('Facture', 'Metro');
      expect(res.meilleure).not.toBeNull();
      expect(res.meilleure!.categorie.code).toBe('6061');
      expect(res.meilleure!.matchedFournisseur).toBe('metro');
    });

    it('honoraires avocat → 6226', () => {
      const res = suggererImputation('Honoraires avocat conseil juridique');
      expect(res.meilleure).not.toBeNull();
      expect(res.meilleure!.categorie.code).toBe('6226');
      expect(res.meilleure!.categorie.tauxTVA).toBe(20);
      expect(res.meilleure!.categorie.tvaDeductible).toBe(true);
    });

    it('publicité Google Ads → 623', () => {
      const res = suggererImputation('Campagne Google Ads', 'Google');
      expect(res.meilleure).not.toBeNull();
      expect(res.meilleure!.categorie.code).toBe('623');
      expect(res.meilleure!.matchedFournisseur).toBe('google');
    });

    it('transport Chronopost → 624', () => {
      const res = suggererImputation('Livraison colis', 'Chronopost');
      expect(res.meilleure).not.toBeNull();
      expect(res.meilleure!.categorie.code).toBe('624');
    });

    it('déplacement hôtel/restaurant → 625', () => {
      const res = suggererImputation('Hotel restaurant mission client');
      expect(res.meilleure).not.toBeNull();
      expect(res.meilleure!.categorie.code).toBe('625');
    });

    it('telecom Orange → 626', () => {
      const res = suggererImputation('Forfait mobile', 'Orange');
      expect(res.meilleure).not.toBeNull();
      expect(res.meilleure!.categorie.code).toBe('626');
    });

    it('frais bancaires Stripe → 627 (TVA 0%)', () => {
      const res = suggererImputation('Commission Stripe', 'Stripe');
      expect(res.meilleure).not.toBeNull();
      expect(res.meilleure!.categorie.code).toBe('627');
      expect(res.meilleure!.categorie.tauxTVA).toBe(0);
      expect(res.meilleure!.categorie.tvaDeductible).toBe(false);
    });

    it('loyer bureau → 6135', () => {
      const res = suggererImputation('Loyer bureau mensuel charges locatives');
      expect(res.meilleure).not.toBeNull();
      expect(res.meilleure!.categorie.code).toBe('6135');
    });

    it('assurance AXA → 616 (TVA 0%)', () => {
      const res = suggererImputation('Prime assurance RC', 'AXA');
      expect(res.meilleure).not.toBeNull();
      expect(res.meilleure!.categorie.code).toBe('616');
      expect(res.meilleure!.categorie.tauxTVA).toBe(0);
    });

    it('salaires → 641 (TVA 0%)', () => {
      const res = suggererImputation('Salaire brut mai');
      expect(res.meilleure).not.toBeNull();
      expect(res.meilleure!.categorie.code).toBe('641');
    });

    it('charges sociales URSSAF → 645 (TVA 0%)', () => {
      const res = suggererImputation('Cotisations URSSAF', 'URSSAF');
      expect(res.meilleure).not.toBeNull();
      expect(res.meilleure!.categorie.code).toBe('645');
    });

    it('impôts taxes → 631 (TVA 0%)', () => {
      const res = suggererImputation('CFE cotisation foncière', 'Trésor Public');
      expect(res.meilleure).not.toBeNull();
      expect(res.meilleure!.categorie.code).toBe('631');
    });

    it('intérêts bancaires → 66', () => {
      const res = suggererImputation('Intérêts emprunt agios');
      expect(res.meilleure).not.toBeNull();
      expect(res.meilleure!.categorie.code).toBe('66');
    });
  });

  describe('suggererImputation — plusieurs suggestions triées', () => {
    it('retourne suggestions triées par score desc', () => {
      const res = suggererImputation('Achat fournitures bureau papeterie', 'Manutan');
      expect(res.suggestions.length).toBeGreaterThan(1);
      for (let i = 1; i < res.suggestions.length; i++) {
        expect(res.suggestions[i-1].score).toBeGreaterThanOrEqual(res.suggestions[i].score);
      }
    });

    it('matchedMotsCles rempli', () => {
      const res = suggererImputation('Achat marchandises stock');
      expect(res.meilleure!.matchedMotsCles.length).toBeGreaterThan(0);
      expect(res.meilleure!.matchedMotsCles).toContain('achat');
    });
  });

  describe('confiance — seuils', () => {
    it('forte si score >= 0.7', () => {
      const res = suggererImputation('Achat marchandises stock revendeur grossiste', 'Metro');
      expect(res.confiance).toBe('forte');
    });

    it('moyenne si 0.4 <= score < 0.7', () => {
      // 4 mots-clés sur 5 (fourniture, bureau, papeterie, consommable) => 4/7 = 0.571
      const res = suggererImputation('Fourniture bureau papeterie consommable');
      expect(res.confiance).toBe('moyenne');
    });

    it('faible si score < 0.4 ou aucune suggestion', () => {
      const res = suggererImputation('Truc bidule incompréhensible');
      expect(res.confiance).toBe('faible');
      expect(res.meilleure).toBeNull();
    });
  });

  describe('getMeilleureImputation — raccourci', () => {
    it('retourne meilleure ou null', () => {
      expect(getMeilleureImputation('Achat stock')).not.toBeNull();
      expect(getMeilleureImputation('Inconnu xyz')).toBeNull();
    });
  });

  describe('listerCategories — toutes catégories', () => {
    it('retourne tableau non vide', () => {
      const cats = listerCategories();
      expect(cats.length).toBeGreaterThanOrEqual(18);
      expect(cats[0].code).toBe('6061'); // trié par code
    });
  });

  describe('ajouterCategorie — extension', () => {
    it('ajoute nouvelle catégorie', () => {
      const nouvelle: CategorieComptable = {
        code: '6999',
        libelle: 'Test custom',
        compteTiers: '401',
        tvaDeductible: true,
        tauxTVA: 20,
        motsCles: ['test', 'custom'],
      };
      ajouterCategorie(nouvelle);
      const cats = listerCategories();
      expect(cats.find(c => c.code === '6999')).toBeDefined();
    });

    it('remplace si code existant', () => {
      const modif: CategorieComptable = {
        code: '6061',
        libelle: 'Achats MODIFIÉ',
        compteTiers: '401',
        tvaDeductible: true,
        tauxTVA: 20,
        motsCles: ['modif'],
      };
      ajouterCategorie(modif);
      const cat = listerCategories().find(c => c.code === '6061');
      expect(cat!.libelle).toBe('Achats MODIFIÉ');
    });
  });
});
