import { describe, it, expect } from 'vitest';
import { genererMonthlyWrapUp, getCartesWrapUp } from './monthly-wrapup';

describe('monthly-wrapup — récapitulatif mensuel 4 cartes', () => {
  const tresorerieBase = {
    mois: '2025-06',
    soldeDebut: 50000,
    soldeFin: 65000,
    totalEncaissements: 45000,
    totalDecaissements: 30000,
  };

  const evenementsBase = [
    { id: 'EVT1', titre: 'Concert Jazz', dateDebut: '2025-06-10', dateFin: '2025-06-10', billetsVendus: 180, capacite: 200, recettesBilletterie: 9000, recettesBuvette: 2700 },
    { id: 'EVT2', titre: 'Théâtre Comédie', dateDebut: '2025-06-15', dateFin: '2025-06-15', billetsVendus: 150, capacite: 150, recettesBilletterie: 7500, recettesBuvette: 1500 },
    { id: 'EVT3', titre: 'Conférence Tech', dateDebut: '2025-06-20', dateFin: '2025-06-20', billetsVendus: 50, capacite: 300, recettesBilletterie: 2500, recettesBuvette: 500 },
  ];

  const echeancesBase = [
    { id: 'ECH1', libelle: 'URSSAF Q2', date: '2025-07-15', montant: 15000, type: 'paiement' as const },
    { id: 'ECH2', libelle: 'Loyer juillet', date: '2025-07-01', montant: 3000, type: 'paiement' as const },
    { id: 'ECH3', libelle: 'Subvention région', date: '2025-07-30', montant: -10000, type: 'encaissement' as const },
  ];

  // Date de référence contrôlée : milieu du mois, avant les échéances de juillet 2025
  const nowTest = new Date('2025-06-15T12:00:00Z');

  describe('genererMonthlyWrapUp — structure complète', () => {
    it('retourne 4 cartes + métadonnées', () => {
      const wrap = genererMonthlyWrapUp('2025-06', tresorerieBase, evenementsBase, echeancesBase, nowTest);
      expect(wrap.mois).toBe('2025-06');
      expect(wrap.carteTresorerie).toBeDefined();
      expect(wrap.carteMeilleurEvent).toBeDefined();
      expect(wrap.carteTauxRemplissage).toBeDefined();
      expect(wrap.carteProchaineEcheance).toBeDefined();
      expect(wrap.genereLe).toBeDefined();
    });

    describe('Carte trésorerie', () => {
      it('calcule variation et tendance', () => {
        const wrap = genererMonthlyWrapUp('2025-06', tresorerieBase, evenementsBase, echeancesBase, nowTest);
        const c = wrap.carteTresorerie;
        expect(c.soldeDebut).toBe(50000);
        expect(c.soldeFin).toBe(65000);
        expect(c.variation).toBe(15000);
        expect(c.variationPourcent).toBe(30); // 15000/50000 * 100
        expect(c.tendance).toBe('hausse');
        expect(c.sparkline).toHaveLength(7);
        expect(c.sparkline[0]).toBe(50000);
        expect(c.sparkline[6]).toBe(65000);
      });

      it('tendance stable si variation < 100', () => {
        const tres = { ...tresorerieBase, soldeFin: 50050 };
        const wrap = genererMonthlyWrapUp('2025-06', tres, evenementsBase, echeancesBase, nowTest);
        expect(wrap.carteTresorerie.tendance).toBe('stable');
      });

      it('tendance baisse si variation < -100', () => {
        const tres = { ...tresorerieBase, soldeFin: 40000 };
        const wrap = genererMonthlyWrapUp('2025-06', tres, evenementsBase, echeancesBase, nowTest);
        expect(wrap.carteTresorerie.tendance).toBe('baisse');
      });
    });

    describe('Carte meilleur événement', () => {
      it('sélectionne événement aux recettes totales max', () => {
        const wrap = genererMonthlyWrapUp('2025-06', tresorerieBase, evenementsBase, echeancesBase, nowTest);
        const c = wrap.carteMeilleurEvent;
        expect(c.evenementId).toBe('EVT1'); // 9000+2700=11700 > 9000 > 3000
        expect(c.evenementTitre).toBe('Concert Jazz');
        expect(c.recettesTotales).toBe(11700);
        expect(c.billetsVendus).toBe(180);
        expect(c.tauxRemplissage).toBeCloseTo(0.9, 3); // 180/200
      });

      it('null si aucun événement', () => {
        const wrap = genererMonthlyWrapUp('2025-06', tresorerieBase, [], echeancesBase, nowTest);
        const c = wrap.carteMeilleurEvent;
        expect(c.evenementId).toBeNull();
        expect(c.evenementTitre).toBeNull();
        expect(c.recettesTotales).toBe(0);
      });
    });

    describe('Carte taux remplissage global', () => {
      it('calcule moyenne, médiane, complets, vides', () => {
        const wrap = genererMonthlyWrapUp('2025-06', tresorerieBase, evenementsBase, echeancesBase, nowTest);
        const c = wrap.carteTauxRemplissage;
        // taux: 0.9, 1.0, 0.1667
        expect(c.totalEvenements).toBe(3);
        expect(c.tauxMoyen).toBeCloseTo((0.9 + 1.0 + 0.1667) / 3, 2);
        expect(c.tauxMedian).toBeCloseTo(0.9, 2); // médiane de [0.1667, 0.9, 1.0]
        expect(c.evenementsComplets).toBe(1); // EVT2 à 100%
        expect(c.evenementsVides).toBe(0);
      });

      it('zéros si aucun événement', () => {
        const wrap = genererMonthlyWrapUp('2025-06', tresorerieBase, [], echeancesBase, nowTest);
        const c = wrap.carteTauxRemplissage;
        expect(c.totalEvenements).toBe(0);
        expect(c.tauxMoyen).toBe(0);
        expect(c.tauxMedian).toBe(0);
        expect(c.evenementsComplets).toBe(0);
        expect(c.evenementsVides).toBe(0);
      });
    });

    describe('Carte prochaine échéance', () => {
      it('sélectionne échéance la plus proche future', () => {
        const wrap = genererMonthlyWrapUp('2025-06', tresorerieBase, evenementsBase, echeancesBase, nowTest);
        const c = wrap.carteProchaineEcheance;
        expect(c.echeanceId).toBe('ECH2'); // 1er juillet
        expect(c.libelle).toBe('Loyer juillet');
        expect(c.date).toBe('2025-07-01');
        expect(c.montant).toBe(3000);
        expect(c.type).toBe('paiement');
      });

      it("urgence immediate si aujourd'hui ou passé", () => {
        const aujourdhui = new Date().toISOString().split('T')[0];
        const ech = [{ id: 'ECHX', libelle: "Aujourd'hui", date: aujourdhui, montant: 100, type: 'paiement' as const }];
        const wrap = genererMonthlyWrapUp('2025-06', tresorerieBase, evenementsBase, ech);
        expect(wrap.carteProchaineEcheance.urgence).toBe('immediate');
      });

      it('urgence proche si <= 7 jours', () => {
        const demain = new Date();
        demain.setDate(demain.getDate() + 3);
        const dateDemain = demain.toISOString().split('T')[0];
        const ech = [{ id: 'ECHX', libelle: 'Dans 3 jours', date: dateDemain, montant: 100, type: 'paiement' as const }];
        const wrap = genererMonthlyWrapUp('2025-06', tresorerieBase, evenementsBase, ech);
        expect(wrap.carteProchaineEcheance.urgence).toBe('proche');
      });

      it('null si aucune échéance future', () => {
        const passe = new Date();
        passe.setDate(passe.getDate() - 10);
        const datePasse = passe.toISOString().split('T')[0];
        const ech = [{ id: 'ECHX', libelle: 'Passé', date: datePasse, montant: 100, type: 'paiement' as const }];
        const wrap = genererMonthlyWrapUp('2025-06', tresorerieBase, evenementsBase, ech);
        expect(wrap.carteProchaineEcheance.echeanceId).toBeNull();
        expect(wrap.carteProchaineEcheance.urgence).toBe('aucune');
      });
    });
  });

  describe('getCartesWrapUp — version simplifiée', () => {
    it('retourne objet fusionné des 4 cartes', () => {
      const cartes = getCartesWrapUp('2025-06', tresorerieBase, evenementsBase, echeancesBase, nowTest);
      expect(cartes.soldeDebut).toBe(50000);
      expect(cartes.evenementId).toBe('EVT1');
      expect(cartes.tauxMoyen).toBeDefined();
      expect(cartes.echeanceId).toBe('ECH2');
    });
  });
});
