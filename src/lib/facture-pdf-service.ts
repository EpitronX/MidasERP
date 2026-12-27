// Construit le PDF Factur-X d'une facture déjà validée (ou d'un avoir), à
// partir de son id. Factorise la logique partagée entre la route de
// téléchargement (src/app/api/factures/[id]/facturx/route.ts) et les
// tâches de fond d'envoi par e-mail (src/lib/taches-metier.ts), pour ne
// l'écrire qu'une fois.
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { factures, contacts, parametresFacturation } from "@/db/schema-metier";
import { genererPdfFacturX } from "@/lib/facturx-pdf";
import type { LigneFacture } from "@/lib/facturation";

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

  const pdf = await genererPdfFacturX({
    numero: facture.numero,
    estAvoir: facture.statut === "avoir",
    dateEmission: facture.dateEmission ?? new Date().toISOString().slice(0, 10),
    emetteur: { nom: parametres?.nomEmetteur || "Association (à configurer)" },
    destinataire: { nom: destinataire?.nom ?? "Destinataire inconnu" },
    lignes: facture.lignes as LigneFacture[],
    montants: {
      montantHt: facture.montantHt ?? "0.00",
      montantTva: facture.montantTva ?? "0.00",
      montantTtc: facture.montantTtc ?? "0.00",
    },
    tauxTva: Number(facture.tauxTva),
  });

  return {
    succes: true,
    pdf,
    numero: facture.numero,
    emailDestinataire: destinataire?.email ?? null,
  };
}
