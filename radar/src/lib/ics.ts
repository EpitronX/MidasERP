// Connecteur ICS (incrément A) : lecture d'un flux calendrier public
// (Google Agenda, Infomaniak, etc.) et génération du flux public du Radar.
//
// Limite connue, à documenter : ce analyseur gère le sous-ensemble courant
// du format (VEVENT, SUMMARY, DTSTART, DTEND, UID, URL, déplis de lignes),
// pas la totalité de la RFC 5545 (pas de récurrence RRULE, pas de fuseaux
// horaires VTIMEZONE personnalisés). À étoffer si un flux réel échoue.

export interface EvenementIcs {
  uid: string | null;
  titre: string;
  date: string; // AAAA-MM-JJ
  heureMinutes: number | null;
  url: string | null;
}

function deplierLignes(texte: string): string[] {
  const brutes = texte.split(/\r\n|\n|\r/);
  const lignes: string[] = [];
  for (const ligne of brutes) {
    if ((ligne.startsWith(" ") || ligne.startsWith("\t")) && lignes.length > 0) {
      lignes[lignes.length - 1] += ligne.slice(1);
    } else {
      lignes.push(ligne);
    }
  }
  return lignes;
}

function parserDateIcs(valeur: string): { date: string; heureMinutes: number | null } {
  // Formats attendus : "20270115" ou "20270115T193000Z" ou "20270115T193000".
  const match = valeur.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2}))?/);
  if (!match) return { date: valeur, heureMinutes: null };
  const [, annee, mois, jour, heure, minute] = match;
  const date = `${annee}-${mois}-${jour}`;
  const heureMinutes = heure !== undefined ? parseInt(heure, 10) * 60 + parseInt(minute, 10) : null;
  return { date, heureMinutes };
}

export function parserIcs(contenu: string): EvenementIcs[] {
  const lignes = deplierLignes(contenu);
  const evenements: EvenementIcs[] = [];
  let enCours: Partial<EvenementIcs> & { date?: string } = {};
  let dansEvenement = false;

  for (const ligneBrute of lignes) {
    const ligne = ligneBrute.trim();
    if (ligne === "BEGIN:VEVENT") {
      dansEvenement = true;
      enCours = {};
      continue;
    }
    if (ligne === "END:VEVENT") {
      if (dansEvenement && enCours.titre && enCours.date) {
        evenements.push({
          uid: enCours.uid ?? null,
          titre: enCours.titre,
          date: enCours.date,
          heureMinutes: enCours.heureMinutes ?? null,
          url: enCours.url ?? null,
        });
      }
      dansEvenement = false;
      continue;
    }
    if (!dansEvenement) continue;

    const separateur = ligne.indexOf(":");
    if (separateur === -1) continue;
    const cleBrute = ligne.slice(0, separateur);
    const valeur = ligne.slice(separateur + 1);
    const cle = cleBrute.split(";")[0];

    if (cle === "SUMMARY") enCours.titre = valeur.replace(/\\,/g, ",").replace(/\\n/gi, " ");
    else if (cle === "DTSTART") {
      const { date, heureMinutes } = parserDateIcs(valeur);
      enCours.date = date;
      enCours.heureMinutes = heureMinutes;
    } else if (cle === "UID") enCours.uid = valeur;
    else if (cle === "URL") enCours.url = valeur;
  }

  return evenements;
}

interface EvenementPourFluxPublic {
  id: string;
  titre: string;
  date: string;
  heure: string | null; // "HH:MM:SS"
  lieuNom: string | null;
  ville: string | null;
  lienBilletterie: string | null;
}

function formaterDateIcs(date: string, heure: string | null): string {
  const jj = date.replace(/-/g, "");
  if (!heure) return `${jj}`;
  const [h, m] = heure.split(":");
  return `${jj}T${h}${m}00`;
}

function echapperTexteIcs(texte: string): string {
  return texte.replace(/([,;])/g, "\\$1");
}

// Génère un flux ICS public (liste blanche de champs uniquement, aucune
// donnée personnelle), pour que les clubs s'abonnent depuis leur agenda.
export function genererFluxIcsPublic(evenements: EvenementPourFluxPublic[]): string {
  const lignes = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//MIDAS Radar des plateaux//FR",
    "CALSCALE:GREGORIAN",
  ];

  for (const e of evenements) {
    const lieu = [e.lieuNom, e.ville].filter(Boolean).join(", ");
    lignes.push(
      "BEGIN:VEVENT",
      `UID:${e.id}@radar.midas-erp`,
      `DTSTAMP:${formaterDateIcs(new Date().toISOString().slice(0, 10), "00:00:00")}Z`,
      `DTSTART:${formaterDateIcs(e.date, e.heure)}`,
      `SUMMARY:${echapperTexteIcs(e.titre)}`,
      ...(lieu ? [`LOCATION:${echapperTexteIcs(lieu)}`] : []),
      ...(e.lienBilletterie ? [`URL:${e.lienBilletterie}`] : []),
      "END:VEVENT",
    );
  }

  lignes.push("END:VCALENDAR");
  return lignes.join("\r\n");
}
