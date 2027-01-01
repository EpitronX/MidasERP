import { describe, it, expect } from 'vitest';
import { 
  evaluerModeSilencieux, 
  estModeSilencieuxActif, 
  genererConfigDepuisEvenements,
  formaterEtatSilencieux 
} from './mode-silencieux';

describe('mode-silencieux — bascule alertes sonores pendant événements', () => {
  const configBase = {
    fenetres: [
      { debut: '14:00', fin: '16:00' },           // tous les jours
      { debut: '20:00', fin: '22:30', joursSemaine: [5, 6] }, // ven/sam
    ],
    margeAvantMinutes: 15,
    margeApresMinutes: 15,
  };

  describe('evaluerModeSilencieux — fenêtres actives', () => {
    it('dans fenêtre 14:00-16:00 + marges → actif', () => {
      const maintenant = new Date(2025, 5, 15, 14, 30, 0); // dimanche
      const res = evaluerModeSilencieux(configBase, maintenant);
      expect(res.actif).toBe(true);
      expect(res.raison).toContain('14:00-16:00');
    });

    it('15 min avant début (13:45) → actif (marge)', () => {
      const maintenant = new Date(2025, 5, 15, 13, 45, 0);
      const res = evaluerModeSilencieux(configBase, maintenant);
      expect(res.actif).toBe(true);
    });

    it('15 min après fin (16:15) → actif (marge)', () => {
      const maintenant = new Date(2025, 5, 15, 16, 15, 0);
      const res = evaluerModeSilencieux(configBase, maintenant);
      expect(res.actif).toBe(true);
    });

    it('juste avant marge (13:44) → inactif', () => {
      const maintenant = new Date(2025, 5, 15, 13, 44, 0);
      const res = evaluerModeSilencieux(configBase, maintenant);
      expect(res.actif).toBe(false);
    });

    it('juste après marge (16:16) → inactif', () => {
      const maintenant = new Date(2025, 5, 15, 16, 16, 0);
      const res = evaluerModeSilencieux(configBase, maintenant);
      expect(res.actif).toBe(false);
    });

    it('fenêtre ven/sam seulement → actif ven, inactif dim', () => {
      const ven = new Date(2025, 5, 13, 21, 0, 0); // vendredi
      const dim = new Date(2025, 5, 15, 21, 0, 0); // dimanche
      expect(evaluerModeSilencieux(configBase, ven).actif).toBe(true);
      expect(evaluerModeSilencieux(configBase, dim).actif).toBe(false);
    });
  });

  describe('evaluerModeSilencieux — prochaine fenêtre', () => {
    it('retourne prochaine fenêtre future', () => {
      const maintenant = new Date(2025, 5, 15, 10, 0, 0); // dimanche matin
      const res = evaluerModeSilencieux(configBase, maintenant);
      expect(res.actif).toBe(false);
      expect(res.prochaineFenetre).not.toBeNull();
      expect(res.prochaineFenetre!.debut).toBe('14:00');
      expect(res.tempsAvantProchaineMinutes).toBeGreaterThan(0);
    });

    it('après dernière fenêtre aujourd\'hui → fenêtre demain', () => {
      const maintenant = new Date(2025, 5, 15, 17, 0, 0); // après 16:15
      const res = evaluerModeSilencieux(configBase, maintenant);
      expect(res.prochaineFenetre).not.toBeNull();
    });
  });

  describe('estModeSilencieuxActif — raccourci booléen', () => {
    it('true si actif', () => {
      expect(estModeSilencieuxActif(configBase, new Date(2025, 5, 15, 14, 30, 0))).toBe(true);
    });

    it('false si inactif', () => {
      expect(estModeSilencieuxActif(configBase, new Date(2025, 5, 15, 10, 0, 0))).toBe(false);
    });
  });

  describe('genererConfigDepuisEvenements — conversion', () => {
    it('événement unique → jour spécifique', () => {
      const config = genererConfigDepuisEvenements([{
        dateDebut: '2025-06-15',
        heureDebut: '14:00',
        heureFin: '16:00',
      }]);
      expect(config.fenetres.length).toBe(1);
      expect(config.fenetres[0].joursSemaine).toContain(0); // dimanche
    });

    it('événement récurrent → sans joursSemaine (tous jours)', () => {
      const config = genererConfigDepuisEvenements([{
        dateDebut: '2025-06-15',
        heureDebut: '14:00',
        heureFin: '16:00',
        recurrente: true,
      }]);
      expect(config.fenetres[0].joursSemaine).toBeUndefined();
    });
  });

  describe('formaterEtatSilencieux — affichage UI', () => {
    it('actif → icône muet + raison', () => {
      const etat = { actif: true, raison: 'Événement en cours (14:00-16:00)', prochaineFenetre: null, tempsAvantProchaineMinutes: null };
      expect(formaterEtatSilencieux(etat)).toContain('🔇');
      expect(formaterEtatSilencieux(etat)).toContain('14:00-16:00');
    });

    it('inactif avec prochaine → icône cloche + délai', () => {
      const etat = { actif: false, raison: null, prochaineFenetre: { debut: '14:00', fin: '16:00' }, tempsAvantProchaineMinutes: 125 };
      expect(formaterEtatSilencieux(etat)).toContain('🔔');
      expect(formaterEtatSilencieux(etat)).toContain('2h05');
    });

    it('aucune fenêtre → message par défaut', () => {
      const etat = { actif: false, raison: 'Aucun événement programmé', prochaineFenetre: null, tempsAvantProchaineMinutes: null };
      expect(formaterEtatSilencieux(etat)).toBe('🔔 Aucun événement programmé');
    });
  });
});