// Pagination par curseur (keyset pagination), utilisée par les listes à
// fort volume (Événements, Billets, Mouvements, Adhérents). Le curseur
// encode la valeur de tri (date métier) et l'id de la dernière ligne vue,
// pour un tri stable même quand plusieurs lignes partagent la même date.
// Évite l'OFFSET, coûteux sur de grandes tables car il doit parcourir et
// jeter toutes les lignes précédentes.

export interface Curseur {
  valeur: string;
  id: string;
}

export function encoderCurseur(curseur: Curseur): string {
  return Buffer.from(JSON.stringify(curseur), "utf8").toString("base64url");
}

export function decoderCurseur(brut: string): Curseur | null {
  try {
    const donnees = JSON.parse(
      Buffer.from(brut, "base64url").toString("utf8"),
    );
    if (typeof donnees?.valeur === "string" && typeof donnees?.id === "string") {
      return { valeur: donnees.valeur, id: donnees.id };
    }
    return null;
  } catch {
    return null;
  }
}

export const LIMITE_PAR_DEFAUT = 50;
export const LIMITE_MAX = 200;

export function lireLimite(searchParams: URLSearchParams): number {
  const demandee = Number(searchParams.get("limite"));
  if (!Number.isFinite(demandee) || demandee <= 0) return LIMITE_PAR_DEFAUT;
  return Math.min(demandee, LIMITE_MAX);
}
