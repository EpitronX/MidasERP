import { and, eq, gte, lte, isNull } from "drizzle-orm";
import { db } from "@/db";
import { structures, lieux, lieuxAlias, residences, evenements, sourcesEvenement } from "@/db/schema";
import { normaliserNom } from "./normalisation";
import { geocoderAdresse } from "./geocodage";
import { calculerAlerteDejaPris, type AlerteDejaPris } from "./deja-pris";

// Trouve une structure existante par nom normalisé, ou la crée. Évite de
// créer un doublon de structure à chaque saisie.
export async function trouverOuCreerStructure(nom: string, ville: string | null) {
  const { normalise } = normaliserNom(nom);
  const existantes = await db.select().from(structures).where(eq(structures.retire, false));
  const trouvee = existantes.find((s) => normaliserNom(s.nom).normalise === normalise);
  if (trouvee) return trouvee;

  const [creee] = await db.insert(structures).values({ nom, ville }).returning();
  return creee;
}

// Trouve un lieu existant par alias ou nom normalisé, ou le crée et le
// géocode (mis en cache : un lieu n'est géocodé qu'une fois).
export async function trouverOuCreerLieu(nom: string, ville: string | null) {
  const { normalise } = normaliserNom(nom);

  const alias = await db.select().from(lieuxAlias).where(eq(lieuxAlias.aliasNormalise, normalise));
  if (alias.length > 0) {
    const [lieu] = await db.select().from(lieux).where(eq(lieux.id, alias[0].lieuId));
    if (lieu) return lieu;
  }

  const existants = await db.select().from(lieux).where(eq(lieux.retire, false));
  const trouve = existants.find((l) => l.nomNormalise === normalise);
  if (trouve) return trouve;

  const [cree] = await db
    .insert(lieux)
    .values({ nom, nomNormalise: normalise, ville })
    .returning();

  // Géocodage en arrière-plan best-effort : une erreur ne bloque jamais la
  // création de l'événement (principe "zéro charge").
  try {
    const adresse = [nom, ville].filter(Boolean).join(", ");
    const position = await geocoderAdresse(adresse);
    if (position) {
      await db
        .update(lieux)
        .set({ latitude: String(position.latitude), longitude: String(position.longitude), geocodeLe: new Date() })
        .where(eq(lieux.id, cree.id));
      return { ...cree, latitude: String(position.latitude), longitude: String(position.longitude) };
    }
  } catch {
    // Le géocodage est une amélioration, pas une condition de succès.
  }

  return cree;
}

// Calcule l'alerte "déjà pris" pour un lieu et une date donnés, avant la
// création effective de l'événement (non bloquant : informe seulement).
export async function calculerAlertePourLieu(params: {
  lieuId: string;
  date: string;
  structureIdDemandeuse: string | null;
}): Promise<AlerteDejaPris | null> {
  const [lieu] = await db.select().from(lieux).where(eq(lieux.id, params.lieuId));
  if (!lieu || !lieu.latitude || !lieu.longitude) return null;

  const latitude = Number(lieu.latitude);
  const longitude = Number(lieu.longitude);

  const residencesDuLieu = await db
    .select({
      id: residences.id,
      structureId: residences.structureId,
      jourRecurrent: residences.jourRecurrent,
      structureNom: structures.nom,
    })
    .from(residences)
    .innerJoin(structures, eq(structures.id, residences.structureId))
    .where(and(eq(residences.lieuId, params.lieuId), eq(residences.retire, false), eq(residences.statut, "actif")));

  const fenetreDebut = new Date(params.date);
  fenetreDebut.setDate(fenetreDebut.getDate() - 14);
  const fenetreFin = new Date(params.date);
  fenetreFin.setDate(fenetreFin.getDate() + 14);

  const candidats = await db
    .select({
      id: evenements.id,
      titre: evenements.titre,
      date: evenements.date,
      structureId: evenements.structureId,
      lieuNom: lieux.nom,
      latitude: lieux.latitude,
      longitude: lieux.longitude,
      structureNom: structures.nom,
    })
    .from(evenements)
    .innerJoin(lieux, eq(lieux.id, evenements.lieuId))
    .leftJoin(structures, eq(structures.id, evenements.structureId))
    .where(
      and(
        eq(evenements.retire, false),
        gte(evenements.date, fenetreDebut.toISOString().slice(0, 10)),
        lte(evenements.date, fenetreFin.toISOString().slice(0, 10)),
      ),
    );

  return calculerAlerteDejaPris({
    date: params.date,
    latitude,
    longitude,
    structureIdDemandeuse: params.structureIdDemandeuse,
    residencesDuLieu: residencesDuLieu.map((r) => ({
      id: r.id,
      lieuNom: lieu.nom,
      structureNom: r.structureNom,
      jourRecurrent: r.jourRecurrent,
      structureId: r.structureId,
    })),
    evenementsCandidats: candidats
      .filter((c) => c.latitude && c.longitude)
      .map((c) => ({
        id: c.id,
        titre: c.titre,
        date: c.date,
        structureNom: c.structureNom ?? "Structure inconnue",
        lieuNom: c.lieuNom,
        latitude: Number(c.latitude),
        longitude: Number(c.longitude),
        structureId: c.structureId ?? "inconnue",
      })),
  });
}

export async function listerEvenementsPublics(filtres: { depuis?: string; jusqua?: string }) {
  const conditions = [eq(evenements.retire, false)];
  if (filtres.depuis) conditions.push(gte(evenements.date, filtres.depuis));
  if (filtres.jusqua) conditions.push(lte(evenements.date, filtres.jusqua));

  return db
    .select({
      id: evenements.id,
      date: evenements.date,
      heure: evenements.heure,
      titre: evenements.titre,
      statut: evenements.statut,
      placesHumoristes: evenements.placesHumoristes,
      lienBilletterie: evenements.lienBilletterie,
      structureNom: structures.nom,
      lieuNom: lieux.nom,
      ville: lieux.ville,
      latitude: lieux.latitude,
      longitude: lieux.longitude,
    })
    .from(evenements)
    .leftJoin(structures, eq(structures.id, evenements.structureId))
    .leftJoin(lieux, eq(lieux.id, evenements.lieuId))
    .where(and(...conditions));
}

export async function enregistrerSourceManuelle(evenementId: string) {
  await db.insert(sourcesEvenement).values({
    evenementId,
    connecteur: "manuel",
    derniereVueLe: new Date(),
  });
}

export { isNull };
