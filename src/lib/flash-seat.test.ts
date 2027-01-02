import { describe, it, expect } from 'vitest';
import { 
  estDansFenetreFlash, 
  lancerFlashRelease, 
  traiterReponseFlash,
  CONFIG_DEFAUT 
} from './flash-seat';

describe('flash-seat — liste d\'attente flash release <3h', () => {
  const placeBase = {
    siegeId: 'A-15',
    evenementId: 'EVT-2025-06-15',
    dateEvenement: '2025-06-15',
    heureEvenement: '20:00',
    prix: 45,
    categorie: 'premium',
  };

  const candidatsBase = [
    { clientId: 'C1', email: 'c1@test.fr', nom: 'Client 1', dateInscription: '2025-06-01T10:00:00Z', preferences: {}, statut: 'en_attente' as const },
    { clientId: 'C2', email: 'c2@test.fr', nom: 'Client 2', dateInscription: '2025-06-02T10:00:00Z', preferences: { categoriesAcceptees: ['premium'] }, statut: 'en_attente' as const },
    { clientId: 'C3', email: 'c3@test.fr', nom: 'Client 3', dateInscription: '2025-06-03T10:00:00Z', preferences: { prixMax: 40 }, statut: 'en_attente' as const }, // prix 45 > 40
    { clientId: 'C4', email: 'c4@test.fr', nom: 'Client 4', dateInscription: '2025-06-04T10:00:00Z', preferences: {}, statut: 'en_attente' as const },
    { clientId: 'C5', email: 'c5@test.fr', nom: 'Client 5', dateInscription: '2025-06-05T10:00:00Z', preferences: {}, statut: 'en_attente' as const },
    { clientId: 'C6', email: 'c6@test.fr', nom: 'Client 6', dateInscription: '2025-06-06T10:00:00Z', preferences: {}, statut: 'en_attente' as const },
  ];

  const maintenantDansFenetre = new Date('2025-06-15T18:00:00Z'); // 2h avant (dans fenêtre 3h)
  const maintenantHorsFenetre = new Date('2025-06-15T15:00:00Z'); // 5h avant (hors fenêtre)

  describe('estDansFenetreFlash — fenêtre 3h', () => {
    it('true si < 3h avant événement', () => {
      expect(estDansFenetreFlash(placeBase, {}, maintenantDansFenetre)).toBe(true);
    });

    it('false si > 3h avant événement', () => {
      expect(estDansFenetreFlash(placeBase, {}, maintenantHorsFenetre)).toBe(false);
    });

    it('false si événement passé', () => {
      const passe = new Date('2025-06-15T21:00:00Z');
      expect(estDansFenetreFlash(placeBase, {}, passe)).toBe(false);
    });

    it('configurable délai', () => {
      expect(estDansFenetreFlash(placeBase, { delaiAvantEvenementHeures: 1 }, maintenantHorsFenetre)).toBe(false); // 5h > 1h
      expect(estDansFenetreFlash(placeBase, { delaiAvantEvenementHeures: 6 }, maintenantHorsFenetre)).toBe(true); // 5h < 6h
    });
  });

  describe('lancerFlashRelease — notification N premiers', () => {
    it('notifie 5 premiers éligibles (défaut)', () => {
      const res = lancerFlashRelease(placeBase, candidatsBase, {}, maintenantDansFenetre);
      // C3 filtré (prixMax 40 < 45)
      // Éligibles: C1, C2, C4, C5, C6 = 5
      expect(res.notifies.length).toBe(5);
      expect(res.notifies.map(n => n.clientId)).toEqual(['C1', 'C2', 'C4', 'C5', 'C6']);
      expect(res.enAttente.length).toBe(0);
      expect(res.message).toContain('5 candidat(s)');
      expect(res.notifies[0].holdId).toBeDefined();
      expect(res.notifies[0].statut).toBe('notifie');
    });

    it('configurable nb notifiés simultanés', () => {
      const res = lancerFlashRelease(placeBase, candidatsBase, { nbNotifiesSimultanes: 3 }, maintenantDansFenetre);
      expect(res.notifies.length).toBe(3);
      expect(res.enAttente.length).toBe(2); // C5, C6 restants
    });

    it('filtre préférences catégorie', () => {
      const placeStandard = { ...placeBase, categorie: 'standard' };
      const res = lancerFlashRelease(placeStandard, candidatsBase, {}, maintenantDansFenetre);
      // C2 n'accepte que premium
      expect(res.notifies.map(n => n.clientId)).not.toContain('C2');
    });

    it('filtre préférences prix max', () => {
      const placeCher = { ...placeBase, prix: 100 };
      const res = lancerFlashRelease(placeCher, candidatsBase, {}, maintenantDansFenetre);
      // C3 prixMax 40 < 100 filtré
      expect(res.notifies.map(n => n.clientId)).not.toContain('C3');
    });

    it('hors fenêtre → personne notifié', () => {
      const res = lancerFlashRelease(placeBase, candidatsBase, {}, maintenantHorsFenetre);
      expect(res.notifies.length).toBe(0);
      expect(res.message).toContain('Hors fenêtre flash');
    });
  });

  describe('traiterReponseFlash — premier valide gagne', () => {
    const place = placeBase;
    const candidats = candidatsBase;
    const cfg = { dureeHoldMinutes: 15 };

    it('accepte → gagnant confirmé, autres expirés, suivant notifié', () => {
      const release = lancerFlashRelease(place, candidats, {}, maintenantDansFenetre);
      const holdPremier = release.notifies[0].holdId!;
      
      const res = traiterReponseFlash(holdPremier, 'accepte', release.notifies, candidats, place, cfg);
      
      expect(res.gagnant).not.toBeNull();
      expect(res.gagnant!.clientId).toBe('C1');
      expect(res.gagnant!.statut).toBe('confirme');
      // C2-C6 expirés
      for (const n of res.nouveauxNotifies) {
        if (n.clientId !== 'C1') expect(n.statut).toBe('expire');
      }
      // Suivant (C6) notifié car C6 était enAttente
      expect(res.nouveauxNotifies.some(n => n.clientId === 'C6')).toBe(true);
    });

    it('refuse → refus expiré, suivant notifié', () => {
      const release = lancerFlashRelease(place, candidats, {}, maintenantDansFenetre);
      const holdPremier = release.notifies[0].holdId!;
      
      const res = traiterReponseFlash(holdPremier, 'refuse', release.notifies, candidats, place, cfg);
      
      expect(res.gagnant).toBeNull();
      expect(res.nouveauxNotifies.some(n => n.clientId === 'C1' && n.statut === 'refuse')).toBe(true);
      // C2-C5 expirés, C6 notifié
      expect(res.nouveauxNotifies.some(n => n.clientId === 'C6' && n.statut === 'notifie')).toBe(true);
    });

    it('expire → expiré, suivant notifié', () => {
      const release = lancerFlashRelease(place, candidats, {}, maintenantDansFenetre);
      const holdPremier = release.notifies[0].holdId!;
      
      const res = traiterReponseFlash(holdPremier, 'expire', release.notifies, candidats, place, cfg);
      
      expect(res.gagnant).toBeNull();
      expect(res.nouveauxNotifies.some(n => n.clientId === 'C1' && n.statut === 'expire')).toBe(true);
      expect(res.nouveauxNotifies.some(n => n.clientId === 'C6' && n.statut === 'notifie')).toBe(true);
    });

    it('hold introuvable → erreur', () => {
      const release = lancerFlashRelease(place, candidats, {}, maintenantDansFenetre);
      const res = traiterReponseFlash('hold_inexistant', 'accepte', release.notifies, candidats, place, cfg);
      expect(res.gagnant).toBeNull();
      expect(res.message).toBe('Hold introuvable');
    });
  });

  describe('CONFIG_DEFAUT', () => {
    it('valeurs par défaut', () => {
      expect(CONFIG_DEFAUT.delaiAvantEvenementHeures).toBe(3);
      expect(CONFIG_DEFAUT.nbNotifiesSimultanes).toBe(5);
      expect(CONFIG_DEFAUT.dureeHoldMinutes).toBe(15);
    });
  });
});