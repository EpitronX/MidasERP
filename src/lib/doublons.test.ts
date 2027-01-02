import { describe, it, expect } from 'vitest';
import {
  distanceLevenshtein,
  detecterDoublon,
  detecterTousDoublons,
  detecterDoublonEmail,
  detecterDoublonNom,
} from './doublons';

describe('doublons — détection par distance de Levenshtein', () => {
  describe('distanceLevenshtein — calcul de base', () => {
    it('identiques → distance 0', () => {
      expect(distanceLevenshtein('hello', 'hello')).toBe(0);
      expect(distanceLevenshtein('', '')).toBe(0);
    });

    it('chaîne vide vs non vide', () => {
      expect(distanceLevenshtein('', 'abc')).toBe(3);
      expect(distanceLevenshtein('abc', '')).toBe(3);
    });

    it('une substitution', () => {
      expect(distanceLevenshtein('chat', 'chats')).toBe(1); // insertion
      expect(distanceLevenshtein('chat', 'chot')).toBe(1);  // substitution
      expect(distanceLevenshtein('chat', 'hat')).toBe(1);   // suppression
    });

    it('cas classiques', () => {
      expect(distanceLevenshtein('kitten', 'sitting')).toBe(3);
      expect(distanceLevenshtein('saturday', 'sunday')).toBe(3);
      expect(distanceLevenshtein('flaw', 'lawn')).toBe(2);
    });

    it('sensible à la casse (normalisation faite en amont)', () => {
      expect(distanceLevenshtein('Hello', 'hello')).toBe(1);
    });
  });

  describe('detecterDoublon — détection simple', () => {
    it('détecte un doublon exact (distance 0)', () => {
      const res = detecterDoublon('dupont', ['martin', 'dupont', 'durand']);
      expect(res.estDoublon).toBe(true);
      if (res.estDoublon) {
        expect(res.distance).toBe(0);
        expect(res.existant).toBe('dupont');
      }
    });

    it('détecte un doublon proche (distance <= seuil)', () => {
      const res = detecterDoublon('dupond', ['martin', 'dupont', 'durand'], 2);
      expect(res.estDoublon).toBe(true);
      if (res.estDoublon) {
        expect(res.distance).toBeLessThanOrEqual(2);
        expect(res.existant).toBe('dupont');
      }
    });

    it('ne détecte pas si distance > seuil', () => {
      const res = detecterDoublon('martinez', ['dupont', 'durand'], 2);
      expect(res.estDoublon).toBe(false);
    });

    it('respecte le seuil personnalisé', () => {
      // "dupont" vs "dupond" = distance 1 (t->d)
      expect(detecterDoublon('dupond', ['dupont'], 0).estDoublon).toBe(false);
      expect(detecterDoublon('dupond', ['dupont'], 1).estDoublon).toBe(true);
    });

    it('normalise casse et espaces', () => {
      const res = detecterDoublon('  Jean   DUPONT  ', ['jean dupont'], 0);
      expect(res.estDoublon).toBe(true);
      if (res.estDoublon) expect(res.distance).toBe(0);
    });

    it('retourne false pour candidat vide', () => {
      expect(detecterDoublon('', ['dupont']).estDoublon).toBe(false);
      expect(detecterDoublon('   ', ['dupont']).estDoublon).toBe(false);
    });

    it('ignore les existants vides', () => {
      const res = detecterDoublon('dupont', ['', '  ', 'durand']);
      expect(res.estDoublon).toBe(false);
    });
  });

  describe('detecterTousDoublons — tous les matchs', () => {
    it('retourne tous les doublons triés par distance', () => {
      const res = detecterTousDoublons('dupont', ['dupond', 'dupon', 'martin', 'dupont'], 2);
      expect(res.length).toBe(3); // dupont(0), dupond(1), dupon(1)
      expect(res[0].distance).toBe(0);
      expect(res[0].existant).toBe('dupont');
      // les deux autres à distance 1
      expect(res[1].distance).toBe(1);
      expect(res[2].distance).toBe(1);
    });

    it('retourne tableau vide si aucun doublon', () => {
      const res = detecterTousDoublons('xyz', ['abc', 'def'], 1);
      expect(res).toEqual([]);
    });
  });

  describe('detecterDoublonEmail — comparaison partie locale', () => {
    it('détecte doublon même domaine différent', () => {
      const res = detecterDoublonEmail('john.doe@gmail.com', ['john.doe@yahoo.fr'], 0);
      expect(res.estDoublon).toBe(true);
    });

    it('détecte typo dans la partie locale', () => {
      const res = detecterDoublonEmail('john.doe@gmail.com', ['john.doe@gmail.com', 'jhon.doe@other.com'], 1);
      expect(res.estDoublon).toBe(true);
      if (res.estDoublon) expect(res.distance).toBeLessThanOrEqual(1);
    });

    it('ne détecte pas si partie locale très différente', () => {
      const res = detecterDoublonEmail('alice@gmail.com', ['bob@gmail.com'], 1);
      expect(res.estDoublon).toBe(false);
    });

    it('gère email sans @', () => {
      const res = detecterDoublonEmail('invalide', ['autre@domaine.com']);
      // "invalide" vs "autre" = distance élevée
      expect(res.estDoublon).toBe(false);
    });
  });

  describe('detecterDoublonNom — comparaison nom/prénom normalisée', () => {
    it('détecte doublon exact', () => {
      const res = detecterDoublonNom('Jean Dupont', ['Marie Martin', 'Jean Dupont']);
      expect(res.estDoublon).toBe(true);
      if (res.estDoublon) expect(res.distance).toBe(0);
    });

    it('détecte inversion prénom/nom (même tokens triés)', () => {
      const res = detecterDoublonNom('Jean Dupont', ['Dupont Jean'], 0);
      expect(res.estDoublon).toBe(true);
      if (res.estDoublon) expect(res.distance).toBe(0);
    });

    it('détecte typo dans le nom', () => {
      const res = detecterDoublonNom('Jean Dupond', ['Jean Dupont'], 2);
      expect(res.estDoublon).toBe(true);
      if (res.estDoublon) expect(res.distance).toBeLessThanOrEqual(2);
    });

    it('normalise casse et espaces multiples', () => {
      const res = detecterDoublonNom('  JEAN   dupont  ', ['jean dupont'], 0);
      expect(res.estDoublon).toBe(true);
    });

    it('ne détecte pas noms différents', () => {
      const res = detecterDoublonNom('Alice Martin', ['Bob Durand'], 2);
      expect(res.estDoublon).toBe(false);
    });
  });
});
