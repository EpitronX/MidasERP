// Construit le PDF Factur-X d'une facture déjà validée (ou d'un avoir), à
// partir de son id. Factorise la logique partagée entre la route de
// téléchargement (src/app/api/factures/[id]/facturx/route.ts) et les
// tâches de fond d'envoi par e-mail (src/lib/taches-metier.ts), pour ne
// l'écrire qu'une fois.
import { eq } from "drizzle-orm";
import { db } from "@/db";
import {
  factures,
  contacts,
  parametresFacturation,
  parametresOrganisation,
} from "@/db/schema-metier";
import { genererPdfFacturX } from "@/lib/facturx-pdf";
import { calculerMontantsFacture, type LigneFacture } from "@/lib/facturation";

// Mention légale exigée sur les factures d'une organisation en franchise
// en base de TVA (art. 293 B du CGI) : micro-entreprise ou PME restée sous
// les seuils. Référence vérifiée en ligne le 27/12/2026.
const MENTION_FRANCHISE_TVA =
  "TVA non applicable, art. 293 B du CGI";

export type ResultatPdfFacture =
  | { succes: true; pdf: Uint8Array; numero: string; emailDestinataire: string | null }
  | { succes: false; erreur: string };

export async function construirePdfFacture(
  factureId: string,
): Promise<ResultatPdfFacture> {
  const [facture] = await db
    .select()
    .from(factures)
    .where(eq(factures.id, factureId))
    .limit(1);

  if (!facture) {
    return { succes: false, erreur: "Facture introuvable." };
  }
  if (facture.statut === "brouillon" || !facture.numero) {
    return { succes: false, erreur: "Cette facture n'est pas encore validée." };
  }

  const [destinataire] = facture.contactId
    ? await db
        .select({ nom: contacts.nom, email: contacts.email })
        .from(contacts)
        .where(eq(contacts.id, facture.contactId))
        .limit(1)
    : [];

  const [parametres] = await db.select().from(parametresFacturation).limit(1);
  const [organisation] = await db
    .select()
    .from(parametresOrganisation)
    .limit(1);

  const lignes = facture.lignes as LigneFacture[];
  const tauxTva = Number(facture.tauxTva);
  // Recalculée plutôt que lue depuis les colonnes dénormalisées : apporte
  // la ventilation par taux (multi-taux PME), absente au moment où cette
  // facture a pu être validée par une version antérieure du schéma.
  const montants = calculerMontantsFacture(lignes, tauxTva);

  const pdf = await genererPdfFacturX({
    numero: facture.numero,
    estAvoir: facture.statut === "avoir",
    dateEmission: facture.dateEmission ?? new Date().toISOString().slice(0, 10),
    emetteur: { nom: parametres?.nomEmetteur || "Association (à configurer)" },
    destinataire: { nom: destinataire?.nom ?? "Destinataire inconnu" },
    lignes,
    montants,
    tauxTva,
    mentionLegale:
      organisation?.regimeTva === "franchise_base"
        ? MENTION_FRANCHISE_TVA
        : undefined,
  });

  return {
    succes: true,
    pdf,
    numero: facture.numero,
    emailDestinataire: destinataire?.email ?? null,
  };
}
