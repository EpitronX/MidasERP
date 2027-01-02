import { describe, it, expect } from 'vitest';
import { 
  validerIban, 
  estIbanValide, 
  genererIbanFRFactice, 
  formaterIbanAffichage 
} from './iban-valid';

describe('iban-valid — validation IBAN complète (pays, structure, MOD-97)', () => {
  describe('validerIban — IBAN FR valides', () => {
    it('IBAN FR factice généré → valide', () => {
      const iban = genererIbanFRFactice();
      const res = validerIban(iban);
      expect(res.valide).toBe(true);
      expect(res.pays).toBe('FR');
      expect(res.structureValide).toBe(true);
      expect(res.cleMod97Valide).toBe(true);
      expect(res.details?.banque).toBe('30003');
      expect(res.details?.agence).toBe('03621');
    });

    it('IBAN FR avec espaces → valide (normalisé)', () => {
      const iban = genererIbanFRFactice();
      const avecEspaces = iban.match(/.{1,4}/g)!.join(' ');
      const res = validerIban(avecEspaces);
      expect(res.valide).toBe(true);
      expect(res.iban).toBe(iban);
    });

    it('IBAN FR minuscules → valide (normalisé majuscules)', () => {
      const iban = genererIbanFRFactice().toLowerCase();
      const res = validerIban(iban);
      expect(res.valide).toBe(true);
    });

    it('détails FR extraits (banque, agence, compte, clé RIB)', () => {
      const iban = genererIbanFRFactice('12345', '67890', '11111222223');
      const res = validerIban(iban);
      expect(res.details?.banque).toBe('12345');
      expect(res.details?.agence).toBe('67890');
      expect(res.details?.compte).toBe('11111222223');
      expect(res.details?.cleRib).toBeDefined();
    });
  });

  describe('validerIban — autres pays valides', () => {
    it('DE89370400440532013000 (Allemagne) → valide', () => {
      const res = validerIban('DE89370400440532013000');
      expect(res.valide).toBe(true);
      expect(res.pays).toBe('DE');
    });

    it('GB29NWBK60161331926819 (UK) → valide', () => {
      const res = validerIban('GB29NWBK60161331926819');
      expect(res.valide).toBe(true);
      expect(res.pays).toBe('GB');
    });

    it('ES9121000418450200051332 (Espagne) → valide', () => {
      const res = validerIban('ES9121000418450200051332');
      expect(res.valide).toBe(true);
      expect(res.pays).toBe('ES');
    });
  });

  describe('validerIban — invalides', () => {
    it('clé MOD-97 incorrecte → invalide', () => {
      const iban = genererIbanFRFactice();
      // Change dernier chiffre de la clé
      const ibanModifie = iban.slice(0, -1) + (iban.slice(-1) === '9' ? '0' : String(parseInt(iban.slice(-1)) + 1));
      const res = validerIban(ibanModifie);
      expect(res.valide).toBe(false);
      expect(res.cleMod97Valide).toBe(false);
      expect(res.erreur).toContain('MOD-97');
    });

    it('longueur incorrecte pour FR → invalide', () => {
      const res = validerIban('FR1420041010050500013M0260'); // 26 au lieu de 27
      expect(res.valide).toBe(false);
      expect(res.structureValide).toBe(false);
      expect(res.erreur).toContain('Longueur');
    });

    it('format invalide (pas 2 lettres + 2 chiffres) → invalide', () => {
      const res = validerIban('FRA1420041010050500013M02606');
      expect(res.valide).toBe(false);
      expect(res.structureValide).toBe(false);
      expect(res.erreur).toContain('Format');
    });

    it('vide → invalide', () => {
      const res = validerIban('');
      expect(res.valide).toBe(false);
      expect(res.erreur).toBe('IBAN vide');
    });

    it('pays inconnu → structure non vérifiée mais MOD-97 testé', () => {
      // XX avec clé valide pour test
      const res = validerIban('XX123456789012345678901234');
      // MOD-97 va échouer sur cette chaîne aléatoire
      expect(res.structureValide).toBe(true); // pays inconnu = pas de check longueur
    });
  });

  describe('estIbanValide — raccourci booléen', () => {
    it('true pour valide', () => {
      expect(estIbanValide(genererIbanFRFactice())).toBe(true);
      expect(estIbanValide('DE89370400440532013000')).toBe(true);
    });

    it('false pour invalide', () => {
      expect(estIbanValide('FR1420041010050500013M0260')).toBe(false);
      expect(estIbanValide('')).toBe(false);
    });
  });

  describe('genererIbanFRFactice — générateur tests', () => {
    it('génère IBAN FR valide par défaut', () => {
      const iban = genererIbanFRFactice();
      expect(iban).toMatch(/^FR\d{2}[A-Z0-9]{23}$/);
      expect(validerIban(iban).valide).toBe(true);
    });

    it('personnalise banque/agence/compte', () => {
      const iban = genererIbanFRFactice('11111', '22222', '33333444445');
      expect(iban).toContain('11111'); // banque
      expect(iban).toContain('22222'); // agence
      expect(validerIban(iban).valide).toBe(true);
    });
  });

  describe('formaterIbanAffichage — groupes de 4', () => {
    it('formate correctement', () => {
      const iban = 'FR1420041010050500013M02606';
      expect(formaterIbanAffichage(iban)).toBe('FR14 2004 1010 0505 0001 3M02 606');
    });

    it('gère espaces existants', () => {
      expect(formaterIbanAffichage('FR14 2004 1010')).toBe('FR14 2004 1010');
    });
  });
});