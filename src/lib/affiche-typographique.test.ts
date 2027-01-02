import { describe, it, expect } from 'vitest';
import { 
  genererAfficheTypographique, 
  genererAfficheDataURI, 
  validerParamsAffiche,
  formaterDateFR
} from './affiche-typographique';

describe('affiche-typographique — générateur SVG affiche événement', () => {
  const paramsMin = {
    titre: 'Concert Jazz',
    dateDebut: '2025-06-15',
    lieu: 'Salle Pleyel',
    couleurAccent: '#e53935',
  };

  describe('genererAfficheTypographique — SVG valide', () => {
    it('génère SVG complet avec paramètres minimaux', () => {
      const svg = genererAfficheTypographique(paramsMin);
      expect(svg).toContain('<?xml version="1.0" encoding="UTF-8"?>');
      expect(svg).toContain('<svg xmlns="http://www.w3.org/2000/svg"');
      expect(svg).toContain('width="800" height="1131"');
      expect(svg).toContain('</svg>');
      expect(svg).toContain('Concert Jazz');
      expect(svg).toContain('Salle Pleyel');
      expect(svg).toContain('#e53935');
    });

    it('inclut bandeaux accent haut/bas', () => {
      const svg = genererAfficheTypographique(paramsMin);
      // 2 rect de hauteur 8 avec la couleur accent
      const bandes = svg.match(/fill="#e53935"/g);
      expect(bandes?.length).toBeGreaterThanOrEqual(2);
    });

    it('formate date FR : 15 juin 2025', () => {
      const svg = genererAfficheTypographique(paramsMin);
      expect(svg).toContain('15 juin 2025');
    });

    it('gère date fin différente', () => {
      const svg = genererAfficheTypographique({ ...paramsMin, dateFin: '2025-06-17' });
      expect(svg).toContain('15 juin 2025');
      expect(svg).toContain('17 juin 2025');
      expect(svg).toContain('—');
    });

    it('même jour début/fin → une seule date', () => {
      const svg = genererAfficheTypographique({ ...paramsMin, dateFin: '2025-06-15' });
      expect(svg).toContain('15 juin 2025');
      // pas de tiret de séparation
      const occurrences = (svg.match(/15 juin 2025/g) || []).length;
      expect(occurrences).toBe(1);
    });

    it('inclut heure si fournie', () => {
      const svg = genererAfficheTypographique({ ...paramsMin, heureDebut: '20:30' });
      expect(svg).toContain('20:30');
    });

    it('inclut sous-titre', () => {
      const svg = genererAfficheTypographique({ ...paramsMin, sousTitre: 'Festival d\'été' });
      expect(svg).toContain('Festival d&apos;été');
    });

    it('inclut adresse', () => {
      const svg = genererAfficheTypographique({ ...paramsMin, adresse: '252 Rue du Faubourg Saint-Honoré, 75008 Paris' });
      expect(svg).toContain('252 Rue du Faubourg Saint-Honoré');
    });

    it('inclut logo base64 si fourni', () => {
      const svg = genererAfficheTypographique({ ...paramsMin, logoBase64: 'data:image/png;base64,AAAA' });
      expect(svg).toContain('data:image/png;base64,AAAA');
      expect(svg).toContain('<image');
    });

    it('personnalise dimensions', () => {
      const svg = genererAfficheTypographique({ ...paramsMin, largeur: 1200, hauteur: 1697 });
      expect(svg).toContain('width="1200" height="1697"');
    });

    it('personnalise couleurs fond/texte', () => {
      const svg = genererAfficheTypographique({ ...paramsMin, couleurFond: '#f5f5f5', couleurTexte: '#333333' });
      expect(svg).toContain('fill="#f5f5f5"');
      expect(svg).toContain('fill="#333333"');
    });

    it('échappe caractères XML spéciaux', () => {
      const svg = genererAfficheTypographique({ 
        ...paramsMin, 
        titre: 'Concert "Jazz" & Blues <2025>',
        lieu: 'Salle "Pleyel" & Cie'
      });
      expect(svg).toContain('&quot;');
      expect(svg).toContain('&amp;');
      expect(svg).toContain('&lt;');
      expect(svg).toContain('&gt;');
    });
  });

  describe('genererAfficheDataURI — data URI SVG', () => {
    it('retourne data URI valide', () => {
      const uri = genererAfficheDataURI(paramsMin);
      expect(uri).toContain('data:image/svg+xml,');
      expect(uri).toContain('Concert Jazz');
      expect(uri).toContain('Salle Pleyel');
    });

    it('encodage minimal (espaces conservés)', () => {
      const uri = genererAfficheDataURI(paramsMin);
      // Pas de %20 pour les espaces (remplacés par espace simple)
      expect(uri).not.toContain('%20');
    });
  });

  describe('validerParamsAffiche — validation entrées', () => {
    it('valide si params complets', () => {
      const res = validerParamsAffiche(paramsMin);
      expect(res.valide).toBe(true);
      expect(res.erreurs).toEqual([]);
    });

    it('rejette titre manquant', () => {
      const res = validerParamsAffiche({ ...paramsMin, titre: '' });
      expect(res.valide).toBe(false);
      expect(res.erreurs).toContain('Titre requis');
    });

    it('rejette lieu manquant', () => {
      const res = validerParamsAffiche({ ...paramsMin, lieu: '' });
      expect(res.valide).toBe(false);
      expect(res.erreurs).toContain('Lieu requis');
    });

    it('rejette date début manquante', () => {
      const res = validerParamsAffiche({ ...paramsMin, dateDebut: '' });
      expect(res.valide).toBe(false);
      expect(res.erreurs).toContain('Date de début requise');
    });

    it('rejette couleur accent manquante', () => {
      const res = validerParamsAffiche({ ...paramsMin, couleurAccent: '' });
      expect(res.valide).toBe(false);
      expect(res.erreurs).toContain('Couleur accent requise');
    });

    it('rejette couleur accent invalide', () => {
      const res = validerParamsAffiche({ ...paramsMin, couleurAccent: '#12345' });
      expect(res.valide).toBe(false);
      expect(res.erreurs).toContain('Couleur accent invalide (attendu #RRGGBB ou nom CSS)');
    });

    it('accepte couleur hex valide', () => {
      const res = validerParamsAffiche({ ...paramsMin, couleurAccent: '#abcdef' });
      expect(res.valide).toBe(true);
    });

    it('accepte nom CSS valide (lettres seulement)', () => {
      const res = validerParamsAffiche({ ...paramsMin, couleurAccent: 'red' });
      expect(res.valide).toBe(true);
    });
  });

  describe('formaterDateFR — formatage date FR', () => {
    it('format standard', () => {
      expect(formaterDateFR('2025-06-15')).toBe('15 juin 2025');
      expect(formaterDateFR('2025-01-01')).toBe('1 janvier 2025');
      expect(formaterDateFR('2025-12-31')).toBe('31 décembre 2025');
    });

    it('date invalide → retourne entrée', () => {
      expect(formaterDateFR('invalid')).toBe('invalid');
      expect(formaterDateFR('')).toBe('');
    });
  });
});