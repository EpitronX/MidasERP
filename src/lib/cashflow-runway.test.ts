import { describe, it, expect } from 'vitest';
import { 
  calculerCashflowRunway, 
  getRunwayIndicateurs, 
  formaterRunway,
  projeterScenarios 
} from './cashflow-runway';

describe('cashflow-runway — solde brut − provisions → jours/mois charges couvertes', () => {
  const provisionsBase = [
    { libelle: 'URSSAF Q1', montant: 15000, datePrevue: '2025-04-15', certitude: 'ferme' as const },
    { libelle: 'TVA CA12', montant: 8000, datePrevue: '2025-05-15', certitude: 'estimee' as const },
    { libelle: 'Subvention région', montant: -5000, datePrevue: '2025-06-30', certitude: 'ferme' as const }, // rentrée
  ];

  const chargesBase = [
    { libelle: 'Loyer', montantMensuel: 3000, categorie: 'loyer' as const },
    { libelle: 'Salaires', montantMensuel: 12000, categorie: 'salaires' as const },
    { libelle: 'Assurances', montantMensuel: 500, categorie: 'assurances' as const },
    { libelle: 'Abonnements', montantMensuel: 300, categorie: 'abonnements' as const },
  ];

  describe('calculerCashflowRunway — calcul complet', () => {
    it('scénario sain : trésorerie nette > 2 mois charges', () => {
      const res = calculerCashflowRunway(100000, provisionsBase, chargesBase);
      // provisions: 15000+8000-5000 = 18000
      // trésorerie nette: 100000 - 18000 = 82000
      // charges/mois: 15800
      // mois: 82000/15800 = 5.19 mois → 156 jours
      expect(res.soldeBrut).toBe(100000);
      expect(res.provisionsTotales).toBe(18000);
      expect(res.tresorerieNette).toBe(82000);
      expect(res.chargesFixesMensuelles).toBe(15800);
      expect(res.moisCouverts).toBeCloseTo(5.19, 1);
      expect(res.joursCouverts).toBeGreaterThan(150);
      expect(res.alerte).toBe('saine');
    });

    it('scénario vigilance : 1-2 mois', () => {
      const res = calculerCashflowRunway(35000, provisionsBase, chargesBase);
      // trésorerie nette: 35000 - 18000 = 17000
      // mois: 17000/15800 = 1.08 → ~32 jours
      expect(res.tresorerieNette).toBe(17000);
      expect(res.moisCouverts).toBeCloseTo(1.08, 1);
      expect(res.joursCouverts).toBeGreaterThanOrEqual(30);
      expect(res.joursCouverts).toBeLessThan(60);
      expect(res.alerte).toBe('vigilance');
    });

    it('scénario critique : < 1 mois', () => {
      const res = calculerCashflowRunway(20000, provisionsBase, chargesBase);
      // trésorerie nette: 20000 - 18000 = 2000
      // mois: 2000/15800 = 0.13 → ~4 jours
      expect(res.tresorerieNette).toBe(2000);
      expect(res.joursCouverts).toBeLessThan(30);
      expect(res.alerte).toBe('critique');
    });

    it('sans charges fixes → ∞ si trésorerie positive', () => {
      const res = calculerCashflowRunway(50000, [], []);
      expect(res.joursCouverts).toBe(9999);
      expect(res.moisCouverts).toBe(9999);
      expect(res.alerte).toBe('saine');
    });

    it('détail provisions avec impact signé', () => {
      const res = calculerCashflowRunway(100000, provisionsBase, chargesBase);
      const ussaf = res.detailProvisions.find(p => p.libelle === 'URSSAF Q1');
      const subv = res.detailProvisions.find(p => p.libelle === 'Subvention région');
      expect(ussaf!.impact).toBe(-15000); // sortie = impact négatif
      expect(subv!.impact).toBe(5000);    // rentrée = impact positif
    });
  });

  describe('getRunwayIndicateurs — version simplifiée', () => {
    it('retourne indicateurs clés', () => {
      const ind = getRunwayIndicateurs(100000, provisionsBase, 15800);
      expect(ind.tresorerieNette).toBe(82000);
      expect(ind.mois).toBeCloseTo(5.19, 1);
      expect(ind.jours).toBeGreaterThan(150);
      expect(ind.alerte).toBe('saine');
    });
  });

  describe('formaterRunway — affichage dashboard', () => {
    it('format standard avec icônes', () => {
      const res = calculerCashflowRunway(100000, provisionsBase, chargesBase);
      const txt = formaterRunway(res);
      expect(txt).toContain('🟢');
      expect(txt).toContain('Runway:');
      expect(txt).toContain('Trésorerie nette:');
      expect(txt).toContain('Charges fixes/mois:');
    });

    it('critique → 🔴', () => {
      const res = calculerCashflowRunway(20000, provisionsBase, chargesBase);
      expect(formaterRunway(res)).toContain('🔴');
    });

    it('vigilance → 🟠', () => {
      const res = calculerCashflowRunway(35000, provisionsBase, chargesBase);
      expect(formaterRunway(res)).toContain('🟠');
    });
  });

  describe('projeterScenarios — 3 scénarios', () => {
    it('retourne optimiste/realiste/pessimiste', () => {
      const base = calculerCashflowRunway(100000, provisionsBase, chargesBase);
      const scen = projeterScenarios(base);
      
      expect(scen.optimiste.joursCouverts).toBeGreaterThan(scen.realiste.joursCouverts);
      expect(scen.pessimiste.joursCouverts).toBeLessThan(scen.realiste.joursCouverts);
      expect(scen.realiste).toEqual(base);
    });
  });
});
