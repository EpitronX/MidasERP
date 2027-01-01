import { describe, it, expect } from 'vitest';
import { calculerBreakeven, formaterBreakeven, estSurLaBonneVoie } from './breakeven';

describe('breakeven — jauge seuil rentabilité live', () => {
  const chargesBase = {
    fixes: 10000,           // 10k € charges fixes
    variablesParBillet: 2,  // 2 € par billet
  };

  const recettesBase = {
    billetterie: {
      prixMoyenBillet: 50,      // 50 €/billet
      billetsVendus: 100,       // 100 vendus
      capaciteTotale: 500,      // 500 places
    },
    buvette: {
      panierMoyenParSpectateur: 15, // 15 € panier moyen
      tauxParticipation: 0.4,       // 40% participent
    },
    sponsoring: 2000,
    subventions: 3000,
    autres: 500,
  };

  describe('calculerBreakeven — cas nominal', () => {
    it('calcule point mort et métriques', () => {
      const res = calculerBreakeven(chargesBase, recettesBase);
      
      // Charges fixes 10000 - annexes (2000+3000+500=5500) - buvette (500*0.4*15=3000) = 1500
      // Prix net par billet = 50 - 2 = 48
      // Point mort = ceil(1500 / 48) = ceil(31.25) = 32
      expect(res.pointMortBillets).toBe(32);
      expect(res.billetsRestantsPourEquilibre).toBe(0); // 100 vendus > 32
      expect(res.rentable).toBe(true);
      expect(res.margeSecurite).toBeGreaterThan(0);
    });

    it('taux remplissage cible correct', () => {
      const res = calculerBreakeven(chargesBase, recettesBase);
      // 32 / 500 = 0.064 = 6.4%
      expect(res.tauxRemplissageCible).toBeCloseTo(0.064, 3);
    });

    it('détails charges/recettes arrondis 2 décimales', () => {
      const res = calculerBreakeven(chargesBase, recettesBase);
      expect(res.details.chargesTotales).toBe(11000); // 10000 + 2*500
      expect(res.details.recettesBilletteriePrevisionnelles).toBe(25000); // 50*500
      expect(res.details.recettesBuvettePrevisionnelles).toBe(3000); // 500*0.4*15
      expect(res.details.recettesAutresPrevisionnelles).toBe(5500); // 2000+3000+500
    });
  });

  describe('calculerBreakeven — sans buvette ni annexes', () => {
    it('point mort = charges fixes / (prix - var)', () => {
      const res = calculerBreakeven(
        { fixes: 5000, variablesParBillet: 5 },
        { billetterie: { prixMoyenBillet: 25, billetsVendus: 0, capaciteTotale: 400 } }
      );
      // 5000 / (25-5) = 5000/20 = 250
      expect(res.pointMortBillets).toBe(250);
      expect(res.billetsRestantsPourEquilibre).toBe(250);
      expect(res.rentable).toBe(false);
      expect(res.margeSecurite).toBe(-5000);
    });
  });

  describe('calculerBreakeven — prix <= charges variables (impossible)', () => {
    it('point mort = capacité + 1 (impossible)', () => {
      const res = calculerBreakeven(
        { fixes: 5000, variablesParBillet: 30 },
        { billetterie: { prixMoyenBillet: 25, billetsVendus: 100, capaciteTotale: 400 } }
      );
      expect(res.pointMortBillets).toBe(401); // capaciteTotale + 1
      expect(res.billetsRestantsPourEquilibre).toBe(401);
      expect(res.rentable).toBe(false);
      expect(res.tauxRemplissageCible).toBe(1); // 100%
    });
  });

  describe('calculerBreakeven — déjà rentable (marge positive)', () => {
    it('billetsRestantsPourEquilibre = 0', () => {
      const res = calculerBreakeven(
        { fixes: 1000, variablesParBillet: 1 },
        { 
          billetterie: { prixMoyenBillet: 50, billetsVendus: 100, capaciteTotale: 200 },
          sponsoring: 5000 
        }
      );
      expect(res.billetsRestantsPourEquilibre).toBe(0);
      expect(res.rentable).toBe(true);
      expect(res.margeSecurite).toBeGreaterThan(0);
    });
  });

  describe('formaterBreakeven — formatage lisible', () => {
    it('format standard', () => {
      const res = calculerBreakeven(chargesBase, recettesBase);
      const txt = formaterBreakeven(res);
      expect(txt).toContain('Point mort');
      expect(txt).toContain('32');
      expect(txt).toContain('Billets restants');
      expect(txt).toContain('Marge actuelle');
      expect(txt).toContain('✅ Rentable');
    });

    it('affiche IMPOSSIBLE si point mort > capacité', () => {
      const res = calculerBreakeven(
        { fixes: 5000, variablesParBillet: 30 },
        { billetterie: { prixMoyenBillet: 25, billetsVendus: 0, capaciteTotale: 400 } }
      );
      const txt = formaterBreakeven(res);
      expect(txt).toContain('IMPOSSIBLE');
    });
  });

  describe('estSurLaBonneVoie — raccourci booléen', () => {
    it('true si rentable', () => {
      const res = calculerBreakeven(chargesBase, recettesBase);
      expect(estSurLaBonneVoie(res)).toBe(true);
    });

    it('true si taux remplissage cible <= seuil (80% défaut)', () => {
      const res = calculerBreakeven(
        { fixes: 1000, variablesParBillet: 1 },
        { billetterie: { prixMoyenBillet: 50, billetsVendus: 0, capaciteTotale: 200 } }
      );
      // pointMort = 1000/49 = 21, taux = 21/200 = 10.5% < 80%
      expect(estSurLaBonneVoie(res, 80)).toBe(true);
    });

    it('false si taux remplissage cible > seuil et pas rentable', () => {
      const res = calculerBreakeven(
        { fixes: 15000, variablesParBillet: 1 },
        { billetterie: { prixMoyenBillet: 50, billetsVendus: 0, capaciteTotale: 200 } }
      );
      // pointMort = 15000/49 = 306 > 200, taux = 1 > 80%
      expect(estSurLaBonneVoie(res, 80)).toBe(false);
    });
  });
});