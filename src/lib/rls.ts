import { eq, isNull, or, type SQL } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import type { Role } from "./autorisation";

// Sécurité granulaire par enregistrement (RLS applicative, au-dessus du
// RBAC par table de src/lib/autorisation.ts). MIDAS n'a ni filiales ni
// multi-tenance logique (voir "Poser les fondations critiques", choix
// d'isolation physique par déploiement) : le besoin réel est de limiter un
// gestionnaire à son propre portefeuille (événements, contacts, artistes
// qu'il suit), pas une hiérarchie d'équipes.
//
// Principe : chaque table concernée porte une colonne responsableId
// (nullable). NULL = pas encore repris, visible par tout rôle filtré ;
// renseigné = visible/modifiable seulement par ce responsable. Les rôles à
// vue globale (administrateur, pilotage, editeur) ne sont jamais filtrés :
// administrateur supervise tout, pilotage calcule des agrégats sur
// l'ensemble des données, editeur (équipe MIDAS) fait du support.
const ROLES_FILTRES: ReadonlySet<Role> = new Set(["gestionnaire", "mc"]);

export type SessionRLS = { userId: string; role: string } | null;

export function filtrageActif(role: string): boolean {
  return ROLES_FILTRES.has(role as Role);
}

/**
 * Condition à ajouter (via and()) au where() d'une requête de liste.
 * Renvoie undefined si le rôle n'est pas filtré (vue globale) : à ignorer
 * dans le where() appelant, drizzle traite and(x, undefined) comme and(x).
 */
export function clauseResponsable(
  session: SessionRLS,
  colonne: AnyPgColumn,
): SQL | undefined {
  if (!session || !filtrageActif(session.role)) return undefined;
  return or(isNull(colonne), eq(colonne, session.userId));
}

/**
 * À appeler après avoir chargé un enregistrement par id (GET/PATCH), pour
 * un rôle filtré : refuse l'accès si un autre utilisateur en est déjà le
 * responsable assigné.
 */
export function accesAutorise(
  session: SessionRLS,
  responsableId: string | null,
): boolean {
  if (!session) return false;
  if (!filtrageActif(session.role)) return true;
  return responsableId === null || responsableId === session.userId;
}
