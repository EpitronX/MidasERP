// coord-automation.ts — Automatisation daemons coordination
// Projet : 

interface DaemonConfig {
  enabled: boolean;
  [key: string]: unknown;
}

const daemons: Record<string, DaemonConfig> = {

};

export function listDaemons(): Array<{ name: string } & DaemonConfig> {
  return Object.entries(daemons).map(([name, d]) => ({ name, ...d }));
}

export function isEnabled(name: string): boolean {
  return !!daemons[name]?.enabled;
}

/**
 * Force un horodatage ISO vers le format UTC strict (AAAA-MM-JJTHH:mm:ssZ).
 * Si la valeur n'est pas un horodatage ISO valide, la retourne inchangée.
 */
export function forcerUTC(valeur: string): string {
  const trimmed = valeur.trim();
  // Détecter un format ISO 8601 (avec ou sans fuseau, avec ou sans millisecondes)
  const isoRegex = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?(?:Z|[+-]\d{2}:?\d{2})?$/;
  if (!isoRegex.test(trimmed)) {
    return valeur;
  }
  const date = new Date(trimmed);
  if (isNaN(date.getTime())) {
    return valeur;
  }
  // Retourner en UTC strict : AAAA-MM-JJTHH:mm:ssZ
  return date.toISOString().replace(/\.\d{3}Z$/, "Z");
}

console.log("Daemons coordination:", listDaemons().map((d) => d.name + (d.enabled ? " (on)" : " (off)")).join(", "));