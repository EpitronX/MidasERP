import { describe, it, expect } from 'vitest';
import {
  creerHold,
  confirmerHold,
  libererHold,
  nettoyerHoldsExpir,
  getHoldsActifs,
  estHoldExpire,
  tempsRestantMinutes,
  siegeDisponible,
  trouverHoldActif,
  DUREE_DEFAUT_MINUTES
} from './seat-hold';

describe('seat-hold — réservation temporaire places (72h défaut)', () => {
  const maintenant = new Date('2025-06-15T10:00:00Z');
  const siegeId = 'A-12';

  describe('creerHold — création hold', () => {
    it('crée hold actif avec expiration 72h par défaut', () => {
      const hold = creerHold(siegeId, {}, undefined, maintenant);
      expect(hold.siegeId).toBe(siegeId);
      expect(hold.statut).toBe('actif');
      expect(hold.holdId).toMatch(/^hold_\d+_[a-z0-9]+$/);
      expect(hold.dateDebut).toBe('2025-06-15T10:00:00.000Z');
      // 72h = 4320 min
      const exp = new Date(hold.dateExpiration);
      expect(exp.getTime()).toBe(new Date('2025-06-18T10:00:00.000Z').getTime());
    });

    it('durée personnalisée', () => {
      const hold = creerHold(siegeId, { dureeMinutes: 60 }, undefined, maintenant); // 1h
      const exp = new Date(hold.dateExpiration);
      expect(exp.getTime()).toBe(new Date('2025-06-15T11:00:00.000Z').getTime());
    });

    it('inclut clientId et metadata', () => {
      const hold = creerHold(siegeId, {}, 'client-123', { source: 'web' }, maintenant);
      expect(hold.clientId).toBe('client-123');
      expect(hold.metadata?.source).toBe('web');
    });
  });

  describe('estHoldExpire — vérification expiration', () => {
    it('hold actif non expiré → false', () => {
      const hold = creerHold(siegeId, { dureeMinutes: 60 }, undefined, maintenant);
      expect(estHoldExpire(hold, new Date('2025-06-15T10:30:00Z'))).toBe(false);
    });

    it('hold expiré → true', () => {
      const hold = creerHold(siegeId, { dureeMinutes: 60 }, undefined, maintenant);
      expect(estHoldExpire(hold, new Date('2025-06-15T11:01:00Z'))).toBe(true);
    });

    it('hold confirmé → true (considéré expiré pour nettoyage)', () => {
      const hold = { ...creerHold(siegeId, {}, undefined, maintenant), statut: 'confirme' as const };
      expect(estHoldExpire(hold, maintenant)).toBe(true);
    });

    it('hold libéré → true', () => {
      const hold = { ...creerHold(siegeId, {}, undefined, maintenant), statut: 'libere' as const };
      expect(estHoldExpire(hold, maintenant)).toBe(true);
    });
  });

  describe('confirmerHold / libererHold — transitions', () => {
    it('confirme hold actif → confirme', () => {
      const hold = creerHold(siegeId, {}, undefined, maintenant);
      const confirme = confirmerHold(hold, maintenant);
      expect(confirme.statut).toBe('confirme');
      expect(confirme.holdId).toBe(hold.holdId);
    });

    it('erreur si hold pas actif', () => {
      const hold = { ...creerHold(siegeId, {}, undefined, maintenant), statut: 'expire' as const };
      expect(() => confirmerHold(hold, maintenant)).toThrow('Impossible de confirmer un hold expire');
    });

    it('erreur si hold expiré', () => {
      const hold = creerHold(siegeId, { dureeMinutes: 60 }, undefined, maintenant);
      expect(() => confirmerHold(hold, new Date('2025-06-15T11:01:00Z'))).toThrow('Hold expiré');
    });

    it('libère hold actif → libere', () => {
      const hold = creerHold(siegeId, {}, undefined, maintenant);
      const libere = libererHold(hold);
      expect(libere.statut).toBe('libere');
    });

    it('libère hold déjà libéré → inchangé', () => {
      const hold = { ...creerHold(siegeId, {}, undefined, maintenant), statut: 'libere' as const };
      const libere = libererHold(hold);
      expect(libere.statut).toBe('libere');
    });
  });

  describe('nettoyerHoldsExpir — passage expirés', () => {
    it('passe holds actifs expirés en expire', () => {
      const hold1 = creerHold('A-1', { dureeMinutes: 60 }, undefined, maintenant); // expire à 11h
      const hold2 = creerHold('A-2', { dureeMinutes: 120 }, undefined, maintenant); // expire à 12h
      const holds = [hold1, hold2];

      const nettoyes = nettoyerHoldsExpir(holds, new Date('2025-06-15T11:30:00Z'));
      expect(nettoyes[0].statut).toBe('expire');
      expect(nettoyes[1].statut).toBe('actif');
    });

    it('ne touche pas holds confirmés/libérés', () => {
      const holds = [
        { ...creerHold('A-1', {}, undefined, maintenant), statut: 'confirme' as const },
        { ...creerHold('A-2', {}, undefined, maintenant), statut: 'libere' as const },
      ];
      const nettoyes = nettoyerHoldsExpir(holds, new Date('2025-06-18T10:00:00Z'));
      expect(nettoyes[0].statut).toBe('confirme');
      expect(nettoyes[1].statut).toBe('libere');
    });
  });

  describe('getHoldsActifs — filtre', () => {
    it('retourne seulement actifs non expirés', () => {
      const holds = [
        creerHold('A-1', { dureeMinutes: 60 }, undefined, maintenant), // actif
        { ...creerHold('A-2', {}, undefined, maintenant), statut: 'expire' as const },
        { ...creerHold('A-3', {}, undefined, maintenant), statut: 'confirme' as const },
        { ...creerHold('A-4', {}, undefined, maintenant), statut: 'libere' as const },
      ];
      const actifs = getHoldsActifs(holds, maintenant);
      expect(actifs.length).toBe(1);
      expect(actifs[0].siegeId).toBe('A-1');
    });
  });

  describe('tempsRestantMinutes — temps restant', () => {
    it('calcule minutes restantes', () => {
      const hold = creerHold(siegeId, { dureeMinutes: 60 }, undefined, maintenant);
      expect(tempsRestantMinutes(hold, new Date('2025-06-15T10:30:00Z'))).toBe(30);
      expect(tempsRestantMinutes(hold, new Date('2025-06-15T11:00:00Z'))).toBe(0);
    });

    it('0 si pas actif', () => {
      expect(tempsRestantMinutes({ ...creerHold(siegeId, {}, undefined, maintenant), statut: 'expire' as const }, maintenant)).toBe(0);
    });
  });

  describe('siegeDisponible / trouverHoldActif', () => {
    it('disponible si pas de hold actif', () => {
      const holds = [{ ...creerHold('A-1', {}, undefined, maintenant), statut: 'expire' as const }];
      expect(siegeDisponible('A-2', holds, maintenant)).toBe(true);
    });

    it('non disponible si hold actif', () => {
      const holds = [creerHold('A-1', { dureeMinutes: 60 }, undefined, maintenant)];
      expect(siegeDisponible('A-1', holds, maintenant)).toBe(false);
    });

    it('trouve hold actif pour place', () => {
      const hold = creerHold('A-1', { dureeMinutes: 60 }, undefined, maintenant);
      const trouve = trouverHoldActif('A-1', [hold], maintenant);
      expect(trouve).not.toBeNull();
      expect(trouve!.holdId).toBe(hold.holdId);
    });

    it('null si pas de hold actif', () => {
      expect(trouverHoldActif('A-99', [], maintenant)).toBeNull();
    });
  });

  describe('DUREE_DEFAUT_MINUTES — constante', () => {
    it('72h = 4320 minutes', () => {
      expect(DUREE_DEFAUT_MINUTES).toBe(72 * 60);
    });
  });
});
