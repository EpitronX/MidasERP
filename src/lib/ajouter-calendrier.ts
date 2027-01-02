/**
 * Ajouter au calendrier — liens Google/Apple/Outlook (dates, adresse GPS, heure, lien billet)
 * Helper PUR — aucune I/O, aucune dépendance externe
 */

export type EvenementCalendrier = {
  titre: string;
  description?: string;
  lieu?: string;
  adresse?: string;           // pour GPS (Google Maps / Plans)
  dateDebut: string;          // AAAA-MM-JJ
  heureDebut?: string;        // HH:MM (24h)
  dateFin?: string;           // AAAA-MM-JJ (défaut = dateDebut)
  heureFin?: string;          // HH:MM (défaut = +2h)
  fuseauHoraire?: string;     // IANA ex: Europe/Paris (défaut)
  urlBillet?: string;         // lien vers billet/confirmation
  uid?: string;               // identifiant unique pour .ics
};

export type LiensCalendrier = {
  google: string;             // calendar.google.com
  apple: string;              // icloud.com/calendar ou cal.apple.com
  outlook: string;            // outlook.live.com/calendar
  ics: string;                // data URI .ics (download direct)
};

/**
 * Formate une date AAAA-MM-JJ + HH:MM en timestamp UTC pour URLs (YYYYMMDDTHHMMSSZ)
 */
function formaterPourURL(date: string, heure: string, fuseauHoraire: string = 'Europe/Paris'): string {
  // Crée date locale puis convertit en UTC (fuseauHoraire conservé pour signature/évolution)
  void fuseauHoraire;
  const dt = new Date(`${date}T${heure}:00`);
  if (isNaN(dt.getTime())) return '';
  return dt.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
}

/**
 * Formate pour .ics (DTSTART:YYYYMMDDTHHMMSS)
 */
function formaterPourICS(date: string, heure: string): string {
  return `${date.replace(/-/g, '')}T${heure.replace(':', '')}00`;
}

/**
 * Échappe pour URL
 */
function encoderURL(str: string): string {
  return encodeURIComponent(str).replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase());
}

/**
 * Génère le contenu .ics (iCalendar RFC 5545)
 */
export function genererICS(ev: EvenementCalendrier): string {
  const uid = ev.uid || `midas-${Date.now()}-${Math.random().toString(36).slice(2)}@midas-erp`;
  const maintenant = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  
  const dateDebut = ev.dateDebut;
  const heureDebut = ev.heureDebut || '09:00';
  const dateFin = ev.dateFin || ev.dateDebut;
  const heureFin = ev.heureFin || (() => {
    const h = parseInt(heureDebut.split(':')[0], 10) + 2;
    return `${h.toString().padStart(2, '0')}:${heureDebut.split(':')[1]}`;
  })();
  
  const lignes = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//MidasERP//Calendrier//FR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${maintenant}`,
    `DTSTART:${formaterPourICS(dateDebut, heureDebut)}`,
    `DTEND:${formaterPourICS(dateFin, heureFin)}`,
    `SUMMARY:${ev.titre.replace(/[,;]/g, '\\$&')}`,
  ];
  
  if (ev.description) {
    lignes.push(`DESCRIPTION:${ev.description.replace(/[,;]/g, '\\$&').replace(/\n/g, '\\n')}`);
  }
  
  if (ev.lieu) {
    lignes.push(`LOCATION:${ev.lieu.replace(/[,;]/g, '\\$&')}`);
  }
  
  if (ev.adresse) {
    lignes.push(`DESCRIPTION:${(lignes.find(l => l.startsWith('DESCRIPTION:')) || '').replace('DESCRIPTION:', '')}Adresse: ${ev.adresse.replace(/[,;]/g, '\\$&')}`);
  }
  
  if (ev.urlBillet) {
    lignes.push(`URL:${ev.urlBillet}`);
  }
  
  lignes.push('END:VEVENT', 'END:VCALENDAR');
  
  return lignes.join('\r\n');
}

/**
 * Génère les liens d'ajout au calendrier
 */
export function genererLiensCalendrier(ev: EvenementCalendrier): LiensCalendrier {
  const dateDebut = ev.dateDebut;
  const heureDebut = ev.heureDebut || '09:00';
  const dateFin = ev.dateFin || ev.dateDebut;
  const heureFin = ev.heureFin || (() => {
    const h = parseInt(heureDebut.split(':')[0], 10) + 2;
    return `${h.toString().padStart(2, '0')}:${heureDebut.split(':')[1]}`;
  })();
  const fuseau = ev.fuseauHoraire || 'Europe/Paris';
  
  const debutUTC = formaterPourURL(dateDebut, heureDebut, fuseau);
  const finUTC = formaterPourURL(dateFin, heureFin, fuseau);
  
  const params = new URLSearchParams();
  params.set('action', 'TEMPLATE');
  params.set('text', ev.titre);
  if (ev.description) params.set('details', ev.description);
  if (ev.lieu) params.set('location', ev.lieu);
  if (ev.adresse) params.set('location', ev.adresse); // Google Maps geocode
  params.set('dates', `${debutUTC}/${finUTC}`);
  params.set('ctz', fuseau);
  if (ev.urlBillet) params.set('trp', 'true'); // transport
  // Note: pas de paramètre direct pour URL billet dans Google Cal, mis dans description
  
  const google = `https://calendar.google.com/calendar/render?${params.toString()}`;
  
  // Apple / iCloud
  const appleParams = new URLSearchParams();
  appleParams.set('title', ev.titre);
  if (ev.description) appleParams.set('description', ev.description);
  if (ev.lieu) appleParams.set('location', ev.lieu);
  if (ev.adresse) appleParams.set('address', ev.adresse);
  appleParams.set('start', debutUTC);
  appleParams.set('end', finUTC);
  // Apple utilise format légèrement différent
  const apple = `https://www.icloud.com/calendar/?${appleParams.toString()}`;
  
  // Outlook / Office 365
  const outlookParams = new URLSearchParams();
  outlookParams.set('subject', ev.titre);
  if (ev.description) outlookParams.set('body', ev.description);
  if (ev.lieu) outlookParams.set('location', ev.lieu);
  if (ev.adresse) outlookParams.set('location', ev.adresse);
  outlookParams.set('startdt', debutUTC);
  outlookParams.set('enddt', finUTC);
  outlookParams.set('allday', 'false');
  const outlook = `https://outlook.live.com/calendar/0/deeplink/compose?${outlookParams.toString()}`;
  
  // .ics data URI
  const icsContent = genererICS(ev);
  const ics = `data:text/calendar;charset=utf-8,${encoderURL(icsContent)}`;
  
  return { google, apple, outlook, ics };
}

/**
 * Génère un bouton HTML prêt à l'emploi (pour intégration rapide)
 */
export function genererBoutonCalendrier(ev: EvenementCalendrier, options: { 
  texte?: string; 
  classe?: string;
  inclureIcs?: boolean;
} = {}): string {
  const liens = genererLiensCalendrier(ev);
  const texte = options.texte || '📅 Ajouter au calendrier';
  const classe = options.classe || 'btn-calendrier';
  const inclureIcs = options.inclureIcs !== false;
  
  return `
<div class="${classe}">
  <button type="button" class="btn-calendrier-declencheur" aria-label="${texte}">${texte}</button>
  <div class="btn-calendrier-menu" role="menu">
    <a href="${liens.google}" target="_blank" rel="noopener" role="menuitem">Google Calendar</a>
    <a href="${liens.apple}" target="_blank" rel="noopener" role="menuitem">Apple Calendar</a>
    <a href="${liens.outlook}" target="_blank" rel="noopener" role="menuitem">Outlook</a>
    ${inclureIcs ? `<a href="${liens.ics}" download="${ev.titre.replace(/[^a-z0-9]/gi, '-')}.ics" role="menuitem">Télécharger .ics</a>` : ''}
  </div>
</div>`.trim();
}
