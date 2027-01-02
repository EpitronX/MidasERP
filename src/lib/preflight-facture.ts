/**
 * Pré-flight vérification devis/facture — contrôles auto avant validation
 * Helper PUR — aucune I/O, aucune dépendance externe
 */

export type LigneFacture = {
  id: string;
  designation: string;
  quantite: number;
  prixUnitaireHT: number;
  tauxTVA: number;        // 0, 2.1, 5.5, 10, 20
  remisePourcent?: number; // 0-100
};

export type FacturePreflight = {
  numero?: string;
  dateEmission: string;       // AAAA-MM-JJ
  dateEcheance?: string;      // AAAA-MM-JJ
  lignes: LigneFacture[];
  mentionsLegales: string[];  // ex: ["TVA non applicable art. 293 B CGI", "Paiement 30 jours"]
  client: {
    nom: string;
    siret?: string;
    adresse?: string;
  };
  fournisseur?: {             // si facture fournisseur
    nom: string;
    siret?: string;
  };
};

export type ControlePreflight = {
  code: string;
  passe: boolean;
  severite: 'bloquant' | 'avertissement' | 'info';
  message: string;
  champ?: string;             // champ concerné (ex: "lignes[2].prixUnitaireHT")
  valeur?: unknown;           // valeur problématique
};

export type RapportPreflight = {
  valide: boolean;            // true si aucun bloquant
  controles: ControlePreflight[];
  nbBloquants: number;
  nbAvertissements: number;
  nbInfos: number;
};

const TAUX_TVA_AUTORISES = [0, 2.1, 5.5, 10, 20];
const MENTIONS_OBLIGATOIRES_FR = [
  'TVA',
  'SIRET',
  'adresse',
  'numéro',
  'date',
  'échéance',
  'paiement',
];

/**
 * Vérifie les lignes : montant 0, TVA invalide, quantité négative, remise > 100
 */
function controlerLignes(lignes: LigneFacture[]): ControlePreflight[] {
  const controles: ControlePreflight[] = [];
  
  lignes.forEach((ligne, idx) => {
    const prefix = `lignes[${idx}]`;
    
    // Ligne à 0€
    const montantHT = ligne.quantite * ligne.prixUnitaireHT * (1 - (ligne.remisePourcent || 0) / 100);
    if (montantHT <= 0) {
      controles.push({
        code: 'PREFLIGHT_LIGNE_MONTANT_NUL',
        passe: false,
        severite: 'avertissement',
        message: `Ligne "${ligne.designation}" : montant HT nul ou négatif (${montantHT.toFixed(2)} €)`,
        champ: `${prefix}.prixUnitaireHT`,
        valeur: montantHT,
      });
    }
    
    // TVA invalide
    if (!TAUX_TVA_AUTORISES.includes(ligne.tauxTVA)) {
      controles.push({
        code: 'PREFLIGHT_TVA_INVALIDE',
        passe: false,
        severite: 'bloquant',
        message: `Ligne "${ligne.designation}" : taux TVA ${ligne.tauxTVA}% non autorisé (attendu: ${TAUX_TVA_AUTORISES.join(', ')}%)`,
        champ: `${prefix}.tauxTVA`,
        valeur: ligne.tauxTVA,
      });
    }
    
    // Quantité négative
    if (ligne.quantite < 0) {
      controles.push({
        code: 'PREFLIGHT_QUANTITE_NEGATIVE',
        passe: false,
        severite: 'bloquant',
        message: `Ligne "${ligne.designation}" : quantité négative (${ligne.quantite})`,
        champ: `${prefix}.quantite`,
        valeur: ligne.quantite,
      });
    }
    
    // Remise > 100%
    if ((ligne.remisePourcent || 0) > 100) {
      controles.push({
        code: 'PREFLIGHT_REMISE_EXCESSIVE',
        passe: false,
        severite: 'bloquant',
        message: `Ligne "${ligne.designation}" : remise ${ligne.remisePourcent}% > 100%`,
        champ: `${prefix}.remisePourcent`,
        valeur: ligne.remisePourcent,
      });
    }
    
    // Prix unitaire négatif
    if (ligne.prixUnitaireHT < 0) {
      controles.push({
        code: 'PREFLIGHT_PRIX_NEGATIF',
        passe: false,
        severite: 'bloquant',
        message: `Ligne "${ligne.designation}" : prix unitaire HT négatif (${ligne.prixUnitaireHT})`,
        champ: `${prefix}.prixUnitaireHT`,
        valeur: ligne.prixUnitaireHT,
      });
    }
  });
  
  return controles;
}

/**
 * Vérifie les dates : échéance < aujourd'hui, date émission future
 */
function controlerDates(facture: FacturePreflight): ControlePreflight[] {
  const controles: ControlePreflight[] = [];
  const aujourdhui = new Date();
  aujourdhui.setHours(0, 0, 0, 0);
  
  // Date émission
  const dateEmission = new Date(facture.dateEmission + 'T00:00:00');
  if (isNaN(dateEmission.getTime())) {
    controles.push({
      code: 'PREFLIGHT_DATE_EMISSION_INVALIDE',
      passe: false,
      severite: 'bloquant',
      message: `Date d'émission invalide: ${facture.dateEmission}`,
      champ: 'dateEmission',
      valeur: facture.dateEmission,
    });
  } else if (dateEmission > aujourdhui) {
    controles.push({
      code: 'PREFLIGHT_DATE_EMISSION_FUTURE',
      passe: false,
      severite: 'avertissement',
      message: `Date d'émission dans le futur (${facture.dateEmission})`,
      champ: 'dateEmission',
      valeur: facture.dateEmission,
    });
  }
  
  // Date échéance
  if (facture.dateEcheance) {
    const dateEcheance = new Date(facture.dateEcheance + 'T00:00:00');
    if (isNaN(dateEcheance.getTime())) {
      controles.push({
        code: 'PREFLIGHT_DATE_ECHEANCE_INVALIDE',
        passe: false,
        severite: 'bloquant',
        message: `Date d'échéance invalide: ${facture.dateEcheance}`,
        champ: 'dateEcheance',
        valeur: facture.dateEcheance,
      });
    } else {
      if (dateEcheance < dateEmission) {
        controles.push({
          code: 'PREFLIGHT_ECHEANCE_AVANT_EMISSION',
          passe: false,
          severite: 'bloquant',
          message: `Échéance (${facture.dateEcheance}) antérieure à l'émission (${facture.dateEmission})`,
          champ: 'dateEcheance',
          valeur: facture.dateEcheance,
        });
      }
      if (dateEcheance < aujourdhui) {
        controles.push({
          code: 'PREFLIGHT_ECHEANCE_DEPASSEE',
          passe: false,
          severite: 'avertissement',
          message: `Échéance dépassée depuis ${Math.ceil((aujourdhui.getTime() - dateEcheance.getTime()) / 86400000)} jour(s) (${facture.dateEcheance})`,
          champ: 'dateEcheance',
          valeur: facture.dateEcheance,
        });
      }
    }
  } else {
    controles.push({
      code: 'PREFLIGHT_ECHEANCE_MANQUANTE',
      passe: false,
      severite: 'avertissement',
      message: 'Date d\'échéance non renseignée',
      champ: 'dateEcheance',
    });
  }
  
  return controles;
}

/**
 * Vérifie les mentions légales obligatoires
 */
function controlerMentionsLegales(facture: FacturePreflight): ControlePreflight[] {
  const controles: ControlePreflight[] = [];
  const mentions = facture.mentionsLegales.map(m => m.toLowerCase());
  
  // Vérification présence mots-clés obligatoires
  for (const motCle of MENTIONS_OBLIGATOIRES_FR) {
    const trouve = mentions.some(m => m.includes(motCle.toLowerCase()));
    if (!trouve) {
      controles.push({
        code: 'PREFLIGHT_MENTION_MANQUANTE',
        passe: false,
        severite: 'avertissement',
        message: `Mention légale probable manquante: "${motCle}"`,
        champ: 'mentionsLegales',
      });
    }
  }
  
  // SIRET client si fourni
  if (facture.client.siret) {
    const siret = facture.client.siret.replace(/\s/g, '');
    if (!/^\d{14}$/.test(siret)) {
      controles.push({
        code: 'PREFLIGHT_SIRET_CLIENT_INVALIDE',
        passe: false,
        severite: 'avertissement',
        message: `SIRET client invalide (14 chiffres attendus): ${facture.client.siret}`,
        champ: 'client.siret',
        valeur: facture.client.siret,
      });
    }
  }
  
  // SIRET fournisseur si fourni
  if (facture.fournisseur?.siret) {
    const siret = facture.fournisseur.siret.replace(/\s/g, '');
    if (!/^\d{14}$/.test(siret)) {
      controles.push({
        code: 'PREFLIGHT_SIRET_FOURNISSEUR_INVALIDE',
        passe: false,
        severite: 'avertissement',
        message: `SIRET fournisseur invalide (14 chiffres attendus): ${facture.fournisseur.siret}`,
        champ: 'fournisseur.siret',
        valeur: facture.fournisseur.siret,
      });
    }
  }
  
  return controles;
}

/**
 * Vérifie la cohérence globale (totaux, numéro)
 */
function controlerGlobal(facture: FacturePreflight): ControlePreflight[] {
  const controles: ControlePreflight[] = [];
  
  // Au moins une ligne
  if (!facture.lignes || facture.lignes.length === 0) {
    controles.push({
      code: 'PREFLIGHT_AUCUNE_LIGNE',
      passe: false,
      severite: 'bloquant',
      message: 'Aucune ligne de facture',
      champ: 'lignes',
    });
  }
  
  // Numéro facture (format basique)
  if (facture.numero && facture.numero.trim().length < 3) {
    controles.push({
      code: 'PREFLIGHT_NUMERO_COURT',
      passe: false,
      severite: 'info',
      message: `Numéro de facture très court: "${facture.numero}"`,
      champ: 'numero',
      valeur: facture.numero,
    });
  }
  
  // Client sans nom
  if (!facture.client?.nom?.trim()) {
    controles.push({
      code: 'PREFLIGHT_CLIENT_SANS_NOM',
      passe: false,
      severite: 'bloquant',
      message: 'Client sans nom',
      champ: 'client.nom',
    });
  }
  
  return controles;
}

/**
 * Lance tous les contrôles pré-flight
 */
export function verifierPreflightFacture(facture: FacturePreflight): RapportPreflight {
  const tousControles: ControlePreflight[] = [
    ...controlerGlobal(facture),
    ...controlerLignes(facture.lignes),
    ...controlerDates(facture),
    ...controlerMentionsLegales(facture),
  ];
  
  const nbBloquants = tousControles.filter(c => c.severite === 'bloquant' && !c.passe).length;
  const nbAvertissements = tousControles.filter(c => c.severite === 'avertissement' && !c.passe).length;
  const nbInfos = tousControles.filter(c => c.severite === 'info' && !c.passe).length;
  
  return {
    valide: nbBloquants === 0,
    controles: tousControles,
    nbBloquants,
    nbAvertissements,
    nbInfos,
  };
}

/**
 * Raccourci : true si prêt à valider (aucun bloquant)
 */
export function estPretAValider(facture: FacturePreflight): boolean {
  return verifierPreflightFacture(facture).valide;
}

/**
 * Génère un résumé texte pour UI
 */
export function resumerPreflight(rapport: RapportPreflight): string {
  if (rapport.valide) return '✅ Pré-flight OK — prêt à valider';
  
  const parties = [];
  if (rapport.nbBloquants) parties.push(`🔴 ${rapport.nbBloquants} bloquant(s)`);
  if (rapport.nbAvertissements) parties.push(`🟠 ${rapport.nbAvertissements} avertissement(s)`);
  if (rapport.nbInfos) parties.push(`🔵 ${rapport.nbInfos} info(s)`);
  
  return parties.join(' | ');
}
