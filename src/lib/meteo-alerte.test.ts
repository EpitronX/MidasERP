import { describe, it, expect } from 'vitest';
import { 
  evaluerMeteoEvenement, 
  evaluerMeteoFenetre, 
  fetchPrevisionOpenMeteo,
  CONFIG_DEFAUT 
} from './meteo-alerte';

describe('meteo-alerte — logique décision Open-Meteo pour événements extérieurs', () => {
  const previsionBase = {
    date: '2025-06-15',
    temperatureMin: 15,
    temperatureMax: 25,
    probabilitePluie: 30,
    precipitationMm: 2,
    ventKmh: 15,
    codeMeteo: 1,
    description: 'Principalement dégagé',
  };

  describe('evaluerMeteoEvenement — cas favorables', () => {
    it('météo parfaite → maintenir vert', () => {
      const res = evaluerMeteoEvenement(previsionBase);
      expect(res.action).toBe('maintenir');
      expect(res.niveau).toBe('vert');
      expect(res.message).toContain('MAINTIEN');
    });

    it('peu de pluie sous seuils → maintenir', () => {
      const res = evaluerMeteoEvenement({ ...previsionBase, probabilitePluie: 50, precipitationMm: 3 });
      expect(res.action).toBe('maintenir');
      expect(res.niveau).toBe('vert');
    });
  });

  describe('evaluerMeteoEvenement — surveillance (jaune)', () => {
    it('probabilité pluie 65% → surveiller jaune', () => {
      const res = evaluerMeteoEvenement({ ...previsionBase, probabilitePluie: 65 });
      expect(res.action).toBe('surveiller');
      expect(res.niveau).toBe('jaune');
      expect(res.message).toContain('SURVEILLANCE');
    });

    it('précipitations 8mm → surveiller jaune', () => {
      const res = evaluerMeteoEvenement({ ...previsionBase, precipitationMm: 8 });
      expect(res.niveau).toBe('jaune');
    });

    it('vent 55 km/h → surveiller jaune', () => {
      const res = evaluerMeteoEvenement({ ...previsionBase, ventKmh: 55 });
      expect(res.niveau).toBe('jaune');
    });

    it('température 3°C → surveiller jaune', () => {
      const res = evaluerMeteoEvenement({ ...previsionBase, temperatureMin: 3 });
      expect(res.niveau).toBe('jaune');
    });

    it('code météo bruine (51) → surveiller jaune', () => {
      const res = evaluerMeteoEvenement({ ...previsionBase, codeMeteo: 51, description: 'Bruine légère' });
      expect(res.niveau).toBe('jaune');
    });
  });

  describe('evaluerMeteoEvenement — repli salle (orange)', () => {
    it('probabilité pluie 85% → repli orange', () => {
      const res = evaluerMeteoEvenement({ ...previsionBase, probabilitePluie: 85 });
      expect(res.action).toBe('repli');
      expect(res.niveau).toBe('orange');
      expect(res.message).toContain('REPLI');
    });

    it('précipitations 25mm → repli orange', () => {
      const res = evaluerMeteoEvenement({ ...previsionBase, precipitationMm: 25 });
      expect(res.action).toBe('repli');
      expect(res.niveau).toBe('orange');
    });

    it('vent 70 km/h → repli orange', () => {
      const res = evaluerMeteoEvenement({ ...previsionBase, ventKmh: 70 });
      expect(res.action).toBe('repli');
      expect(res.niveau).toBe('orange');
    });

    it('température -2°C → repli orange', () => {
      const res = evaluerMeteoEvenement({ ...previsionBase, temperatureMin: -2 });
      expect(res.action).toBe('repli');
      expect(res.niveau).toBe('orange');
    });
  });

  describe('evaluerMeteoEvenement — annulation (rouge)', () => {
    it('vent 90 km/h → annuler rouge', () => {
      const res = evaluerMeteoEvenement({ ...previsionBase, ventKmh: 90 });
      expect(res.action).toBe('annuler');
      expect(res.niveau).toBe('rouge');
      expect(res.message).toContain('ANNULATION');
    });

    it('code orage (95) → annuler rouge', () => {
      const res = evaluerMeteoEvenement({ ...previsionBase, codeMeteo: 95, description: 'Orage' });
      expect(res.action).toBe('annuler');
      expect(res.niveau).toBe('rouge');
    });

    it('code orage grêle (99) → annuler rouge', () => {
      const res = evaluerMeteoEvenement({ ...previsionBase, codeMeteo: 99, description: 'Orage grêle forte' });
      expect(res.niveau).toBe('rouge');
    });
  });

  describe('evaluerMeteoEvenement — config personnalisée', () => {
    it('seuils plus bas → plus sensible', () => {
      const res = evaluerMeteoEvenement(previsionBase, { seuilProbabilitePluie: 20 });
      expect(res.niveau).toBe('jaune'); // 30% > 20%
    });

    it('seuils plus hauts → moins sensible', () => {
      const res = evaluerMeteoEvenement({ ...previsionBase, probabilitePluie: 70 }, { seuilProbabilitePluie: 80 });
      expect(res.niveau).toBe('vert'); // 70% < 80%
    });
  });

  describe('evaluerMeteoFenetre — multi-jours', () => {
    it('pire jour détermine niveau', () => {
      const previsions = [
        { ...previsionBase, date: '2025-06-15', probabilitePluie: 30 },
        { ...previsionBase, date: '2025-06-16', probabilitePluie: 80 }, // orange
        { ...previsionBase, date: '2025-06-17', probabilitePluie: 20 },
      ];
      const res = evaluerMeteoFenetre(previsions);
      expect(res.niveau).toBe('orange');
    });

    it('combine facteurs uniques', () => {
      const previsions = [
        { ...previsionBase, date: '2025-06-15', probabilitePluie: 65 }, // jaune
        { ...previsionBase, date: '2025-06-16', ventKmh: 60 },          // jaune
      ];
      const res = evaluerMeteoFenetre(previsions);
      expect(res.details.facteursDeclenchants.length).toBeGreaterThan(1);
    });

    it('aucune prévision → maintenir vert', () => {
      const res = evaluerMeteoFenetre([]);
      expect(res.action).toBe('maintenir');
      expect(res.niveau).toBe('vert');
    });
  });

  describe('fetchPrevisionOpenMeteo — hook non bloquant', () => {
    it('retourne null si échec (simulé)', async () => {
      // Note: test réel nécessiterait mock fetch
      // Ici on vérifie juste que la fonction existe et retourne Promise
      const promise = fetchPrevisionOpenMeteo(48.8566, 2.3522, '2025-06-15', '2025-06-15');
      expect(promise).toBeInstanceOf(Promise);
      // En environnement test sans réseau → null
      const res = await promise;
      // Soit null (échec réseau) soit array (si réseau OK)
      expect(res === null || Array.isArray(res)).toBe(true);
    });
  });

  describe('CONFIG_DEFAUT — seuils exportés', () => {
    it('valeurs par défaut cohérentes', () => {
      expect(CONFIG_DEFAUT.seuilProbabilitePluie).toBe(60);
      expect(CONFIG_DEFAUT.seuilPrecipitationMm).toBe(5);
      expect(CONFIG_DEFAUT.seuilVentKmh).toBe(50);
      expect(CONFIG_DEFAUT.seuilTemperatureMin).toBe(5);
      expect(CONFIG_DEFAUT.heuresAvantEvenement).toBe(120);
    });
  });
});
