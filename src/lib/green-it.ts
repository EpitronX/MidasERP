/**
 * Éco-conception Green IT — détection onglet masqué & métriques poids page
 * Helper PUR — logique decisionnelle testable, aucune I/O directe
 */

export type MetriquesGreenIT = {
  ongletVisible: boolean;
  poidsPageKo: number;
  seuilPoidsKo: number;
  pauseSyncRecommandee: boolean;
  raisonPause?: string;
};

export type ConfigGreenIT = {
  seuilPoidsPageKo: number;        // défaut 150 Ko
  pauseSyncSiMasque: boolean;      // défaut true
};

/**
 * Détermine si la synchronisation (polling, WebSocket, auto-save) doit être mise en pause
 * Basé sur Page Visibility API (document.visibilityState) + poids page
 * Logique pure : reçoit l'état visibilité + métriques, retourne décision
 */
export function evaluerPauseSync(
  ongletVisible: boolean,
  poidsPageKo: number,
  config: Partial<ConfigGreenIT> = {}
): MetriquesGreenIT {
  const cfg: ConfigGreenIT = {
    seuilPoidsPageKo: config.seuilPoidsPageKo ?? 150,
    pauseSyncSiMasque: config.pauseSyncSiMasque ?? true,
  };

  let pauseSyncRecommandee = false;
  let raisonPause: string | undefined;

  // Règle 1 : onglet masqué → pause sync si configuré
  if (!ongletVisible && cfg.pauseSyncSiMasque) {
    pauseSyncRecommandee = true;
    raisonPause = 'Onglet masqué (document.visibilityState === "hidden")';
  }

  // Règle 2 : page trop lourde (> seuil) → pause sync pour économiser CPU/batterie
  if (poidsPageKo > cfg.seuilPoidsPageKo) {
    pauseSyncRecommandee = true;
    const raisonPoids = `Poids page ${poidsPageKo} Ko > seuil ${cfg.seuilPoidsPageKo} Ko`;
    raisonPause = raisonPause ? `${raisonPause} ; ${raisonPoids}` : raisonPoids;
  }

  return {
    ongletVisible,
    poidsPageKo,
    seuilPoidsKo: cfg.seuilPoidsPageKo,
    pauseSyncRecommandee,
    raisonPause,
  };
}

/**
 * Calcule le poids estimé d'une page à partir des ressources (HTML + CSS + JS + images)
 * Logique pure : reçoit tableau de tailles en octets, retourne Ko
 */
export function calculerPoidsPage(ressourcesOctets: number[]): number {
  const totalOctets = ressourcesOctets.reduce((sum, taille) => sum + (taille > 0 ? taille : 0), 0);
  return Math.round(totalOctets / 1024); // Ko
}

/**
 * Estime le poids à partir de métriques navigateur (PerformanceResourceTiming)
 * Logique pure : reçoit entries, retourne Ko
 */
export function estimerPoidsDepuisPerformance(entries: PerformanceResourceTiming[]): number {
  if (!entries || entries.length === 0) return 0;
  
  let totalOctets = 0;
  for (const entry of entries) {
    // transferSize = taille réelle transférée (compressée), 0 si cache
    // encodedBodySize = taille compressée reçue
    // decodedBodySize = taille décompressée
    const taille = entry.transferSize || entry.encodedBodySize || entry.decodedBodySize || 0;
    totalOctets += taille;
  }
  
  return Math.round(totalOctets / 1024);
}

/**
 * Génère un rapport Green IT pour logging/monitoring
 */
export function genererRapportGreenIT(metriques: MetriquesGreenIT): string {
  const lignes = [
    `Green IT — ${metriques.ongletVisible ? 'Visible' : 'Masqué'}`,
    `Poids page: ${metriques.poidsPageKo} Ko (seuil: ${metriques.seuilPoidsKo} Ko)`,
    `Pause sync: ${metriques.pauseSyncRecommandee ? 'OUI' : 'NON'}`,
  ];
  if (metriques.raisonPause) lignes.push(`Raison: ${metriques.raisonPause}`);
  return lignes.join(' | ');
}

/**
 * Seuil recommandé pour alerte "page lourde" (pour CI/monitoring)
 */
export const SEUIL_PAGE_LOURDE_KO = 150;

/**
 * Vérifie si une page dépasse le seuil écologique
 */
export function estPageLourde(poidsPageKo: number, seuil: number = SEUIL_PAGE_LOURDE_KO): boolean {
  return poidsPageKo > seuil;
}