import { describe, it, expect } from 'vitest';
import { 
  verifierPreflightFacture, 
  estPretAValider, 
  resumerPreflight 
} from './preflight-facture';

describe('preflight-facture — contrôles auto devis/facture', () => {
  const factureValide = {
    numero: 'FAC-2025-001',
    dateEmission: '2025-06-15',
    dateEcheance: '2025-07-15',
    lignes: [
      { id: 'L1', designation: 'Prestation conseil', quantite: 1, prixUnitaireHT: 1000, tauxTVA: 20 },
      { id: 'L2', designation: 'Déplacement', quantite: 2, prixUnitaireHT: 150, tauxTVA: 20, remisePourcent: 10 },
    ],
    mentionsLegales: [
      'TVA 20%',
      'SIRET 12345678901234',
      'Adresse 123 Rue Exemple 75000 Paris',
      'Numéro FAC-2025-001',
      'Date 2025-06-15',
      'Échéance 2025-07-15',
      'Paiement 30 jours fin de mois',
    ],
    client: { nom: 'Client SAS', siret: '12345678901234', adresse: '123 Rue Exemple 75000 Paris' },
  };

  describe('verifierPreflightFacture — facture valide', () => {
    it('passe tous les contrôles (valide = true)', () => {
      const rapport = verifierPreflightFacture(factureValide);
      expect(rapport.valide).toBe(true);
      expect(rapport.nbBloquants).toBe(0);
      // peut avoir avertissements/infos
    });

    it('estPretAValider = true', () => {
      expect(estPretAValider(factureValide)).toBe(true);
    });

    it('resumé = OK', () => {
      const rapport = verifierPreflightFacture(factureValide);
      expect(resumerPreflight(rapport)).toContain('✅ Pré-flight OK');
    });
  });

  describe('Lignes — montant nul/négatif', () => {
    it('avertissement si ligne à 0€', () => {
      const f = { ...factureValide, lignes: [{ ...factureValide.lignes[0], prixUnitaireHT: 0 }] };
      const r = verifierPreflightFacture(f);
      const ctrl = r.controles.find(c => c.code === 'PREFLIGHT_LIGNE_MONTANT_NUL');
      expect(ctrl).toBeDefined();
      expect(ctrl!.severite).toBe('avertissement');
    });

    it('bloquant si TVA invalide (ex: 15%)', () => {
      const f = { ...factureValide, lignes: [{ ...factureValide.lignes[0], tauxTVA: 15 }] };
      const r = verifierPreflightFacture(f);
      const ctrl = r.controles.find(c => c.code === 'PREFLIGHT_TVA_INVALIDE');
      expect(ctrl).toBeDefined();
      expect(ctrl!.severite).toBe('bloquant');
      expect(r.valide).toBe(false);
    });

    it('bloquant si quantité négative', () => {
      const f = { ...factureValide, lignes: [{ ...factureValide.lignes[0], quantite: -1 }] };
      const r = verifierPreflightFacture(f);
      const ctrl = r.controles.find(c => c.code === 'PREFLIGHT_QUANTITE_NEGATIVE');
      expect(ctrl).toBeDefined();
      expect(ctrl!.severite).toBe('bloquant');
    });

    it('bloquant si remise > 100%', () => {
      const f = { ...factureValide, lignes: [{ ...factureValide.lignes[0], remisePourcent: 150 }] };
      const r = verifierPreflightFacture(f);
      const ctrl = r.controles.find(c => c.code === 'PREFLIGHT_REMISE_EXCESSIVE');
      expect(ctrl).toBeDefined();
      expect(ctrl!.severite).toBe('bloquant');
    });

    it('bloquant si prix négatif', () => {
      const f = { ...factureValide, lignes: [{ ...factureValide.lignes[0], prixUnitaireHT: -100 }] };
      const r = verifierPreflightFacture(f);
      const ctrl = r.controles.find(c => c.code === 'PREFLIGHT_PRIX_NEGATIF');
      expect(ctrl).toBeDefined();
      expect(ctrl!.severite).toBe('bloquant');
    });
  });

  describe('Dates — échéance/émission', () => {
    it('bloquant si échéance avant émission', () => {
      const f = { ...factureValide, dateEmission: '2025-06-15', dateEcheance: '2025-06-10' };
      const r = verifierPreflightFacture(f);
      const ctrl = r.controles.find(c => c.code === 'PREFLIGHT_ECHEANCE_AVANT_EMISSION');
      expect(ctrl).toBeDefined();
      expect(ctrl!.severite).toBe('bloquant');
    });

    it('avertissement si échéance passée (date fixe de test)', () => {
      // Utilise une date passée connue
      const f = { ...factureValide, dateEmission: '2024-01-01', dateEcheance: '2024-01-15' };
      const r = verifierPreflightFacture(f);
      const ctrl = r.controles.find(c => c.code === 'PREFLIGHT_ECHEANCE_DEPASSEE');
      expect(ctrl).toBeDefined();
      expect(ctrl!.severite).toBe('avertissement');
    });

    it('avertissement si date émission future', () => {
      const futur = new Date();
      futur.setDate(futur.getDate() + 10);
      const dateFutur = futur.toISOString().split('T')[0];
      const f = { ...factureValide, dateEmission: dateFutur };
      const r = verifierPreflightFacture(f);
      const ctrl = r.controles.find(c => c.code === 'PREFLIGHT_DATE_EMISSION_FUTURE');
      expect(ctrl).toBeDefined();
      expect(ctrl!.severite).toBe('avertissement');
    });

    it('bloquant si date émission invalide', () => {
      const f = { ...factureValide, dateEmission: 'invalid-date' };
      const r = verifierPreflightFacture(f);
      const ctrl = r.controles.find(c => c.code === 'PREFLIGHT_DATE_EMISSION_INVALIDE');
      expect(ctrl).toBeDefined();
      expect(ctrl!.severite).toBe('bloquant');
    });

    it('avertissement si échéance manquante', () => {
      const f = { ...factureValide, dateEcheance: undefined };
      const r = verifierPreflightFacture(f);
      const ctrl = r.controles.find(c => c.code === 'PREFLIGHT_ECHEANCE_MANQUANTE');
      expect(ctrl).toBeDefined();
      expect(ctrl!.severite).toBe('avertissement');
    });
  });

  describe('Mentions légales & SIRET', () => {
    it('avertissement si mention TVA manquante', () => {
      const f = { ...factureValide, mentionsLegales: ['Paiement 30 jours'] };
      const r = verifierPreflightFacture(f);
      const ctrl = r.controles.find(c => c.code === 'PREFLIGHT_MENTION_MANQUANTE' && c.message.includes('TVA'));
      expect(ctrl).toBeDefined();
    });

    it('avertissement SIRET client invalide', () => {
      const f = { ...factureValide, client: { ...factureValide.client, siret: '123' } };
      const r = verifierPreflightFacture(f);
      const ctrl = r.controles.find(c => c.code === 'PREFLIGHT_SIRET_CLIENT_INVALIDE');
      expect(ctrl).toBeDefined();
    });

    it('avertissement SIRET fournisseur invalide', () => {
      const f = { ...factureValide, fournisseur: { nom: 'Fourn', siret: 'abc' } };
      const r = verifierPreflightFacture(f);
      const ctrl = r.controles.find(c => c.code === 'PREFLIGHT_SIRET_FOURNISSEUR_INVALIDE');
      expect(ctrl).toBeDefined();
    });
  });

  describe('Global — cohérence', () => {
    it('bloquant si aucune ligne', () => {
      const f = { ...factureValide, lignes: [] };
      const r = verifierPreflightFacture(f);
      const ctrl = r.controles.find(c => c.code === 'PREFLIGHT_AUCUNE_LIGNE');
      expect(ctrl).toBeDefined();
      expect(ctrl!.severite).toBe('bloquant');
    });

    it('bloquant si client sans nom', () => {
      const f = { ...factureValide, client: { ...factureValide.client, nom: '' } };
      const r = verifierPreflightFacture(f);
      const ctrl = r.controles.find(c => c.code === 'PREFLIGHT_CLIENT_SANS_NOM');
      expect(ctrl).toBeDefined();
      expect(ctrl!.severite).toBe('bloquant');
    });

    it('info si numéro très court', () => {
      const f = { ...factureValide, numero: 'A' };
      const r = verifierPreflightFacture(f);
      const ctrl = r.controles.find(c => c.code === 'PREFLIGHT_NUMERO_COURT');
      expect(ctrl).toBeDefined();
      expect(ctrl!.severite).toBe('info');
    });
  });
});