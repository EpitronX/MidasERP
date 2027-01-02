import { randomBytes } from "crypto";

// Délai en dessous duquel une annulation de billet déclenche la
// libération éclair de liste d'attente (Flash Seat Release).
export const DELAI_LIBERATION_ECLAIR_HEURES = 3;

// Nombre de lignes de liste d'attente notifiées simultanément à chaque
// libération (la première à valider obtient la place, les autres
// notifications de la même vague expirent sans effet).
export const NOMBRE_NOTIFIES_PAR_VAGUE = 3;

// Durée de validité du lien de réclamation envoyé à chaque vague.
export const DUREE_VALIDITE_RECLAMATION_MINUTES = 30;

// true si l'événement (date + heure de début facultative) commence dans
// moins de DELAI_LIBERATION_ECLAIR_HEURES heures. Un événement sans heure
// renseignée n'est jamais considéré "dans les 3 heures" : on ne devine pas
// une heure non saisie (voir evenements.heureDebut dans le schéma).
export function estDansLeDelaiDeLiberationEclair(
  dateEvenement: string,
  heureDebut: string | null,
  maintenant: Date = new Date(),
): boolean {
  if (!heureDebut) return false;
  const [heures, minutes] = heureDebut.split(":").map(Number);
  if (Number.isNaN(heures) || Number.isNaN(minutes)) return false;

  const debut = new Date(`${dateEvenement}T00:00:00`);
  debut.setHours(heures, minutes, 0, 0);

  const differenceMs = debut.getTime() - maintenant.getTime();
  const differenceHeures = differenceMs / (1000 * 60 * 60);

  return differenceHeures >= 0 && differenceHeures < DELAI_LIBERATION_ECLAIR_HEURES;
}

export function genererJetonReclamation(): string {
  return randomBytes(24).toString("base64url");
}

export function calculerExpirationReclamation(
  maintenant: Date = new Date(),
): Date {
  return new Date(
    maintenant.getTime() + DUREE_VALIDITE_RECLAMATION_MINUTES * 60 * 1000,
  );
}
