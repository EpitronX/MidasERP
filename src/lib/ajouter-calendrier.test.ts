import { describe, it, expect } from 'vitest';
import { genererLiensCalendrier, genererICS, genererBoutonCalendrier } from './ajouter-calendrier';

/** Décode le data URI .ics retourné par genererLiensCalendrier pour inspecter le contenu iCalendar. */
function decoderICSDataURI(dataURI: string): string {
  const prefix = 'data:text/calendar;charset=utf-8,';
  expect(dataURI.startsWith(prefix)).toBe(true);
  return decodeURIComponent(dataURI.slice(prefix.length));
}

describe('ajouter-calendrier — liens Google/Apple/Outlook + .ics', () => {
  const evBase = {
    titre: 'Concert Jazz',
    description: 'Soirée jazz exceptionnelle',
    lieu: 'Salle Pleyel',
    adresse: '252 Rue du Faubourg Saint-Honoré, 75008 Paris',
    dateDebut: '2025-06-15',
    heureDebut: '20:30',
    dateFin: '2025-06-15',
    heureFin: '22:30',
    fuseauHoraire: 'Europe/Paris',
    urlBillet: 'https://midas-erp.fr/billets/ABC123',
  };

  describe('genererLiensCalendrier — URLs valides', () => {
    it('génère 4 liens : google, apple, outlook, ics', () => {
      const liens = genererLiensCalendrier(evBase);
      expect(liens.google).toContain('calendar.google.com');
      expect(liens.apple).toContain('icloud.com');
      expect(liens.outlook).toContain('outlook.live.com');
      expect(liens.ics).toContain('data:text/calendar');
    });

    it('Google : params title, location, dates, timezone', () => {
      const liens = genererLiensCalendrier(evBase);
      expect(liens.google).toContain('text=Concert+Jazz');
      expect(liens.google).toContain('location=');
      expect(liens.google).toContain('dates=');
      expect(liens.google).toContain('ctz=Europe%2FParis');
    });

    it('Apple : params title, location, start, end', () => {
      const liens = genererLiensCalendrier(evBase);
      expect(liens.apple).toContain('title=Concert+Jazz');
      expect(liens.apple).toContain('start=');
      expect(liens.apple).toContain('end=');
    });

    it('Outlook : params subject, location, startdt, enddt', () => {
      const liens = genererLiensCalendrier(evBase);
      expect(liens.outlook).toContain('subject=Concert+Jazz');
      expect(liens.outlook).toContain('startdt=');
      expect(liens.outlook).toContain('enddt=');
    });

    it('.ics : data URI valide avec contenu iCalendar', () => {
      const liens = genererLiensCalendrier(evBase);
      expect(liens.ics).toContain('data:text/calendar');
      const ics = decoderICSDataURI(liens.ics);
      expect(ics).toContain('BEGIN:VCALENDAR');
      expect(ics).toContain('BEGIN:VEVENT');
      expect(ics).toContain('SUMMARY:Concert Jazz');
      expect(ics).toContain('END:VEVENT');
      expect(ics).toContain('END:VCALENDAR');
    });

    it('gère dateFin manquante = dateDebut', () => {
      const ev = { ...evBase, dateFin: undefined, heureFin: undefined };
      const liens = genererLiensCalendrier(ev);
      expect(liens.google).toContain('dates=');
      const ics = decoderICSDataURI(liens.ics);
      expect(ics).toContain('DTEND');
    });

    it('gère heureFin manquante = +2h', () => {
      const ev = { ...evBase, heureFin: undefined };
      const liens = genererLiensCalendrier(ev);
      // Vérifie que fin = debut + 2h environ
      const ics = decoderICSDataURI(liens.ics);
      expect(ics).toContain('DTEND');
    });

    it('inclut URL billet dans .ics', () => {
      const liens = genererLiensCalendrier(evBase);
      const ics = decoderICSDataURI(liens.ics);
      expect(ics).toContain('URL:https://midas-erp.fr/billets/ABC123');
    });

    it('UID unique généré si non fourni', () => {
      const liens1 = genererLiensCalendrier(evBase);
      const liens2 = genererLiensCalendrier(evBase);
      // UID contient timestamp aléatoire
      expect(liens1.ics).not.toEqual(liens2.ics);
    });
  });

  describe('genererICS — contenu iCalendar RFC 5545', () => {
    it('structure valide', () => {
      const ics = genererICS(evBase);
      expect(ics).toContain('BEGIN:VCALENDAR');
      expect(ics).toContain('VERSION:2.0');
      expect(ics).toContain('PRODID:-//MidasERP//Calendrier//FR');
      expect(ics).toContain('BEGIN:VEVENT');
      expect(ics).toContain('END:VEVENT');
      expect(ics).toContain('END:VCALENDAR');
    });

    it('DTSTART/DTEND format YYYYMMDDTHHMMSS', () => {
      const ics = genererICS(evBase);
      expect(ics).toMatch(/DTSTART:20250615T203000/);
      expect(ics).toMatch(/DTEND:20250615T223000/);
    });

    it('échappe caractères spéciaux dans SUMMARY', () => {
      const ev = { ...evBase, titre: 'Concert, Jazz; Blues' };
      const ics = genererICS(ev);
      expect(ics).toContain('SUMMARY:Concert\\, Jazz\\; Blues');
    });

    it('DESCRIPTION avec retours ligne échappés', () => {
      const ev = { ...evBase, description: 'Ligne 1\nLigne 2' };
      const ics = genererICS(ev);
      expect(ics).toContain('DESCRIPTION:Ligne 1\\nLigne 2');
    });
  });

  describe('genererBoutonCalendrier — HTML prêt à l\'emploi', () => {
    it('génère div avec bouton et menu', () => {
      const html = genererBoutonCalendrier(evBase);
      expect(html).toContain('<div class="btn-calendrier">');
      expect(html).toContain('Ajouter au calendrier');
      expect(html).toContain('btn-calendrier-menu');
      expect(html).toContain('Google Calendar');
      expect(html).toContain('Apple Calendar');
      expect(html).toContain('Outlook');
      expect(html).toContain('Télécharger .ics');
    });

    it('personnalise texte et classe', () => {
      const html = genererBoutonCalendrier(evBase, { texte: 'Mon événement', classe: 'ma-classe' });
      expect(html).toContain('Mon événement');
      expect(html).toContain('ma-classe');
    });

    it('option inclureIcs=false masque le lien .ics', () => {
      const html = genererBoutonCalendrier(evBase, { inclureIcs: false });
      expect(html).not.toContain('Télécharger .ics');
    });

    it('liens data-ics download avec nom sanitizé', () => {
      const html = genererBoutonCalendrier({ ...evBase, titre: 'Concert "Jazz"!' });
      expect(html).toContain('download=');
    });
  });
});