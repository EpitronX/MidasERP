import { describe, it, expect } from 'vitest';
import { 
  evaluerPauseSync, 
  calculerPoidsPage, 
  estimerPoidsDepuisPerformance,
  genererRapportGreenIT,
  estPageLourde,
  SEUIL_PAGE_LOURDE_KO
} from './green-it';

describe('green-it — éco-conception : pause sync & métriques poids', () => {
  describe('evaluerPauseSync — décision pause synchronisation', () => {
    it('onglet visible, page légère → pas de pause', () => {
      const res = evaluerPauseSync(true, 50);
      expect(res.pauseSyncRecommandee).toBe(false);
      expect(res.ongletVisible).toBe(true);
      expect(res.poidsPageKo).toBe(50);
    });

    it('onglet masqué, pauseSyncSiMasque=true (défaut) → pause', () => {
      const res = evaluerPauseSync(false, 50);
      expect(res.pauseSyncRecommandee).toBe(true);
      expect(res.raisonPause).toContain('Onglet masqué');
    });

    it('onglet masqué, pauseSyncSiMasque=false → pas de pause (si page légère)', () => {
      const res = evaluerPauseSync(false, 50, { pauseSyncSiMasque: false });
      expect(res.pauseSyncRecommandee).toBe(false);
    });

    it('page lourde (> 150 Ko défaut) → pause même si visible', () => {
      const res = evaluerPauseSync(true, 200);
      expect(res.pauseSyncRecommandee).toBe(true);
      expect(res.raisonPause).toContain('Poids page 200 Ko > seuil 150 Ko');
    });

    it('page lourde + onglet masqué → pause, raisons combinées', () => {
      const res = evaluerPauseSync(false, 300);
      expect(res.pauseSyncRecommandee).toBe(true);
      expect(res.raisonPause).toContain('Onglet masqué');
      expect(res.raisonPause).toContain('Poids page 300 Ko');
    });

    it('seuil personnalisé', () => {
      const res1 = evaluerPauseSync(true, 100, { seuilPoidsPageKo: 50 });
      expect(res1.pauseSyncRecommandee).toBe(true); // 100 > 50
      
      const res2 = evaluerPauseSync(true, 100, { seuilPoidsPageKo: 200 });
      expect(res2.pauseSyncRecommandee).toBe(false); // 100 < 200
    });

    it('retourne métriques complètes', () => {
      const res = evaluerPauseSync(false, 200);
      expect(res.seuilPoidsKo).toBe(150);
      expect(typeof res.raisonPause).toBe('string');
    });
  });

  describe('calculerPoidsPage — somme ressources en Ko', () => {
    it('tableau vide → 0 Ko', () => {
      expect(calculerPoidsPage([])).toBe(0);
    });

    it('somme simple', () => {
      // 1024 + 2048 + 512 = 3584 octets = 3.5 Ko → 4 Ko arrondi
      expect(calculerPoidsPage([1024, 2048, 512])).toBe(4);
    });

    it('ignore valeurs négatives/nulles', () => {
      expect(calculerPoidsPage([1024, -500, 0, 2048])).toBe(3); // 3072 / 1024 = 3
    });

    it('gros fichiers', () => {
      // 150 Ko = 153600 octets
      expect(calculerPoidsPage([153600])).toBe(150);
    });
  });

  describe('estimerPoidsDepuisPerformance — PerformanceResourceTiming', () => {
    it('tableau vide → 0', () => {
      expect(estimerPoidsDepuisPerformance([])).toBe(0);
    });

    it('utilise transferSize en priorité', () => {
      const entries = [
        { transferSize: 1024, encodedBodySize: 500, decodedBodySize: 2000 } as PerformanceResourceTiming,
        { transferSize: 2048, encodedBodySize: 1000, decodedBodySize: 3000 } as PerformanceResourceTiming,
      ];
      // 1024 + 2048 = 3072 octets = 3 Ko
      expect(estimerPoidsDepuisPerformance(entries)).toBe(3);
    });

    it('fallback encodedBodySize si transferSize = 0 (cache)', () => {
      const entries = [
        { transferSize: 0, encodedBodySize: 1024, decodedBodySize: 2000 } as PerformanceResourceTiming,
      ];
      expect(estimerPoidsDepuisPerformance(entries)).toBe(1);
    });

    it('fallback decodedBodySize si les deux précédents = 0', () => {
      const entries = [
        { transferSize: 0, encodedBodySize: 0, decodedBodySize: 2048 } as PerformanceResourceTiming,
      ];
      expect(estimerPoidsDepuisPerformance(entries)).toBe(2);
    });

    it('ignore entrées sans tailles', () => {
      const entries = [
        { transferSize: 0, encodedBodySize: 0, decodedBodySize: 0 } as PerformanceResourceTiming,
        { transferSize: 1024, encodedBodySize: 0, decodedBodySize: 0 } as PerformanceResourceTiming,
      ];
      expect(estimerPoidsDepuisPerformance(entries)).toBe(1);
    });
  });

  describe('genererRapportGreenIT — formatage lisible', () => {
    it('format standard', () => {
      const rapport = genererRapportGreenIT({
        ongletVisible: true,
        poidsPageKo: 100,
        seuilPoidsKo: 150,
        pauseSyncRecommandee: false,
      });
      expect(rapport).toContain('Visible');
      expect(rapport).toContain('100 Ko');
      expect(rapport).toContain('NON');
    });

    it('avec raison pause', () => {
      const rapport = genererRapportGreenIT({
        ongletVisible: false,
        poidsPageKo: 200,
        seuilPoidsKo: 150,
        pauseSyncRecommandee: true,
        raisonPause: 'Onglet masqué ; Poids page 200 Ko > seuil 150 Ko',
      });
      expect(rapport).toContain('Masqué');
      expect(rapport).toContain('OUI');
      expect(rapport).toContain('Onglet masqué');
    });
  });

  describe('estPageLourde & SEUIL_PAGE_LOURDE_KO', () => {
    it('seuil par défaut 150 Ko', () => {
      expect(SEUIL_PAGE_LOURDE_KO).toBe(150);
    });

    it('true si > seuil', () => {
      expect(estPageLourde(151)).toBe(true);
      expect(estPageLourde(300)).toBe(true);
    });

    it('false si <= seuil', () => {
      expect(estPageLourde(150)).toBe(false);
      expect(estPageLourde(100)).toBe(false);
    });

    it('seuil personnalisé', () => {
      expect(estPageLourde(100, 50)).toBe(true);
      expect(estPageLourde(100, 200)).toBe(false);
    });
  });
});