import { NextRequest, NextResponse } from "next/server";
import { and, asc, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { billets, evenements, listeAttente } from "@/db/schema-metier";
import { verifierDroit, obtenirSession } from "@/lib/autorisation";
import { notifierGroupesWhatsapp } from "@/lib/whatsapp";
import {
  estDansLeDelaiDeLiberationEclair,
  calculerExpirationReclamation,
  NOMBRE_NOTIFIES_PAR_VAGUE,
} from "@/lib/liste-attente";

// Annule un billet (retrait logique, jamais de suppression physique) et,
// si l'annulation survient à moins de 3 heures de l'événement, déclenche
// une vague de libération éclair vers la liste d'attente (Flash Seat
// Release) : voir src/lib/liste-attente.ts. Aucun canal d'envoi direct aux
// spectateurs n'étant câblé aujourd'hui (pas d'API Brevo active, WhatsApp
// réservé aux groupes internes), la vague prévient l'équipe avec les liens
// de réclamation à transmettre manuellement.
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "billets", "ecriture");
  if (refus) return refus;
  const session = obtenirSession(request);

  const { id } = await params;

  const [billet] = await db.select().from(billets).where(eq(billets.id, id)).limit(1);
  if (!billet) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }
  if (billet.annuleLe) {
    return NextResponse.json({ error: "Ce billet est déjà annulé" }, { status: 409 });
  }

  const [evenement] = await db
    .select()
    .from(evenements)
    .where(eq(evenements.id, billet.evenementId))
    .limit(1);

  const [billetAnnule] = await db
    .update(billets)
    .set({ annuleLe: new Date(), annuleParId: session?.userId ?? null })
    .where(eq(billets.id, id))
    .returning();

  const vagueLiberation: { id: string; nom: string; jeton: string }[] = [];

  if (
    evenement &&
    estDansLeDelaiDeLiberationEclair(evenement.date, evenement.heureDebut)
  ) {
    const candidats = await db
      .select()
      .from(listeAttente)
      .where(
        and(
          eq(listeAttente.evenementId, evenement.id),
          isNull(listeAttente.placeAttribueeLe),
          isNull(listeAttente.notifieLe),
        ),
      )
      .orderBy(asc(listeAttente.createdAt))
      .limit(NOMBRE_NOTIFIES_PAR_VAGUE);

    const maintenant = new Date();
    const expiration = calculerExpirationReclamation(maintenant);

    for (const candidat of candidats) {
      const [misAJour] = await db
        .update(listeAttente)
        .set({ notifieLe: maintenant, expireLe: expiration })
        .where(eq(listeAttente.id, candidat.id))
        .returning();
      if (misAJour) {
        vagueLiberation.push({
          id: misAJour.id,
          nom: misAJour.nom,
          jeton: misAJour.jeton,
        });
      }
    }

    if (vagueLiberation.length > 0) {
      const liens = vagueLiberation
        .map((v) => `${v.nom} : /liste-attente/reclamer/${v.jeton}`)
        .join(" · ");
      notifierGroupesWhatsapp(
        "place_liberee_liste_attente",
        `Place libérée pour "${evenement.nom}" (annulation à moins de 3h). Liens à transmettre : ${liens}`,
      ).catch((erreur) =>
        console.error("Notification WhatsApp (liste d'attente) échouée", erreur),
      );
    }
  }

  return NextResponse.json({ billet: billetAnnule, vagueLiberation });
}
