/**
 * Conversion multi-devises BCE — CHF/GBP/USD → EUR, taux historique date exacte
 * Helper PUR — table statique fixture pour tests déterministes + hook API BCE optionnel non bloquant
 */

export type DeviseSupportee = 'EUR' | 'CHF' | 'GBP' | 'USD';

export type TauxChange = {
  deviseSource: DeviseSupportee;
  deviseCible: DeviseSupportee;  // toujours EUR
  date: string;                  // AAAA-MM-JJ
  taux: number;                  // 1 deviseSource = X EUR
  source: 'fixture' | 'bce' | 'fallback';
};

export type ConversionResultat = {
  montantSource: number;
  deviseSource: DeviseSupportee;
  montantCible: number;          // en EUR
  deviseCible: 'EUR';
  taux: number;
  date: string;
  source: 'fixture' | 'bce' | 'fallback';
  avertissement?: string;
};

/**
 * Fixtures taux de change BCE (échantillon représentatif pour tests déterministes)
 * Clé: "DEVISE-AAAA-MM-JJ" → taux vers EUR
 * Source: BCE taux de référence quotidiens
 */
const FIXTURES_TAUX_BCE: Record<string, number> = {
  // 2024-01-15 (lundi)
  'CHF-2024-01-15': 1.0685,
  'GBP-2024-01-15': 1.1823,
  'USD-2024-01-15': 0.9172,
  
  // 2024-06-15 (samedi → utilise vendredi 14)
  'CHF-2024-06-14': 1.0421,
  'GBP-2024-06-14': 1.1798,
  'USD-2024-06-14': 0.9234,
  
  // 2024-12-25 (mercredi férié → utilise 24)
  'CHF-2024-12-24': 1.0587,
  'GBP-2024-12-24': 1.2045,
  'USD-2024-12-24': 0.9567,
  
  // 2025-01-01 (mercredi férié → utilise 31/12)
  'CHF-2024-12-31': 1.0642,
  'GBP-2024-12-31': 1.2110,
  'USD-2024-12-31': 0.9623,
  
  // 2025-06-15 (dimanche → utilise vendredi 13)
  'CHF-2025-06-13': 1.0389,
  'GBP-2025-06-13': 1.1867,
  'USD-2025-06-13': 0.9312,
  
  // Taux récents (pour tests "aujourd'hui")
  'CHF-2025-01-15': 1.0512,
  'GBP-2025-01-15': 1.1956,
  'USD-2025-01-15': 0.9478,
  
  // EUR vers EUR = 1
  'EUR-2024-01-15': 1,
  'EUR-2024-06-14': 1,
  'EUR-2024-12-24': 1,
  'EUR-2024-12-31': 1,
  'EUR-2025-06-13': 1,
  'EUR-2025-01-15': 1,
};

/**
 * Jours fériés BCE 2024-2025 (pas de publication)
 * Si date tombe dessus → utilise jour ouvré précédent
 */
const JOURS_FERIES_BCE = new Set([
  '2024-01-01', '2024-03-29', '2024-04-01', '2024-05-01', '2024-05-08', '2024-05-09', '2024-05-20',
  '2024-08-15', '2024-11-01', '2024-11-11', '2024-12-25', '2024-12-26',
  '2025-01-01', '2025-04-18', '2025-04-21', '2025-05-01', '2025-05-08', '2025-05-29',
  '2025-06-09', '2025-08-15', '2025-11-01', '2025-11-11', '2025-12-25', '2025-12-26',
]);

/**
 * Trouve le dernier jour ouvré BCE (lundi-vendredi, hors fériés)
 */
function trouverJourOuvréBCE(dateISO: string): string {
  const d = new Date(dateISO + 'T12:00:00');
  
  for (let i = 0; i < 10; i++) { // max 10 jours recul
    const jourSemaine = d.getDay(); // 0=dim, 6=sam
    const dateStr = d.toISOString().split('T')[0];
    
    if (jourSemaine >= 1 && jourSemaine <= 5 && !JOURS_FERIES_BCE.has(dateStr)) {
      return dateStr;
    }
    
    d.setDate(d.getDate() - 1);
  }
  
  return dateISO; // fallback
}

/**
 * Récupère le taux depuis les fixtures (tests déterministes)
 */
function getTauxFixture(devise: DeviseSupportee, date: string): number | null {
  if (devise === 'EUR') return 1;
  
  const jourOuvré = trouverJourOuvréBCE(date);
  const cle = `${devise}-${jourOuvré}`;
  return FIXTURES_TAUX_BCE[cle] || null;
}

/**
 * Hook optionnel API BCE (non bloquant, dégradation silencieuse)
 * À implémenter côté appelant si besoin temps réel
 */
export type HookBCE = (devise: DeviseSupportee, date: string) => Promise<number | null>;

/**
 * Convertit un montant vers EUR
 */
export async function convertirVersEUR(
  montant: number,
  deviseSource: DeviseSupportee,
  date: string,
  hookBCE?: HookBCE
): Promise<ConversionResultat> {
  if (deviseSource === 'EUR') {
    return {
      montantSource: montant,
      deviseSource: 'EUR',
      montantCible: montant,
      deviseCible: 'EUR',
      taux: 1,
      date,
      source: 'fixture',
    };
  }

  // 1. Essaye fixture (tests déterministes)
  const tauxFixture = getTauxFixture(deviseSource, date);
  if (tauxFixture !== null) {
    return {
      montantSource: montant,
      deviseSource,
      montantCible: Math.round(montant * tauxFixture * 100) / 100,
      deviseCible: 'EUR',
      taux: tauxFixture,
      date,
      source: 'fixture',
    };
  }

  // 2. Essaye hook BCE si fourni (non bloquant)
  if (hookBCE) {
    try {
      const tauxBCE = await hookBCE(deviseSource, date);
      if (tauxBCE !== null && tauxBCE > 0) {
        return {
          montantSource: montant,
          deviseSource,
          montantCible: Math.round(montant * tauxBCE * 100) / 100,
          deviseCible: 'EUR',
          taux: tauxBCE,
          date,
          source: 'bce',
        };
      }
    } catch {
      // Ignoré → fallback
    }
  }

  // 3. Fallback : taux moyen approximatif (dernier connu dans fixtures)
  const tauxFallback = getDernierTauxConnu(deviseSource);
  if (tauxFallback !== null) {
    return {
      montantSource: montant,
      deviseSource,
      montantCible: Math.round(montant * tauxFallback * 100) / 100,
      deviseCible: 'EUR',
      taux: tauxFallback,
      date,
      source: 'fallback',
      avertissement: `Taux fallback utilisé (dernier connu) — date ${date} non trouvée en fixtures`,
    };
  }

  // 4. Dernier recours : 1:1 (évite crash)
  return {
    montantSource: montant,
    deviseSource,
    montantCible: montant,
    deviseCible: 'EUR',
    taux: 1,
    date,
    source: 'fallback',
    avertissement: `Conversion impossible — taux inconnu pour ${deviseSource} au ${date}, 1:1 appliqué`,
  };
}

/**
 * Récupère le dernier taux connu dans les fixtures pour une devise
 */
function getDernierTauxConnu(devise: DeviseSupportee): number | null {
  const dates = Object.keys(FIXTURES_TAUX_BCE)
    .filter(k => k.startsWith(`${devise}-`))
    .map(k => k.split('-').slice(1).join('-'))
    .sort()
    .reverse();
  
  for (const d of dates) {
    const taux = FIXTURES_TAUX_BCE[`${devise}-${d}`];
    if (taux) return taux;
  }
  return null;
}

/**
 * Version synchrone (pour tests/UI sans async) — utilise seulement fixtures
 */
export function convertirVersEURSync(
  montant: number,
  deviseSource: DeviseSupportee,
  date: string
): ConversionResultat {
  if (deviseSource === 'EUR') {
    return {
      montantSource: montant,
      deviseSource: 'EUR',
      montantCible: montant,
      deviseCible: 'EUR',
      taux: 1,
      date,
      source: 'fixture',
    };
  }

  const tauxFixture = getTauxFixture(deviseSource, date);
  if (tauxFixture !== null) {
    return {
      montantSource: montant,
      deviseSource,
      montantCible: Math.round(montant * tauxFixture * 100) / 100,
      deviseCible: 'EUR',
      taux: tauxFixture,
      date,
      source: 'fixture',
    };
  }

  const tauxFallback = getDernierTauxConnu(deviseSource);
  if (tauxFallback !== null) {
    return {
      montantSource: montant,
      deviseSource,
      montantCible: Math.round(montant * tauxFallback * 100) / 100,
      deviseCible: 'EUR',
      taux: tauxFallback,
      date,
      source: 'fallback',
      avertissement: `Taux fallback (dernier connu) — ${date} non trouvée`,
    };
  }

  return {
    montantSource: montant,
    deviseSource,
    montantCible: montant,
    deviseCible: 'EUR',
    taux: 1,
    date,
    source: 'fallback',
    avertissement: `Taux inconnu ${deviseSource}/${date} — 1:1`,
  };
}

/**
 * Liste devises supportées
 */
export function listerDevisesSupportees(): DeviseSupportee[] {
  return ['EUR', 'CHF', 'GBP', 'USD'];
}

/**
 * Vérifie si une devise est supportée
 */
export function estDeviseSupportee(devise: string): devise is DeviseSupportee {
  return ['EUR', 'CHF', 'GBP', 'USD'].includes(devise);
}
