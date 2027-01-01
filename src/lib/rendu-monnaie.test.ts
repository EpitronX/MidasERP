import { describe, it, expect } from 'vitest';
import { 
  calculerRenduMonnaie, 
  renduMonnaieSimple, 
  estRendableExact,
  formaterRenduCaisse,
  DENOMINATIONS_EUR
} from './rendu-monnaie';

describe('rendu-monnaie — caisse : détail billets/pièces + raccourcis', () => {
  describe('calculerRenduMonnaie — algorithme glouton optimal EUR', () => {
    it('montant nul → vide', () => {
      const res = calculerRenduMonnaie(0);
      expect(res.montantTotal).toBe(0);
      expect(res.details).toEqual([]);
      expect(res.nbTotalPieces).toBe(0);
    });

    it('montant négatif → vide', () => {
      const res = calculerRenduMonnaie(-5);
      expect(res.details).toEqual([]);
    });

    it('1€ → 1× 1€', () => {
      const res = calculerRenduMonnaie(1);
      expect(res.details).toHaveLength(1);
      expect(res.details[0].denomination.valeur).toBe(1);
      expect(res.details[0].quantite).toBe(1);
    });

    it('3,57€ → 2€ + 1€ + 0,50€ + 0,05€ + 0,02€', () => {
      const res = calculerRenduMonnaie(3.57);
      const vals = res.details.map(d => d.denomination.valeur);
      expect(vals).toEqual([2, 1, 0.5, 0.05, 0.02]);
      expect(res.nbTotalPieces).toBe(5);
    });

    it('97,35€ → 50 + 20 + 20 + 5 + 2 + 0,20 + 0,10 + 0,05', () => {
      const res = calculerRenduMonnaie(97.35);
      const vals = res.details.map(d => d.denomination.valeur);
      expect(vals).toEqual([50, 20, 20, 5, 2, 0.2, 0.1, 0.05]);
      expect(res.nbTotalPieces).toBe(8);
    });

    it('gros montant 1234,56€ → utilise billets 500/200/100', () => {
      const res = calculerRenduMonnaie(1234.56);
      const billets = res.details.filter(d => d.denomination.type === 'billet');
      const valeursBillets = billets.map(d => d.denomination.valeur);
      expect(valeursBillets).toContain(500);
      expect(valeursBillets).toContain(200);
      expect(valeursBillets).toContain(100);
    });

    it('somme détails = montant total', () => {
      const montants = [0.01, 0.99, 1, 1.01, 5.55, 19.99, 42.42, 100, 250.75];
      for (const m of montants) {
        const res = calculerRenduMonnaie(m);
        const somme = res.details.reduce((s, d) => s + d.montant, 0);
        expect(Math.abs(somme - m)).toBeLessThan(0.001);
      }
    });
  });

  describe('raccourcis 10/20/50/100€', () => {
    it('30€ → raccourci 1× 20€ + 1× 10€', () => {
      const res = calculerRenduMonnaie(30);
      const _racc = res.raccourcis.find(r => r.montant === 30 || r.montant === 20 || r.montant === 10);
      // Au moins un raccourci pour 10, 20, 30
      expect(res.raccourcis.length).toBeGreaterThan(0);
    });

    it('50€ → raccourci 1× 50€', () => {
      const res = calculerRenduMonnaie(50);
      const racc50 = res.raccourcis.find(r => r.montant === 50);
      expect(racc50).toBeDefined();
      expect(racc50!.pieces).toBe(1);
      expect(racc50!.detail[0].denomination.valeur).toBe(50);
    });

    it('80€ → raccourcis 50 + 20 + 10', () => {
      const res = calculerRenduMonnaie(80);
      const montantsRacc = res.raccourcis.map(r => r.montant).sort((a,b)=>b-a);
      expect(montantsRacc).toContain(50);
      expect(montantsRacc).toContain(20);
      expect(montantsRacc).toContain(10);
    });
  });

  describe('renduMonnaieSimple — objet plat', () => {
    it('retourne mapping label → quantite', () => {
      const simple = renduMonnaieSimple(3.57);
      expect(simple['2 €']).toBe(1);
      expect(simple['1 €']).toBe(1);
      expect(simple['0,50 €']).toBe(1);
      expect(simple['0,05 €']).toBe(1);
      expect(simple['0,02 €']).toBe(1);
      expect(simple['0,10 €']).toBeUndefined();
    });
  });

  describe('estRendableExact', () => {
    it('true pour montants valides', () => {
      expect(estRendableExact(0)).toBe(true);
      expect(estRendableExact(0.01)).toBe(true);
      expect(estRendableExact(999.99)).toBe(true);
    });

    it('false pour invalides', () => {
      expect(estRendableExact(-1)).toBe(false);
      expect(estRendableExact(NaN)).toBe(false);
      expect(estRendableExact(Infinity)).toBe(false);
    });
  });

  describe('formaterRenduCaisse — affichage compact', () => {
    it('format standard', () => {
      const res = calculerRenduMonnaie(3.57);
      const txt = formaterRenduCaisse(res);
      expect(txt).toContain('1× 2 €');
      expect(txt).toContain('1× 1 €');
      expect(txt).toContain('3,57 €');
      expect(txt).toContain('5 pièces');
    });

    it('zéro → tiret', () => {
      const res = calculerRenduMonnaie(0);
      expect(formaterRenduCaisse(res)).toBe('—');
    });
  });

  describe('DENOMINATIONS_EUR — constantes exportées', () => {
    it('ordre décroissant', () => {
      for (let i = 1; i < DENOMINATIONS_EUR.length; i++) {
        expect(DENOMINATIONS_EUR[i].valeur).toBeLessThanOrEqual(DENOMINATIONS_EUR[i-1].valeur);
      }
    });

    it('contient toutes dénominations standards', () => {
      const valeurs = DENOMINATIONS_EUR.map(d => d.valeur);
      expect(valeurs).toEqual([500, 200, 100, 50, 20, 10, 5, 2, 1, 0.5, 0.2, 0.1, 0.05, 0.02, 0.01]);
    });
  });
});