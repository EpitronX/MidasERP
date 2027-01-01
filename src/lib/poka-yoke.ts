/**
 * Détecteurs Poka-Yoke — alertes contextuelles anti-erreur
 * Helper PUR — logique de décision pure, aucune I/O
 */

export type AlertePokaYoke = {
  declenchee: boolean;
  code: string;
  message: string;
  severite: 'info' | 'attention' | 'critique';
  contexte: Record<string, unknown>;
};

export type ContextePokaYoke = {
  // Seuils 5× — ex: montant 5× la moyenne
  montant?: number;
  montantMoyenReference?: number;
  // Destinataires — ex: diffusion > 50
  nbDestinataires?: number;
  // Clôture — ex: tentative clôture avec lignes non lettrées
  lignesNonLettrees?: number;
  aDesLignesNonLettrees?: boolean;
  // Contexte libre
  [cle: string]: unknown;
};

const SEUIL_DECLENCHEMENT_5X = 5;
const SEUIL_DESTINATAIRES = 50;

/**
 * Vérifie le seuil 5× (montant inhabituel)
 * Déclenche si montant >= 5 * montantMoyenReference
 */
export function verifierSeuil5x(contexte: ContextePokaYoke): AlertePokaYoke | null {
  const { montant, montantMoyenReference } = contexte;
  
  if (typeof montant !== 'number' || typeof montantMoyenReference !== 'number') {
    return null;
  }
  
  if (montantMoyenReference <= 0) return null;
  
  const ratio = montant / montantMoyenReference;
  
  if (ratio >= SEUIL_DECLENCHEMENT_5X) {
    return {
      declenchee: true,
      code: 'POKA_5X_MONTANT',
      message: `Montant ${ratio.toFixed(1)}× la moyenne de référence (${montantMoyenReference.toLocaleString()} €) — confirmer ?`,
      severite: ratio >= 10 ? 'critique' : 'attention',
      contexte: { montant, montantMoyenReference, ratio },
    };
  }
  
  return null;
}

/**
 * Vérifie le nombre de destinataires (diffusion massive)
 * Déclenche si nbDestinataires > 50
 */
export function verifierDestinatairesMasse(contexte: ContextePokaYoke): AlertePokaYoke | null {
  const { nbDestinataires } = contexte;
  
  if (typeof nbDestinataires !== 'number') return null;
  
  if (nbDestinataires > SEUIL_DESTINATAIRES) {
    return {
      declenchee: true,
      code: 'POKA_DESTINATAIRES_MASSE',
      message: `Diffusion vers ${nbDestinataires} destinataires (> ${SEUIL_DESTINATAIRES}) — confirmer l'envoi ?`,
      severite: nbDestinataires > 200 ? 'critique' : 'attention',
      contexte: { nbDestinataires, seuil: SEUIL_DESTINATAIRES },
    };
  }
  
  return null;
}

/**
 * Vérifie la clôture avec lignes non lettrées
 * Déclenche si aDesLignesNonLettrees = true ou lignesNonLettres > 0
 */
export function verifierClotureNonLettres(contexte: ContextePokaYoke): AlertePokaYoke | null {
  const { lignesNonLettrees, aDesLignesNonLettrees } = contexte;
  
  const aNonLettres = aDesLignesNonLettrees === true || (typeof lignesNonLettrees === 'number' && lignesNonLettrees > 0);
  
  if (aNonLettres) {
    const nb = typeof lignesNonLettrees === 'number' ? lignesNonLettrees : 'inconnu';
    return {
      declenchee: true,
      code: 'POKA_CLOTURE_NON_LETTREES',
      message: `Clôture avec ${nb} ligne(s) non lettrée(s) — les écritures resteront ouvertes. Continuer ?`,
      severite: 'attention',
      contexte: { lignesNonLettrees: nb, aDesLignesNonLettrees: true },
    };
  }
  
  return null;
}

/**
 * Vérifie tous les détecteurs Poka-Yoke et retourne les alertes déclenchées
 * Ordre de priorité : critique > attention > info
 */
export function verifierTousPokaYoke(contexte: ContextePokaYoke): AlertePokaYoke[] {
  const alertes: AlertePokaYoke[] = [];
  
  const alerte5x = verifierSeuil5x(contexte);
  if (alerte5x) alertes.push(alerte5x);
  
  const alerteDest = verifierDestinatairesMasse(contexte);
  if (alerteDest) alertes.push(alerteDest);
  
  const alerteCloture = verifierClotureNonLettres(contexte);
  if (alerteCloture) alertes.push(alerteCloture);
  
  // Tri : critique en premier
  return alertes.sort((a, b) => {
    const ordre = { critique: 0, attention: 1, info: 2 };
    return ordre[a.severite] - ordre[b.severite];
  });
}

/**
 * Raccourci : true si au moins une alerte critique
 */
export function aAlerteCritique(contexte: ContextePokaYoke): boolean {
  return verifierTousPokaYoke(contexte).some(a => a.severite === 'critique');
}

/**
 * Raccourci : true si au moins une alerte (toute sévérité)
 */
export function aUneAlerte(contexte: ContextePokaYoke): boolean {
  return verifierTousPokaYoke(contexte).length > 0;
}