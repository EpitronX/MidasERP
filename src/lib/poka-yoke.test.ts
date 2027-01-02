import { describe, it, expect } from 'vitest';
import { 
  verifierSeuil5x, 
  verifierDestinatairesMasse, 
  verifierClotureNonLettres,
  verifierTousPokaYoke,
  aAlerteCritique,
  aUneAlerte
} from './poka-yoke';

describe('poka-yoke — détecteurs anti-erreur contextuels', () => {
  describe('verifierSeuil5x — montant 5× la moyenne', () => {
    it('null si pas de données', () => {
      expect(verifierSeuil5x({})).toBeNull();
      expect(verifierSeuil5x({ montant: 100 })).toBeNull();
      expect(verifierSeuil5x({ montantMoyenReference: 100 })).toBeNull();
    });

    it('null si référence <= 0', () => {
      expect(verifierSeuil5x({ montant: 1000, montantMoyenReference: 0 })).toBeNull();
      expect(verifierSeuil5x({ montant: 1000, montantMoyenReference: -10 })).toBeNull();
    });

    it('null si ratio < 5', () => {
      expect(verifierSeuil5x({ montant: 400, montantMoyenReference: 100 })).toBeNull(); // 4x
      expect(verifierSeuil5x({ montant: 499, montantMoyenReference: 100 })).toBeNull(); // 4.99x
    });

    it('attention si ratio >= 5 et < 10', () => {
      const alerte = verifierSeuil5x({ montant: 500, montantMoyenReference: 100 });
      expect(alerte).not.toBeNull();
      expect(alerte!.code).toBe('POKA_5X_MONTANT');
      expect(alerte!.severite).toBe('attention');
      expect(alerte!.contexte.ratio).toBe(5);
    });

    it('critique si ratio >= 10', () => {
      const alerte = verifierSeuil5x({ montant: 1000, montantMoyenReference: 100 });
      expect(alerte).not.toBeNull();
      expect(alerte!.severite).toBe('critique');
      expect(alerte!.contexte.ratio).toBe(10);
    });

    it('message contient les valeurs', () => {
      const alerte = verifierSeuil5x({ montant: 750, montantMoyenReference: 100 });
      expect(alerte!.message).toContain('7.5');
      expect(alerte!.message).toContain('100');
    });
  });

  describe('verifierDestinatairesMasse — diffusion > 50', () => {
    it('null si pas de données', () => {
      expect(verifierDestinatairesMasse({})).toBeNull();
      expect(verifierDestinatairesMasse({ nbDestinataires: undefined })).toBeNull();
    });

    it('null si <= 50', () => {
      expect(verifierDestinatairesMasse({ nbDestinataires: 50 })).toBeNull();
      expect(verifierDestinatairesMasse({ nbDestinataires: 10 })).toBeNull();
    });

    it('attention si 51-200', () => {
      const alerte = verifierDestinatairesMasse({ nbDestinataires: 100 });
      expect(alerte).not.toBeNull();
      expect(alerte!.code).toBe('POKA_DESTINATAIRES_MASSE');
      expect(alerte!.severite).toBe('attention');
    });

    it('critique si > 200', () => {
      const alerte = verifierDestinatairesMasse({ nbDestinataires: 500 });
      expect(alerte).not.toBeNull();
      expect(alerte!.severite).toBe('critique');
    });
  });

  describe('verifierClotureNonLettres — lignes non lettrées', () => {
    it('null si pas de lignes non lettrées', () => {
      expect(verifierClotureNonLettres({ lignesNonLettrees: 0 })).toBeNull();
      expect(verifierClotureNonLettres({ aDesLignesNonLettrees: false })).toBeNull();
      expect(verifierClotureNonLettres({})).toBeNull();
    });

    it('attention si lignesNonLettrees > 0', () => {
      const alerte = verifierClotureNonLettres({ lignesNonLettrees: 3 });
      expect(alerte).not.toBeNull();
      expect(alerte!.code).toBe('POKA_CLOTURE_NON_LETTREES');
      expect(alerte!.severite).toBe('attention');
      expect(alerte!.message).toContain('3');
    });

    it('attention si aDesLignesNonLettrees = true', () => {
      const alerte = verifierClotureNonLettres({ aDesLignesNonLettrees: true });
      expect(alerte).not.toBeNull();
      expect(alerte!.message).toContain('inconnu');
    });
  });

  describe('verifierTousPokaYoke — agrégation', () => {
    it('retourne tableau vide si aucune alerte', () => {
      const alertes = verifierTousPokaYoke({ montant: 100, montantMoyenReference: 100, nbDestinataires: 10 });
      expect(alertes).toEqual([]);
    });

    it('retourne toutes les alertes déclenchées', () => {
      const alertes = verifierTousPokaYoke({
        montant: 1000,
        montantMoyenReference: 100, // 10x → critique
        nbDestinataires: 100,        // > 50 → attention
        lignesNonLettrees: 2,        // → attention
      });
      expect(alertes.length).toBe(3);
    });

    it('trie par sévérité : critique en premier', () => {
      const alertes = verifierTousPokaYoke({
        montant: 1000,
        montantMoyenReference: 100, // critique
        nbDestinataires: 100,        // attention
      });
      expect(alertes[0].severite).toBe('critique');
      expect(alertes[1].severite).toBe('attention');
    });
  });

  describe('raccourcis booléens', () => {
    it('aAlerteCritique — true si critique', () => {
      expect(aAlerteCritique({ montant: 1000, montantMoyenReference: 100 })).toBe(true);
      expect(aAlerteCritique({ nbDestinataires: 100 })).toBe(false);
    });

    it('aUneAlerte — true si au moins une', () => {
      expect(aUneAlerte({ montant: 1000, montantMoyenReference: 100 })).toBe(true);
      expect(aUneAlerte({ nbDestinataires: 100 })).toBe(true);
      expect(aUneAlerte({})).toBe(false);
    });
  });
});