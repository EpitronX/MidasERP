// Corbeille : vue unifiée des lignes retirées (suppression logique) des
// entités métier principales, restaurables sous 30 jours. Passé ce délai,
// le script d'archivage (src/scripts/archiver-donnees.ts) les déplace vers
// un schéma d'archives en lecture seule : jamais de suppression physique
// (voir choix D2).
import { and, desc, eq, isNotNull } from "drizzle-orm";
import type { AnyPgColumn, PgTable } from "drizzle-orm/pg-core";
import { db } from "@/db";
import {
  adherents,
  artistes,
  billets,
  budget,
  contacts,
  cotisations,
  echeances,
  evenements,
  financements,
  lieux,
  materiel,
  mouvements,
  paiements,
} from "@/db/schema-metier";

type TableAvecCorbeille = PgTable & {
  id: AnyPgColumn;
  supprimeLe: AnyPgColumn;
  supprimeParId: AnyPgColumn;
};

interface DefinitionEntiteCorbeille {
  // Clé d'URL (/api/corbeille/<cle>/...) et droit vérifié (verifierDroit).
  cle: string;
  table: TableAvecCorbeille;
  // Construit un résumé lisible d'une ligne pour l'affichage en liste,
  // sans dépendre d'un champ commun à toutes les entités (certaines
  // n'ont ni "nom" ni "libelle").
  resume: (ligne: Record<string, unknown>) => string;
}

function resumeMontant(ligne: Record<string, unknown>, prefixe: string): string {
  const montant = ligne.montant ?? ligne.montantSaisi ?? ligne.montantPrevu;
  return montant ? `${prefixe} — ${montant} €` : prefixe;
}

export const ENTITES_CORBEILLE: DefinitionEntiteCorbeille[] = [
  { cle: "contacts", table: contacts, resume: (l) => String(l.nom ?? l.id) },
  { cle: "evenements", table: evenements, resume: (l) => String(l.nom ?? l.id) },
  { cle: "adherents", table: adherents, resume: (l) => `Adhérent du ${l.dateAdhesion ?? "?"}` },
  { cle: "paiements", table: paiements, resume: (l) => resumeMontant(l, "Paiement") },
  { cle: "mouvements", table: mouvements, resume: (l) => String(l.poste ?? l.id) },
  { cle: "billets", table: billets, resume: (l) => resumeMontant(l, "Billet") },
  { cle: "financements", table: financements, resume: (l) => String(l.organisme ?? l.id) },
  { cle: "cotisations", table: cotisations, resume: (l) => `Cotisation ${l.annee ?? "?"}` },
  { cle: "budget", table: budget, resume: (l) => String(l.poste ?? l.id) },
  { cle: "materiel", table: materiel, resume: (l) => String(l.nom ?? l.id) },
  { cle: "echeances", table: echeances, resume: (l) => String(l.libelle ?? l.id) },
  { cle: "artistes", table: artistes, resume: (l) => String(l.nom ?? l.id) },
  { cle: "lieux", table: lieux, resume: (l) => String(l.nom ?? l.id) },
];

export function trouverEntiteCorbeille(
  cle: string,
): DefinitionEntiteCorbeille | undefined {
  return ENTITES_CORBEILLE.find((e) => e.cle === cle);
}

export interface LigneCorbeille {
  entite: string;
  id: string;
  resume: string;
  supprimeLe: Date;
  supprimeParId: string | null;
}

export async function listerCorbeille(
  entites: DefinitionEntiteCorbeille[],
): Promise<LigneCorbeille[]> {
  const resultats = await Promise.all(
    entites.map(async (def) => {
      const lignes = await db
        .select()
        .from(def.table)
        .where(isNotNull(def.table.supprimeLe))
        .orderBy(desc(def.table.supprimeLe));

      return lignes.map((ligne) => {
        const l = ligne as Record<string, unknown>;
        return {
          entite: def.cle,
          id: String(l.id),
          resume: def.resume(l),
          supprimeLe: l.supprimeLe as Date,
          supprimeParId: (l.supprimeParId as string | null) ?? null,
        };
      });
    }),
  );

  return resultats
    .flat()
    .sort((a, b) => b.supprimeLe.getTime() - a.supprimeLe.getTime());
}

/**
 * Restaure une ligne retirée. Renvoie null si la ligne n'existe pas ou
 * n'est pas dans la corbeille (pas d'effet, idempotent).
 */
export async function restaurerLigne(
  table: TableAvecCorbeille,
  id: string,
): Promise<Record<string, unknown> | null> {
  const [restauree] = await db
    .update(table)
    .set({ supprimeLe: null, supprimeParId: null })
    .where(and(eq(table.id, id), isNotNull(table.supprimeLe)))
    .returning();

  return restauree ?? null;
}
