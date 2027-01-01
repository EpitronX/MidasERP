import { describe, it, expect } from 'vitest';
import { 
  enrichirDomaine, 
  enrichirDomainesBatch, 
  filtrerCorporate 
} from './enrichissement-domaine';

describe('enrichissement-domaine — nom org depuis domaine email + favicon/logo', () => {
  describe('enrichirDomaine — email pro corporate', () => {
    it('email @entreprise.fr → nom Organisation, type corporate', () => {
      const res = enrichirDomaine('contact@mon-entreprise.fr');
      expect(res.domaine).toBe('mon-entreprise.fr');
      expect(res.nomOrganisationCandidate).toBe('Mon-entreprise');
      expect(res.type).toBe('corporate');
      expect(res.confiance).toBeDefined();
      expect(res.faviconUrl).toContain('google.com/s2/favicons');
      expect(res.logoClearbitUrl).toContain('logo.clearbit.com');
      expect(res.emailValide).toBe(true);
    });

    it('email @societe.com avec mots-clés corporate → corporate forte', () => {
      const res = enrichirDomaine('direction@tech-solutions-group.com');
      expect(res.type).toBe('corporate');
      expect(res.nomOrganisationCandidate).toBeTruthy();
    });

    it('sous-domaine mail/www ignoré', () => {
      const res1 = enrichirDomaine('contact@mail.entreprise.fr');
      const res2 = enrichirDomaine('contact@www.entreprise.fr');
      expect(res1.domaine).toBe('entreprise.fr');
      expect(res2.domaine).toBe('entreprise.fr');
      expect(res1.nomOrganisationCandidate).toBe(res2.nomOrganisationCandidate);
    });
  });

  describe('enrichirDomaine — types spéciaux', () => {
    it('email @universite.edu → education', () => {
      const res = enrichirDomaine('etudiant@univ-paris.fr');
      expect(res.type).toBe('education');
    });

    it('email @mairie.gouv.fr → gouvernement', () => {
      const res = enrichirDomaine('secretariat@mairie-paris.gouv.fr');
      expect(res.type).toBe('gouvernement');
    });

    it('email @association.org → non-profit', () => {
      const res = enrichirDomaine('benevole@asso-humanitaire.org');
      expect(res.type).toBe('non-profit');
    });

    it('email @gmail.com → personnel', () => {
      const res = enrichirDomaine('jean.dupont@gmail.com');
      expect(res.type).toBe('personnel');
      expect(res.confiance).toBe('faible');
    });

    it('email @outlook.com → personnel', () => {
      const res = enrichirDomaine('test@outlook.com');
      expect(res.type).toBe('personnel');
    });
  });

  describe('enrichirDomaine — domaine nu (sans @)', () => {
    it('domaine simple → même logique', () => {
      const res = enrichirDomaine('mon-entreprise.fr');
      expect(res.domaine).toBe('mon-entreprise.fr');
      expect(res.emailValide).toBe(true); // pas d'email à valider
    });
  });

  describe('enrichirDomaine — email invalide', () => {
    it('email mal formé → emailValide=false', () => {
      const res = enrichirDomaine('invalide');
      expect(res.emailValide).toBe(false);
    });

    it('email sans @ → emailValide=false', () => {
      const res = enrichirDomaine('pas-un-email');
      expect(res.emailValide).toBe(false);
    });
  });

  describe('enrichirDomainesBatch — traitement lot', () => {
    it('retourne tableau même longueur', () => {
      const res = enrichirDomainesBatch(['a@entreprise.fr', 'b@gmail.com', 'c@asso.org']);
      expect(res.length).toBe(3);
      expect(res[0].type).toBe('corporate');
      expect(res[1].type).toBe('personnel');
      expect(res[2].type).toBe('non-profit');
    });
  });

  describe('filtrerCorporate — filtre B2B', () => {
    it('garde seulement corporate confiance non faible', () => {
      const enrichis = [
        enrichirDomaine('a@entreprise.fr'),      // corporate
        enrichirDomaine('b@gmail.com'),          // personnel
        enrichirDomaine('c@asso.org'),           // non-profit
        enrichirDomaine('d@inconnu.xyz'),        // inconnu
      ];
      const corporate = filtrerCorporate(enrichis);
      expect(corporate.length).toBe(1);
      expect(corporate[0].domaine).toBe('entreprise.fr');
    });
  });
});