/**
 * Alerte météo événements extérieurs — logique de décision Open-Meteo
 * Helper PUR — logique décisionnelle pure testable, fetch non bloquant documenté
 */

export type PrevisionMeteo = {
  date: string;                 // AAAA-MM-JJ
  temperatureMin: number;       // °C
  temperatureMax: number;       // °C
  probabilitePluie: number;     // 0-100 %
  precipitationMm: number;      // mm
  ventKmh: number;              // km/h
  codeMeteo: number;            // code WMO
  description: string;          // ex: "Pluie légère"
};

export type ConfigAlerteMeteo = {
  seuilProbabilitePluie: number;    // défaut 60%
  seuilPrecipitationMm: number;     // défaut 5 mm
  seuilVentKmh: number;             // défaut 50 km/h
  seuilTemperatureMin: number;      // défaut 5°C
  heuresAvantEvenement: number;     // J-5 = 120h
};

export type RecommandationMeteo = {
  action: 'maintenir' | 'repli' | 'annuler' | 'surveiller';
  niveau: 'vert' | 'jaune' | 'orange' | 'rouge';
  message: string;
  details: {
    probabilitePluie: number;
    precipitationMm: number;
    ventKmh: number;
    temperatureMin: number;
    facteursDeclenchants: string[];
  };
};

const CONFIG_DEFAUT: ConfigAlerteMeteo = {
  seuilProbabilitePluie: 60,
  seuilPrecipitationMm: 5,
  seuilVentKmh: 50,
  seuilTemperatureMin: 5,
  heuresAvantEvenement: 120, // 5 jours
};

const ORDRE_NIVEAU: Record<RecommandationMeteo['niveau'], number> = {
  vert: 0,
  jaune: 1,
  orange: 2,
  rouge: 3,
};

function _escaladerNiveau(
  niveauActuel: RecommandationMeteo['niveau'],
  actionActuelle: RecommandationMeteo['action'],
  nouveauNiveau: RecommandationMeteo['niveau'],
  nouvelleAction: RecommandationMeteo['action']
): { niveau: RecommandationMeteo['niveau']; action: RecommandationMeteo['action'] } {
  if (ORDRE_NIVEAU[nouveauNiveau] > ORDRE_NIVEAU[niveauActuel]) {
    return { niveau: nouveauNiveau, action: nouvelleAction };
  }
  return { niveau: niveauActuel, action: actionActuelle };
}

/**
 * Codes WMO météo (simplifiés)
 */
const CODES_METEO_PERTURBES = new Set([
  51, 53, 55, 56, 57, // bruine
  61, 63, 65, 66, 67, // pluie
  80, 81, 82,         // averses
  95, 96, 99,         // orages
]);

/**
 * Évalue la météo pour un événement extérieur
 * Logique pure : reçoit prévision + config, retourne recommandation
 */
export function evaluerMeteoEvenement(
  prevision: PrevisionMeteo,
  config: Partial<ConfigAlerteMeteo> = {}
): RecommandationMeteo {
  const cfg = { ...CONFIG_DEFAUT, ...config };
  const facteurs: string[] = [];
  
  let niveau: RecommandationMeteo['niveau'] = 'vert';
  let action: RecommandationMeteo['action'] = 'maintenir';
  
  // Facteur 1 : Probabilité pluie
  if (prevision.probabilitePluie >= cfg.seuilProbabilitePluie) {
    facteurs.push(`Pluie ${prevision.probabilitePluie}% (seuil ${cfg.seuilProbabilitePluie}%)`);
    if (prevision.probabilitePluie >= 80) {
      niveau = 'orange';
      action = 'repli';
    } else if (niveau === 'vert') {
      niveau = 'jaune';
      action = 'surveiller';
    }
  }
  
  // Facteur 2 : Précipitations attendues
  if (prevision.precipitationMm >= cfg.seuilPrecipitationMm) {
    facteurs.push(`Précipitations ${prevision.precipitationMm}mm (seuil ${cfg.seuilPrecipitationMm}mm)`);
    if (prevision.precipitationMm >= 20) {
      niveau = 'orange';
      action = 'repli';
    } else if (niveau === 'vert') {
      niveau = 'jaune';
      action = 'surveiller';
    }
  }
  
  // Facteur 3 : Vent fort
  if (prevision.ventKmh >= cfg.seuilVentKmh) {
    facteurs.push(`Vent ${prevision.ventKmh}km/h (seuil ${cfg.seuilVentKmh}km/h)`);
    if (prevision.ventKmh >= 80) {
      niveau = 'rouge';
      action = 'annuler';
    } else if (prevision.ventKmh >= 65) {
      niveau = 'orange';
      action = 'repli';
    } else if (niveau === 'vert') {
      niveau = 'jaune';
      action = 'surveiller';
    }
  }
  
  // Facteur 4 : Froid excessif
  if (prevision.temperatureMin <= cfg.seuilTemperatureMin) {
    facteurs.push(`Température min ${prevision.temperatureMin}°C (seuil ${cfg.seuilTemperatureMin}°C)`);
    if (prevision.temperatureMin <= 0) {
      if (niveau !== 'rouge') {
        niveau = 'orange';
        action = 'repli';
      }
    } else if (niveau === 'vert') {
      niveau = 'jaune';
      action = 'surveiller';
    }
  }
  
  // Facteur 5 : Code météo perturbé
  if (CODES_METEO_PERTURBES.has(prevision.codeMeteo)) {
    facteurs.push(`Code météo ${prevision.codeMeteo} (${prevision.description})`);
    if ([95, 96, 99].includes(prevision.codeMeteo)) {
      niveau = 'rouge';
      action = 'annuler';
    } else if (niveau === 'vert') {
      niveau = 'jaune';
      action = 'surveiller';
    }
  }
  
  // Message selon action
  let message: string;
  switch (action) {
    case 'annuler':
      message = `🔴 ANNULATION recommandée : conditions dangereuses (${facteurs.join(', ')})`;
      break;
    case 'repli':
      message = `🟠 REPLI SALLE recommandé : météo défavorable (${facteurs.join(', ')})`;
      break;
    case 'surveiller':
      message = `🟡 SURVEILLANCE renforcée : risque météo (${facteurs.join(', ')})`;
      break;
    default:
      message = `🟢 MAINTIEN : conditions favorables`;
  }
  
  return {
    action,
    niveau,
    message,
    details: {
      probabilitePluie: prevision.probabilitePluie,
      precipitationMm: prevision.precipitationMm,
      ventKmh: prevision.ventKmh,
      temperatureMin: prevision.temperatureMin,
      facteursDeclenchants: facteurs,
    },
  };
}

/**
 * Version pour prévisions multi-jours (prend le pire jour dans la fenêtre)
 */
export function evaluerMeteoFenetre(
  previsions: PrevisionMeteo[],
  config: Partial<ConfigAlerteMeteo> = {}
): RecommandationMeteo {
  if (previsions.length === 0) {
    return {
      action: 'maintenir',
      niveau: 'vert',
      message: '🟢 MAINTIEN : aucune prévision disponible',
      details: { probabilitePluie: 0, precipitationMm: 0, ventKmh: 0, temperatureMin: 20, facteursDeclenchants: [] },
    };
  }
  
  // Évalue chaque jour, garde le pire niveau
  const evaluations = previsions.map(p => evaluerMeteoEvenement(p, config));
  
  const ordreNiveau = { vert: 0, jaune: 1, orange: 2, rouge: 3 };
  const pire = evaluations.reduce((max, curr) => 
    ordreNiveau[curr.niveau] > ordreNiveau[max.niveau] ? curr : max
  );
  
  // Combine les facteurs de tous les jours
  const tousFacteurs = evaluations.flatMap(e => e.details.facteursDeclenchants);
  
  return {
    ...pire,
    details: {
      ...pire.details,
      facteursDeclenchants: [...new Set(tousFacteurs)], // dédoublonné
    },
  };
}

/**
 * Hook FETCH Open-Meteo (non bloquant, à utiliser côté client/serveur)
 * Dégradation silencieuse : retourne null si échec
 * 
 * Exemple d'utilisation :
 * ```ts
 * const prevision = await fetchPrevisionOpenMeteo(lat, lon, dateEvenement);
 * if (prevision) {
 *   const reco = evaluerMeteoEvenement(prevision);
 *   // ...
 * }
 * ```
 */
export async function fetchPrevisionOpenMeteo(
  latitude: number,
  longitude: number,
  dateDebut: string,    // AAAA-MM-JJ
  dateFin: string       // AAAA-MM-JJ
): Promise<PrevisionMeteo[] | null> {
  try {
    const params = new URLSearchParams({
      latitude: latitude.toString(),
      longitude: longitude.toString(),
      start_date: dateDebut,
      end_date: dateFin,
      daily: ['temperature_2m_max', 'temperature_2m_min', 'precipitation_probability_max', 'precipitation_sum', 'windspeed_10m_max', 'weathercode'].join(','),
      timezone: 'auto',
    });
    
    const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`, {
      // Timeout court pour non-bloquant
      signal: AbortSignal.timeout(5000),
    });
    
    if (!response.ok) return null;
    
    const data = await response.json();
    if (!data.daily?.time) return null;
    
    return data.daily.time.map((date: string, i: number) => ({
      date,
      temperatureMin: data.daily.temperature_2m_min[i],
      temperatureMax: data.daily.temperature_2m_max[i],
      probabilitePluie: data.daily.precipitation_probability_max[i],
      precipitationMm: data.daily.precipitation_sum[i],
      ventKmh: Math.round(data.daily.windspeed_10m_max[i] * 3.6), // m/s → km/h
      codeMeteo: data.daily.weathercode[i],
      description: getDescriptionWMO(data.daily.weathercode[i]),
    }));
  } catch {
    // Dégradation silencieuse : réseau, timeout, parsing...
    return null;
  }
}

/**
 * Description lisible code WMO
 */
function getDescriptionWMO(code: number): string {
  const descriptions: Record<number, string> = {
    0: 'Ciel dégagé', 1: 'Principalement dégagé', 2: 'Partiellement nuageux', 3: 'Couvert',
    45: 'Brouillard', 48: 'Brouillard givrant',
    51: 'Bruine légère', 53: 'Bruine modérée', 55: 'Bruine dense', 56: 'Bruine givrante légère', 57: 'Bruine givrante dense',
    61: 'Pluie légère', 63: 'Pluie modérée', 65: 'Pluie forte', 66: 'Pluie givrante légère', 67: 'Pluie givrante forte',
    71: 'Neige légère', 73: 'Neige modérée', 75: 'Neige forte', 77: 'Grains de neige',
    80: 'Averses légères', 81: 'Averses modérées', 82: 'Averses violentes',
    95: 'Orage', 96: 'Orage avec grêle légère', 99: 'Orage avec grêle forte',
  };
  return descriptions[code] || `Code ${code}`;
}

/**
 * Configuration par défaut exportée pour tests
 */
export { CONFIG_DEFAUT };
