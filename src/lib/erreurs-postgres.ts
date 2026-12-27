// Code d'erreur Postgres pour une violation de contrainte de clé étrangère.
const CODE_CONTRAINTE_FK = "23503";
const CODE_VIOLATION_UNICITE = "23505";

function estErreurPostgres(erreur: unknown, code: string): boolean {
  return (
    typeof erreur === "object" &&
    erreur !== null &&
    "code" in erreur &&
    (erreur as { code?: unknown }).code === code
  );
}

export function estViolationContrainteFk(erreur: unknown): boolean {
  return estErreurPostgres(erreur, CODE_CONTRAINTE_FK);
}

export function estViolationUniciteEmail(erreur: unknown): boolean {
  return estErreurPostgres(erreur, CODE_VIOLATION_UNICITE);
}
