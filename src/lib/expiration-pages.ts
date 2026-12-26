const MS_PAR_JOUR = 24 * 60 * 60 * 1000;

function formaterDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

// Date d'expiration à fixer à la création d'une page, selon le palier du
// client (PAGES_PUBLIQUES_EXPIRATION_JOURS, injecté au conteneur ; absent
// = pas d'expiration, paliers payants).
export function calculerExpiration(
  joursValidite: number | null,
  maintenant: Date = new Date(),
): string | null {
  if (joursValidite === null) return null;
  return formaterDate(new Date(maintenant.getTime() + joursValidite * MS_PAR_JOUR));
}

// Une page sans date d'expiration n'expire jamais ; sinon expirée dès que
// la date est strictement passée.
export function estExpiree(expireLe: string | null, aujourdhui: Date = new Date()): boolean {
  if (expireLe === null) return false;
  return expireLe < formaterDate(aujourdhui);
}
