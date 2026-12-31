import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import {
  diffusion,
  diffusionPlateformes,
  evenements,
} from "@/db/schema-metier";
import { verifierJetonSession } from "./auth";
import {
  type AvancementDiffusion,
  calculerAvancementDiffusion,
  type EtatDiffusion,
  type LigneDiffusion,
} from "./diffusion-calcul";
import { accesAutorise, clauseResponsable, type SessionRLS } from "./rls";

export type { AvancementDiffusion, EtatDiffusion } from "./diffusion-calcul";
export {
  calculerAvancementDiffusion,
  classeBadgeDiffusion,
  LIBELLES_ETAT_DIFFUSION,
} from "./diffusion-calcul";

// --- Session de l'appelant (défense RLS côté lib, T-042) -----------------
//
// `synchroniserCommunicationLancee` reçoit un identifiant d'événement mais
// aucun `NextRequest` : la route appelante (`api/diffusion/[id]`, hors de ce
// périmètre) ne fait qu'un droit table-wide (`verifierDroit`) sans scoping
// par `evenements.responsableId` (c411 DF2 ; arbitrage Q16 : scoper la table
// `diffusion` via `evenements.responsableId`). Plutôt que de laisser un
// UPDATE non filtré, on lit la session depuis le contexte de requête Next en
// cours (cookie `session`, même source que `obtenirSession` de
// `autorisation.ts` et de `layout.tsx`). Hors contexte HTTP (scripts `tsx`,
// tests) ou jeton absent/invalide/lever → `null` : l'écriture est alors
// refusée (fail-closed), jamais ouverte. Import dynamique volontaire pour ne
// pas charger `next/headers` dans les scripts qui importent ce module.
async function lireSessionDepuisRequete(): Promise<SessionRLS> {
  try {
    const { cookies } = await import("next/headers");
    const magasin = await cookies();
    const jeton = magasin.get("session")?.value;
    if (!jeton) return null;
    return verifierJetonSession(jeton);
  } catch {
    return null;
  }
}

// À l'insertion d'un nouvel événement : crée une ligne Diffusion par
// plateforme active, en figeant le caractère obligatoire du moment (voir
// commentaire sur diffusionPlateformes dans schema-metier.ts).
export async function creerLignesDiffusionPourEvenement(evenementId: string) {
  // Lecture des plateformes et insert dans la même transaction (TOCTOU,
  // 4035 P3-1) : les deux requêtes partagent la même vue de la table.
  await db.transaction(async (tx) => {
    const plateformesActives = await tx
      .select()
      .from(diffusionPlateformes)
      .where(eq(diffusionPlateformes.actif, true));

    if (plateformesActives.length === 0) return;

    // `onConflictDoNothing` sur l'unique (evenementId, plateformeId) : un
    // double GET concurrent (création à la volée dans
    // `api/evenements/[id]/diffusion`) doit être idempotent au lieu de
    // lever une 500 (c411 DF6). Aucune ligne existante n'est écrasée.
    await tx
      .insert(diffusion)
      .values(
        plateformesActives.map((plateforme) => ({
          evenementId,
          plateformeId: plateforme.id,
          obligatoire: plateforme.obligatoire,
        })),
      )
      .onConflictDoNothing();
  });
}

// Contexte de la décision pure ci-dessous (testée dans diffusion.test.ts).
export type ContexteMajCommunication = {
  session: SessionRLS;
  responsableId: string | null;
  communicationForcee: boolean;
  communicationLancee: boolean;
  etat: EtatDiffusion;
  lignes: LigneDiffusion[];
};

// Décision pure : doit-on écrire `communicationLancee = true` ?
// Les quatre conditions sont nécessaires, aucune n'est suffisante seule :
//   1. l'indicateur reçu par l'appelant est bien « complete » ;
//   2. la case n'est ni forcée manuellement, ni déjà à Oui (sens unique) ;
//   3. RLS applicative (src/lib/rls.ts) : la session existe (absence
//      d'identité = refus, fail-closed) et, pour un rôle filtré
//      (gestionnaire, mc), l'événement lui appartient ou n'est pas encore
//      repris (responsableId NULL) — un événement d'un autre responsable
//      n'est jamais marqué (contournement RLS en écriture, T-042) ;
//   4. AU MOINS UNE plateforme obligatoire existe et toutes sont faites :
//      corrige le fail-open « 0 plateforme obligatoire → etat complete →
//      Communication lancée = Oui sans aucun travail » (4b17 P1-1), qui
//      déclenchait l'écriture dès n'importe quel PATCH avec totales = 0.
export function doitMarquerCommunicationLancee(
  contexte: ContexteMajCommunication,
): boolean {
  if (contexte.etat !== "complete") return false;
  if (contexte.communicationForcee || contexte.communicationLancee) {
    return false;
  }
  if (!accesAutorise(contexte.session, contexte.responsableId)) return false;

  const obligatoires = contexte.lignes.filter((ligne) => ligne.obligatoire);
  if (obligatoires.length === 0) return false;
  return obligatoires.every((ligne) => ligne.statut === "fait");
}

// Cohabitation avec "Communication lancée" (fiche section 7) : quand l'état
// de diffusion devient "complete", Communication lancée passe à true tout
// seul, sauf si elle a été forcée manuellement (auquel cas l'écran affiche
// "N/A" à la place de l'état, voir calculerEtatAffiche ci-dessous).
//
// Sécurité (T-042) : l'écriture est conditionnée par
// `doitMarquerCommunicationLancee` ci-dessus — lecture et écriture partagent
// une transaction, la lecture est déjà filtrée par
// `clauseResponsable(session, evenements.responsableId)` et l'UPDATE
// re-vérifie périmètre + `communication_forcee/communication_lancee` en SQL
// (course lecture/écriture, c411 DF5 / 4b17 P2-3) : un événement hors
// portefeuille du responsable appelant reçoit zéro écriture.
//
// `sessionExplicite` (facultative) : la route appelante pourra passer sa
// session explicitement (`obtenirSession(request)`) pour se passer du
// contexte ambiant ; `undefined` = résoudre depuis la requête en cours,
// `null` = appelant sans identité → refus.
export async function synchroniserCommunicationLancee(
  evenementId: string,
  etat: EtatDiffusion,
  sessionExplicite?: SessionRLS,
): Promise<void> {
  if (etat !== "complete") return;

  const session =
    sessionExplicite !== undefined
      ? sessionExplicite
      : await lireSessionDepuisRequete();
  if (!session) return;

  await db.transaction(async (tx) => {
    const [evenement] = await tx
      .select({
        responsableId: evenements.responsableId,
        communicationLancee: evenements.communicationLancee,
        communicationForcee: evenements.communicationForcee,
      })
      .from(evenements)
      .where(
        and(
          eq(evenements.id, evenementId),
          clauseResponsable(session, evenements.responsableId),
        ),
      )
      .limit(1);

    // Introuvable OU hors périmètre (responsable d'un autre) : rien à lire,
    // rien à écrire — le scoping se fait dans le WHERE, pas après coup.
    if (!evenement) return;

    const lignes = await tx
      .select({
        obligatoire: diffusion.obligatoire,
        statut: diffusion.statut,
      })
      .from(diffusion)
      .where(eq(diffusion.evenementId, evenementId));

    const decision = doitMarquerCommunicationLancee({
      session,
      responsableId: evenement.responsableId,
      communicationForcee: evenement.communicationForcee,
      communicationLancee: evenement.communicationLancee,
      etat,
      lignes,
    });
    if (!decision) return;

    // Garde SQL redondante avec la décision ci-dessus : si un forçage ou un
    // autre PATCH arrive entre la lecture et l'écriture, 0 ligne modifiée.
    await tx
      .update(evenements)
      .set({ communicationLancee: true })
      .where(
        and(
          eq(evenements.id, evenementId),
          clauseResponsable(session, evenements.responsableId),
          eq(evenements.communicationForcee, false),
          eq(evenements.communicationLancee, false),
        ),
      );
  });
}

export async function obtenirAvancementDiffusionPourEvenements(
  evenementIds: string[],
  dateParEvenementId: Record<string, string>,
): Promise<Record<string, AvancementDiffusion>> {
  if (evenementIds.length === 0) return {};

  const lignes = await db
    .select({
      evenementId: diffusion.evenementId,
      obligatoire: diffusion.obligatoire,
      statut: diffusion.statut,
    })
    .from(diffusion)
    .where(inArray(diffusion.evenementId, evenementIds));

  const parEvenement = new Map<string, LigneDiffusion[]>();
  for (const ligne of lignes) {
    const liste = parEvenement.get(ligne.evenementId) ?? [];
    liste.push({ obligatoire: ligne.obligatoire, statut: ligne.statut });
    parEvenement.set(ligne.evenementId, liste);
  }

  const resultat: Record<string, AvancementDiffusion> = {};
  for (const id of evenementIds) {
    const date = dateParEvenementId[id];
    if (!date) continue;
    resultat[id] = calculerAvancementDiffusion(
      parEvenement.get(id) ?? [],
      date,
    );
  }
  return resultat;
}
