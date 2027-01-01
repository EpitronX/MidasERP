import { describe, it, expect } from 'vitest';
import { splitFacture, estSplitValide } from './split-facture';

describe('split-facture — split billing multi-payeurs', () => {
  const sourceBase = {
    numero: 'FAC-2025-001',
    dateEmission: '2025-06-15',
    dateEcheance: '2025-07-15',
    lignes: [
      { id: 'L1', designation: 'Prestation A', quantite: 1, prixUnitaireHT: 1000, tauxTVA: 20 },
      { id: 'L2', designation: 'Prestation B', quantite: 2, prixUnitaireHT: 500, tauxTVA: 20 },
    ],
    mentionsLegales: ['TVA 20%', 'Paiement 30 jours'],
    clientPrincipal: { nom: 'Client Global', siret: '12345678901234' },
  };

  describe('splitFacture — répartition par pourcentages', () => {
    it('50/50 → deux factures égales', () => {
      const payeurs = [
        { id: 'P1', nom: 'Payeur 1', type: 'pourcent' as const, valeur: 50 },
        { id: 'P2', nom: 'Payeur 2', type: 'pourcent' as const, valeur: 50 },
      ];
      const res = splitFacture(sourceBase, payeurs);
      
      expect(res.valide).toBe(true);
      expect(res.factures.length).toBe(2);
      expect(res.factures[0].montantTTC).toBeCloseTo(res.factures[1].montantTTC, 1);
      expect(res.ecartArrondi).toBeLessThanOrEqual(0.01);
    });

    it('70/30 → proportions respectées', () => {
      const payeurs = [
        { id: 'P1', nom: 'Majoritaire', type: 'pourcent' as const, valeur: 70 },
        { id: 'P2', nom: 'Minoritaire', type: 'pourcent' as const, valeur: 30 },
      ];
      const res = splitFacture(sourceBase, payeurs);
      
      expect(res.valide).toBe(true);
      expect(res.factures[0].montantTTC).toBeGreaterThan(res.factures[1].montantTTC);
      const ratio = res.factures[0].montantTTC / res.factures[1].montantTTC;
      expect(ratio).toBeCloseTo(70/30, 1);
    });

    it('3 payeurs 33/33/34 → dernier absorbe arrondi', () => {
      const payeurs = [
        { id: 'P1', nom: 'Un', type: 'pourcent' as const, valeur: 33 },
        { id: 'P2', nom: 'Deux', type: 'pourcent' as const, valeur: 33 },
        { id: 'P3', nom: 'Trois', type: 'pourcent' as const, valeur: 34 },
      ];
      const res = splitFacture(sourceBase, payeurs);
      
      expect(res.valide).toBe(true);
      expect(res.factures.length).toBe(3);
      const total = res.factures.reduce((s, f) => s + f.montantTTC, 0);
      expect(Math.abs(total - res.totalTTC)).toBeLessThanOrEqual(0.01);
    });
  });

  describe('splitFacture — répartition montants fixes', () => {
    it('fixes exacts → parts respectées', () => {
      const payeurs = [
        { id: 'P1', nom: 'Fixe 1000', type: 'fixe' as const, valeur: 1000 },
        { id: 'P2', nom: 'Fixe 1400', type: 'fixe' as const, valeur: 1400 },
      ];
      const res = splitFacture(sourceBase, payeurs);
      
      expect(res.valide).toBe(true);
      expect(res.factures[0].montantTTC).toBe(1000);
      expect(res.factures[1].montantTTC).toBe(1400);
    });

    it('fixes + pourcent → fixes d\'abord puis % sur reste', () => {
      const payeurs = [
        { id: 'P1', nom: 'Fixe 500', type: 'fixe' as const, valeur: 500 },
        { id: 'P2', nom: 'Reste 50%', type: 'pourcent' as const, valeur: 50 },
        { id: 'P3', nom: 'Reste 50%', type: 'pourcent' as const, valeur: 50 },
      ];
      const res = splitFacture(sourceBase, payeurs);
      
      expect(res.valide).toBe(true);
      expect(res.factures[0].montantTTC).toBe(500);
      const reste = res.totalTTC - 500;
      expect(res.factures[1].montantTTC).toBeCloseTo(reste / 2, 1);
      expect(res.factures[2].montantTTC).toBeCloseTo(reste / 2, 1);
    });
  });

  describe('splitFacture — validation & erreurs', () => {
    it('aucun payeur → invalide', () => {
      const res = splitFacture(sourceBase, []);
      expect(res.valide).toBe(false);
      expect(res.erreurs).toContain('Aucun payeur défini');
    });

    it('pourcentages > 100% → invalide', () => {
      const payeurs = [
        { id: 'P1', nom: 'Un', type: 'pourcent' as const, valeur: 60 },
        { id: 'P2', nom: 'Deux', type: 'pourcent' as const, valeur: 50 },
      ];
      const res = splitFacture(sourceBase, payeurs);
      expect(res.valide).toBe(false);
      expect(res.erreurs.some(e => e.includes('100%'))).toBe(true);
    });

    it('montants fixes > total TTC → invalide', () => {
      const payeurs = [
        { id: 'P1', nom: 'Trop', type: 'fixe' as const, valeur: 10000 },
      ];
      const res = splitFacture(sourceBase, payeurs);
      expect(res.valide).toBe(false);
      expect(res.erreurs.some(e => e.includes('> total TTC'))).toBe(true);
    });
  });

  describe('estSplitValide — raccourci booléen', () => {
    it('true si valide', () => {
      const payeurs = [{ id: 'P1', nom: 'Un', type: 'pourcent' as const, valeur: 100 }];
      expect(estSplitValide(sourceBase, payeurs)).toBe(true);
    });

    it('false si invalide', () => {
      expect(estSplitValide(sourceBase, [])).toBe(false);
    });
  });
});