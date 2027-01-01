import { describe, it, expect } from 'vitest';
import { normaliserTelephoneFR, estTelephoneFRValide, getTypeTelephoneFR } from './telephone-fr';

describe('telephone-fr — normalisation et validation téléphone France', () => {
  describe('normaliserTelephoneFR — formats valides', () => {
    it('format national avec espaces: 06 12 34 56 78', () => {
      const res = normaliserTelephoneFR('06 12 34 56 78');
      expect(res.valide).toBe(true);
      expect(res.e164).toBe('+33612345678');
      expect(res.national).toBe('06 12 34 56 78');
      expect(res.international).toBe('+33 6 12 34 56 78');
      expect(res.brut).toBe('33612345678');
    });

    it('format national compact: 0612345678', () => {
      const res = normaliserTelephoneFR('0612345678');
      expect(res.valide).toBe(true);
      expect(res.e164).toBe('+33612345678');
    });

    it('format international avec espaces: +33 6 12 34 56 78', () => {
      const res = normaliserTelephoneFR('+33 6 12 34 56 78');
      expect(res.valide).toBe(true);
      expect(res.e164).toBe('+33612345678');
    });

    it('format international compact: +33612345678', () => {
      const res = normaliserTelephoneFR('+33612345678');
      expect(res.valide).toBe(true);
      expect(res.e164).toBe('+33612345678');
    });

    it('format sans + mais avec 33: 33612345678', () => {
      const res = normaliserTelephoneFR('33612345678');
      expect(res.valide).toBe(true);
      expect(res.e164).toBe('+33612345678');
    });

    it('fixe géographique Paris: 01 23 45 67 89', () => {
      const res = normaliserTelephoneFR('01 23 45 67 89');
      expect(res.valide).toBe(true);
      expect(res.e164).toBe('+33123456789');
      expect(getTypeTelephoneFR('01 23 45 67 89')).toBe('fixe');
    });

    it('fixe géographique province: 04 56 78 90 12', () => {
      const res = normaliserTelephoneFR('04 56 78 90 12');
      expect(res.valide).toBe(true);
      expect(getTypeTelephoneFR('04 56 78 90 12')).toBe('fixe');
    });

    it('mobile 07: 07 12 34 56 78', () => {
      const res = normaliserTelephoneFR('07 12 34 56 78');
      expect(res.valide).toBe(true);
      expect(getTypeTelephoneFR('07 12 34 56 78')).toBe('mobile');
    });
  });

  describe('normaliserTelephoneFR — formats invalides', () => {
    it('entrée vide', () => {
      const res = normaliserTelephoneFR('');
      expect(res.valide).toBe(false);
      expect(res.erreur).toBe('Entrée vide');
    });

    it('entrée null/undefined (via string vide)', () => {
      const res = normaliserTelephoneFR('   ');
      expect(res.valide).toBe(false);
      expect(res.erreur).toBe('Entrée vide');
    });

    it('trop court: 061234567', () => {
      const res = normaliserTelephoneFR('061234567');
      expect(res.valide).toBe(false);
    });

    it('trop long: 06123456789', () => {
      const res = normaliserTelephoneFR('06123456789');
      expect(res.valide).toBe(false);
    });

    it('indicatif invalide 00: 00 12 34 56 78', () => {
      const res = normaliserTelephoneFR('00 12 34 56 78');
      expect(res.valide).toBe(false);
    });

    it('indicatif invalide 08 (spécial): 08 12 34 56 78', () => {
      const res = normaliserTelephoneFR('08 12 34 56 78');
      expect(res.valide).toBe(false);
    });

    it('indicatif invalide 09 (VoIP): 09 12 34 56 78', () => {
      const res = normaliserTelephoneFR('09 12 34 56 78');
      expect(res.valide).toBe(false);
    });

    it('lettres mélangées: 06 12 AB 56 78', () => {
      const res = normaliserTelephoneFR('06 12 AB 56 78');
      expect(res.valide).toBe(false);
    });

    it('format international indicatif étranger: +1 555 123 4567', () => {
      const res = normaliserTelephoneFR('+1 555 123 4567');
      expect(res.valide).toBe(false);
    });

    it('format E.164 FR mais indicatif invalide: +33 0 12 34 56 78', () => {
      const res = normaliserTelephoneFR('+33 0 12 34 56 78');
      expect(res.valide).toBe(false);
    });
  });

  describe('estTelephoneFRValide — raccourci booléen', () => {
    it('true pour valide', () => {
      expect(estTelephoneFRValide('06 12 34 56 78')).toBe(true);
      expect(estTelephoneFRValide('+33612345678')).toBe(true);
    });

    it('false pour invalide', () => {
      expect(estTelephoneFRValide('')).toBe(false);
      expect(estTelephoneFRValide('061234567')).toBe(false);
      expect(estTelephoneFRValide('+15551234567')).toBe(false);
    });
  });

  describe('getTypeTelephoneFR — détection mobile/fixe', () => {
    it('mobile pour 06/07', () => {
      expect(getTypeTelephoneFR('06 12 34 56 78')).toBe('mobile');
      expect(getTypeTelephoneFR('07 12 34 56 78')).toBe('mobile');
      expect(getTypeTelephoneFR('+33612345678')).toBe('mobile');
      expect(getTypeTelephoneFR('+33712345678')).toBe('mobile');
    });

    it('fixe pour 01-05, 08, 09', () => {
      expect(getTypeTelephoneFR('01 23 45 67 89')).toBe('fixe');
      expect(getTypeTelephoneFR('02 34 56 78 90')).toBe('fixe');
      expect(getTypeTelephoneFR('03 45 67 89 01')).toBe('fixe');
      expect(getTypeTelephoneFR('04 56 78 90 12')).toBe('fixe');
      expect(getTypeTelephoneFR('05 67 89 01 23')).toBe('fixe');
      expect(getTypeTelephoneFR('+33123456789')).toBe('fixe');
    });

    it('null pour invalide', () => {
      expect(getTypeTelephoneFR('')).toBeNull();
      expect(getTypeTelephoneFR('061234567')).toBeNull();
      expect(getTypeTelephoneFR('+15551234567')).toBeNull();
    });
  });
});
