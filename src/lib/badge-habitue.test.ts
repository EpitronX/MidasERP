import { describe, it, expect } from 'vitest';
import { 
  calculerBadgeStatut, 
  getBadgePrincipal, 
  aBadge,
  SEUILS_FIDELITE,
  SEUILS_MECENAT 
} from './badge-habitue';

describe('badge-habitue — statut relationnel (visites, adhésion, mécénat)', () => {
  const creerProfil = (overrides: Partial<{
    visites: number;
    dons: number;
    adhesion: boolean;
  }> = {}) => ({
    clientId: 'CLI-123',
    visites: Array.from({ length: overrides.visites || 0 }, (_, i) => ({
      date: `2025-0${(i % 9) + 1}-15`,
      evenementId: `EVT${i}`,
      typeBillet: 'payant' as const,
      montantPaye: 25,
    })),
    soutiens: Array.from({ length: Math.ceil((overrides.dons || 0) / 100) }, (_, i) => ({
      date: `2025-0${(i % 9) + 1}-01`,
      montant: 100,
      type: 'don' as const,
    })),
    adhesionActive: overrides.adhesion || false,
    dateDerniereAdhesion: overrides.adhesion ? '2025-01-15' : undefined,
  });

  describe('calculerBadgeStatut — scores et badges', () => {
    it('nouveau client (0 visite) → nouveau, score 0', () => {
      const res = calculerBadgeStatut(creerProfil({ visites: 0 }));
      expect(res.badges).toContain('nouveau');
      expect(res.scoreFidelite).toBe(0);
      expect(res.prochaineEtape).toContain('visite(s) pour devenir « Habitué »');
    });

    it('4 visites → nouveau, score 40', () => {
      const res = calculerBadgeStatut(creerProfil({ visites: 4 }));
      expect(res.badges).toContain('nouveau');
      expect(res.scoreFidelite).toBe(40);
      expect(res.prochaineEtape).toContain('1 visite(s) pour devenir « Habitué »');
    });

    it('5 visites → habitué, score 50', () => {
      const res = calculerBadgeStatut(creerProfil({ visites: 5 }));
      expect(res.badges).toContain('habitue');
      expect(res.scoreFidelite).toBe(50);
      expect(res.prochaineEtape).toContain('visite(s) pour devenir « Fidèle »');
    });

    it('15 visites → fidèle, score 75', () => {
      const res = calculerBadgeStatut(creerProfil({ visites: 15 }));
      expect(res.badges).toContain('fidele');
      expect(res.scoreFidelite).toBe(75);
    });

    it('30 visites → ambassadeur, score 100', () => {
      const res = calculerBadgeStatut(creerProfil({ visites: 30 }));
      expect(res.badges).toContain('ambassadeur');
      expect(res.scoreFidelite).toBe(100);
    });

    it('adhésion active → badge adhérent', () => {
      const res = calculerBadgeStatut(creerProfil({ visites: 3, adhesion: true }));
      expect(res.badges).toContain('adherent');
    });

    it('dons 100€ → mécène, score 60', () => {
      const res = calculerBadgeStatut(creerProfil({ visites: 2, dons: 100 }));
      expect(res.badges).toContain('mecene');
      expect(res.scoreMecenat).toBe(60);
    });

    it('dons 1000€ → grand-mécène, score 100', () => {
      const res = calculerBadgeStatut(creerProfil({ visites: 1, dons: 1000 }));
      expect(res.badges).toContain('grand-mecene');
      expect(res.scoreMecenat).toBe(100);
    });

    it('combinaison : habitué + adhérent + mécène', () => {
      const res = calculerBadgeStatut(creerProfil({ visites: 7, dons: 150, adhesion: true }));
      expect(res.badges).toContain('habitue');
      expect(res.badges).toContain('adherent');
      expect(res.badges).toContain('mecene');
    });
  });

  describe('getBadgePrincipal — priorité', () => {
    it('grand-mécène > mécène > ambassadeur > fidèle > habitué > adhérent > nouveau', () => {
      const p1 = creerProfil({ visites: 30, dons: 500 });
      expect(getBadgePrincipal(p1).badge).toBe('mecene'); // 500€ = mécène, 30 visites = ambassadeur → mécène prioritaire

      const p2 = creerProfil({ visites: 30, dons: 1500 });
      expect(getBadgePrincipal(p2).badge).toBe('grand-mecene');

      const p3 = creerProfil({ visites: 20, adhesion: true });
      expect(getBadgePrincipal(p3).badge).toBe('fidele'); // fidèle > adhérent

      const p4 = creerProfil({ visites: 5, adhesion: true });
      expect(getBadgePrincipal(p4).badge).toBe('habitue'); // habitué > adhérent
    });

    it('retourne label et couleur', () => {
      const res = getBadgePrincipal(creerProfil({ visites: 10 }));
      expect(res.label).toBe('Fidèle');
      expect(res.couleur).toBe('#2196f3');
    });
  });

  describe('aBadge — vérification spécifique', () => {
    it('true si badge présent', () => {
      expect(aBadge(creerProfil({ visites: 10 }), 'fidele')).toBe(true);
    });

    it('false si badge absent', () => {
      expect(aBadge(creerProfil({ visites: 2 }), 'habitue')).toBe(false);
    });
  });

  describe('SEUILS — constantes exportées', () => {
    it('fidélité: 5, 15, 30', () => {
      expect(SEUILS_FIDELITE.habitue).toBe(5);
      expect(SEUILS_FIDELITE.fidele).toBe(15);
      expect(SEUILS_FIDELITE.ambassadeur).toBe(30);
    });

    it('mécénat: 100, 1000', () => {
      expect(SEUILS_MECENAT.mecene).toBe(100);
      expect(SEUILS_MECENAT.grandMecene).toBe(1000);
    });
  });
});