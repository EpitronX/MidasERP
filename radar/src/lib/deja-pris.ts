import { distanceMetres } from "./normalisation";

export const RAYON_ALERTE_PAR_DEFAUT_METRES = 30000; // réglable par la structure
export const FENETRE_ALERTE_JOURS = 14;

export interface ResidenceActive {
  id: string;
  lieuNom: string;
  structureNom: string;
  jourRecurrent: number | null;
}

export interface EvenementVoisin {
  id: string;
  titre: string;
  date: string;
  structureNom: string;
  lieuNom: string;
  distanceMetres: number;
}

export interface AlerteDejaPris {
  residences: ResidenceActive[];
  evenementsVoisins: EvenementVoisin[];
}

function joursEntre(dateA: string, dateB: string): number {
  const a = new Date(dateA + "T00:00:00Z").getTime();
  const b = new Date(dateB + "T00:00:00Z").getTime();
  return Math.abs(a - b) / (1000 * 60 * 60 * 24);
}

interface CandidatEvenement {
  id: string;
  titre: string;
  date: string;
  structureNom: string;
  lieuNom: string;
  latitude: number;
  longitude: number;
}

// Construit l'alerte courtoise et non bloquante "déjà pris" : résidences
// sur le lieu visé, et dates d'autres structures à moins de 14 jours dans
// le rayon configuré. Ne bloque jamais la saisie : informe seulement.
export function calculerAlerteDejaPris(params: {
  date: string;
  latitude: number;
  longitude: number;
  structureIdDemandeuse: string | null;
  residencesDuLieu: (ResidenceActive & { structureId: string })[];
  evenementsCandidats: (CandidatEvenement & { structureId: string })[];
  rayonMetres?: number;
}): AlerteDejaPris {
  const rayon = params.rayonMetres ?? RAYON_ALERTE_PAR_DEFAUT_METRES;

  const residences = params.residencesDuLieu
    .filter((r) => r.structureId !== params.structureIdDemandeuse)
    .map(({ structureId: _structureId, ...r }) => r);

  const evenementsVoisins = params.evenementsCandidats
    .filter((e) => e.structureId !== params.structureIdDemandeuse)
    .filter((e) => joursEntre(e.date, params.date) <= FENETRE_ALERTE_JOURS)
    .map((e) => ({
      ...e,
      distanceMetres: distanceMetres(params.latitude, params.longitude, e.latitude, e.longitude),
    }))
    .filter((e) => e.distanceMetres <= rayon)
    .sort((a, b) => a.distanceMetres - b.distanceMetres)
    .map(({ latitude: _lat, longitude: _lon, structureId: _sid, ...reste }) => reste);

  return { residences, evenementsVoisins };
}
