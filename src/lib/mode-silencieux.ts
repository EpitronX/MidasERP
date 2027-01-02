/**
 * Mode silencieux pendant événements — bascule alertes sonores pendant horaires effectifs
 * Helper PUR — logique fenêtres horaires
 */

export type FenetreHoraire = {
  debut: string;      // HH:MM
  fin: string;        // HH:MM
  joursSemaine?: number[]; // 0=dim..6=sam, défaut tous
  fuseauHoraire?: string;  // IANA, défaut Europe/Paris
};

export type ConfigModeSilencieux = {
  fenetres: FenetreHoraire[];     // plages horaires événement
  margeAvantMinutes: number;      // défaut 15 min avant
  margeApresMinutes: number;      // défaut 15 min après
};

export type EtatModeSilencieux = {
  actif: boolean;
  raison: string | null;          // ex: "Événement en cours (14:30-16:30)"
  prochaineFenetre: FenetreHoraire | null;
  tempsAvantProchaineMinutes: number | null;
};

/**
 * Vérifie si une date tombe dans une fenêtre horaire (avec marges)
 */
function dansFenetre(
  date: Date,
  fenetre: FenetreHoraire,
  margeAvant: number,
  margeApres: number
): boolean {
  const jourSemaine = date.getDay(); // 0=dim
  if (fenetre.joursSemaine && !fenetre.joursSemaine.includes(jourSemaine)) {
    return false;
  }
  
  const [hDeb, mDeb] = fenetre.debut.split(':').map(Number);
  const [hFin, mFin] = fenetre.fin.split(':').map(Number);
  
  const debutMs = new Date(date).setHours(hDeb, mDeb - margeAvant, 0, 0);
  const finMs = new Date(date).setHours(hFin, mFin + margeApres, 0, 0);
  const maintenantMs = date.getTime();
  
  return maintenantMs >= debutMs && maintenantMs <= finMs;
}

/**
 * Trouve la prochaine fenêtre future
 */
function trouverProchaineFenetre(
  date: Date,
  fenetres: FenetreHoraire[],
  margeAvant: number
): { fenetre: FenetreHoraire; debutMs: number } | null {
  let plusProche: { fenetre: FenetreHoraire; debutMs: number } | null = null;
  
  for (const fenetre of fenetres) {
    const jourSemaine = date.getDay();
    if (fenetre.joursSemaine && !fenetre.joursSemaine.includes(jourSemaine)) continue;
    
    const [hDeb, mDeb] = fenetre.debut.split(':').map(Number);
    let debutMs = new Date(date).setHours(hDeb, mDeb - margeAvant, 0, 0);
    
    // Si déjà passé aujourd'hui, cherche prochaine occurrence (dans 7 jours max)
    if (debutMs <= date.getTime()) {
      for (let i = 1; i <= 7; i++) {
        const testDate = new Date(date);
        testDate.setDate(testDate.getDate() + i);
        if (!fenetre.joursSemaine || fenetre.joursSemaine.includes(testDate.getDay())) {
          debutMs = testDate.setHours(hDeb, mDeb - margeAvant, 0, 0);
          break;
        }
      }
    }
    
    if (debutMs > date.getTime() && (!plusProche || debutMs < plusProche.debutMs)) {
      plusProche = { fenetre, debutMs };
    }
  }
  
  return plusProche;
}

/**
 * Évalue l'état du mode silencieux à un instant donné
 */
export function evaluerModeSilencieux(
  config: ConfigModeSilencieux,
  maintenant: Date = new Date()
): EtatModeSilencieux {
  const { fenetres, margeAvantMinutes = 15, margeApresMinutes = 15 } = config;
  
  // Vérifie si dans une fenêtre active
  for (const fenetre of fenetres) {
    if (dansFenetre(maintenant, fenetre, margeAvantMinutes, margeApresMinutes)) {
      return {
        actif: true,
        raison: `Événement en cours (${fenetre.debut}-${fenetre.fin})`,
        prochaineFenetre: null,
        tempsAvantProchaineMinutes: null,
      };
    }
  }
  
  // Pas actif : cherche prochaine fenêtre
  const prochaine = trouverProchaineFenetre(maintenant, fenetres, margeAvantMinutes);
  
  if (prochaine) {
    const diffMinutes = Math.round((prochaine.debutMs - maintenant.getTime()) / 60000);
    return {
      actif: false,
      raison: null,
      prochaineFenetre: prochaine.fenetre,
      tempsAvantProchaineMinutes: diffMinutes,
    };
  }
  
  return {
    actif: false,
    raison: 'Aucun événement programmé',
    prochaineFenetre: null,
    tempsAvantProchaineMinutes: null,
  };
}

/**
 * Version simplifiée : true si mode silencieux actif
 */
export function estModeSilencieuxActif(config: ConfigModeSilencieux, maintenant: Date = new Date()): boolean {
  return evaluerModeSilencieux(config, maintenant).actif;
}

/**
 * Génère config depuis liste événements (format simplifié)
 */
export function genererConfigDepuisEvenements(
  evenements: Array<{
    dateDebut: string;    // AAAA-MM-JJ
    heureDebut: string;   // HH:MM
    heureFin: string;     // HH:MM
    recurrente?: boolean; // true = tous les jours même heure
  }>
): ConfigModeSilencieux {
  const fenetres: FenetreHoraire[] = evenements.map(ev => ({
    debut: ev.heureDebut,
    fin: ev.heureFin,
    joursSemaine: ev.recurrente ? undefined : [new Date(ev.dateDebut + 'T00:00:00').getDay()],
  }));
  
  return { fenetres, margeAvantMinutes: 15, margeApresMinutes: 15 };
}

/**
 * Formate état pour affichage UI
 */
export function formaterEtatSilencieux(etat: EtatModeSilencieux): string {
  if (etat.actif) {
    return `🔇 ${etat.raison}`;
  }
  if (etat.prochaineFenetre && etat.tempsAvantProchaineMinutes !== null) {
    const h = Math.floor(etat.tempsAvantProchaineMinutes / 60);
    const m = etat.tempsAvantProchaineMinutes % 60;
    const delai = h > 0 ? `${h}h${m.toString().padStart(2, '0')}` : `${m}min`;
    return `🔔 Prochain dans ${delai} (${etat.prochaineFenetre.debut}-${etat.prochaineFenetre.fin})`;
  }
  return '🔔 Aucun événement programmé';
}
