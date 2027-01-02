// Code d'erreur Postgres pour une violation de contrainte de clé étrangère.
const CODE_CONTRAINTE_FK = "23503";
const CODE_VIOLATION_UNICITE = "23505";

function estErreurPostgres(erreur: unknown, code: string): boolean {
  if (typeof erreur !== "object" || erreur === null || !("code" in erreur)) {
    return false;
  }
  const codeErreur: unknown = erreur.code;
  return codeErreur === code;
}

export function estViolationContrainteFk(erreur: unknown): boolean {
  return estErreurPostgres(erreur, CODE_CONTRAINTE_FK);
}

export function estViolationUniciteEmail(erreur: unknown): boolean {
  return estErreurPostgres(erreur, CODE_VIOLATION_UNICITE);
}
