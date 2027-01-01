import { type NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { comptesComptables, paiements } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { creerAvecAudit } from "@/lib/ecriture-auditee";
import { paiementSchema, validerCorps } from "@/lib/validation";
import { notifierGroupesWhatsapp } from "@/lib/whatsapp";
import { creerEcritureDepuisPaiement } from "@/lib/ledger";
import { avecIdempotence } from "@/lib/idempotence";

async function trouverCompteIdParNumero(...numeros: string[]): Promise<string | null> {
  for (const numero of numeros) {
    const [compte] = await db
      .select({ id: comptesComptables.id })
      .from(comptesComptables)
      .where(eq(comptesComptables.numero, numero))
      .limit(1);
    if (compte) return compte.id;
  }
  return null;
}

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "paiements", "lecture");
  if (refus) return refus;

  const liste = await db.select().from(paiements);
  return NextResponse.json(liste);
}

async function postPaiement(request: NextRequest) {
  const refus = verifierDroit(request, "paiements", "ecriture");
  if (refus) return refus;

  const validation = validerCorps(paiementSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const d = validation.donnees;
  const cree = await creerAvecAudit(request, paiements, "paiements", {
    evenementId: d.evenementId ?? null,
    artisteId: d.artisteId ?? null,
    role: d.role ?? null,
    montantSaisi: d.montantSaisi?.toString() ?? null,
    montantCalcule: d.montantCalcule?.toString() ?? null,
    factureRecue: d.factureRecue ?? false,
    referenceFacture: d.referenceFacture ?? null,
    dateVersement: d.dateVersement ?? null,
  });

  // Écriture comptable automatique (non validée, non bloquante)
  try {
    const compteTresorerieId = await trouverCompteIdParNumero("512000", "512");
    if (compteTresorerieId) {
      await creerEcritureDepuisPaiement(cree.id, compteTresorerieId);
    } else {
      console.error("Écriture ledger ignorée (paiement) : compte trésorerie introuvable", { paiementId: cree.id });
    }
  } catch (erreur) {
    console.error("Écriture ledger échouée (paiement)", { paiementId: cree.id, erreur });
  }

  if (!cree.factureRecue) {
    // D-WA3 "Essentiel" : seul signal réel aujourd'hui pour approcher
    // "paiement en attente", faute d'un statut de validation dédié (ce
    // chantier a été remis à plus tard, cf. décision D5 du 24/12/2026).
    notifierGroupesWhatsapp(
      "paiement_sans_facture",
      `Nouveau paiement enregistré sans facture reçue${cree.role ? ` (${cree.role})` : ""}.`,
    ).catch((erreur) => console.error("Notification WhatsApp échouée", erreur));
  }

  return NextResponse.json(cree, { status: 201 });
}

export const POST = avecIdempotence(postPaiement, { requis: true });
