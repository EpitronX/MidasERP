// Moteur d'approbation par seuil (brique 1, D2 : paiements, mouvements et
// avoirs de factures). Voir le commentaire au-dessus de
// parametresApprobation dans src/db/schema-metier.ts pour la conception
// d'ensemble.
import { db } from "@/db";
import {
  parametresApprobation,
  demandesApprobation,
  paiements,
  mouvements,
  factures,
  type demandeApprobationTypeEnum,
} from "@/db/schema-metier";
import { calculerMontantsFacture, prochainNumeroFacture } from "@/lib/facturation";
import type { LigneFacture } from "@/lib/facturation";

export type TypeEntiteApprobation =
  (typeof demandeApprobationTypeEnum.enumValues)[number];

/** Logique pure : un montant (toujours positif, voir appelants) dépasse le
 * seuil configuré. Seuil null ou absent = moteur désactivé. */
export function depasseSeuil(montant: number, seuil: number | null): boolean {
  if (seuil === null) return false;
  return Math.abs(montant) >= seuil;
}

export async function obtenirSeuilActif(): Promise<number | null> {
  const [parametres] = await db.select().from(parametresApprobation).limit(1);
  if (!parametres?.montantSeuil) return null;
  return Number(parametres.montantSeuil);
}

/** Crée une demande en attente au lieu d'appliquer directement la création.
 * `donnees` doit être le payload déjà validé par le schéma Zod de
 * l'entité visée : c'est ce qui est réinséré tel quel à l'approbation. */
export async function creerDemandeApprobation(
  typeEntite: TypeEntiteApprobation,
  montant: number,
  donnees: unknown,
  demandeParId: string | null,
) {
  const [demande] = await db
    .insert(demandesApprobation)
    .values({
      typeEntite,
      montant: String(montant),
      donnees: donnees as object,
      demandeParId,
    })
    .returning();
  return demande;
}

interface DonneesPaiementDemande {
  evenementId?: string | null;
  artisteId?: string | null;
  role?: string | null;
  montantSaisi?: number | null;
  montantCalcule?: number | null;
  factureRecue?: boolean;
  referenceFacture?: string | null;
  dateVersement?: string | null;
}

interface DonneesMouvementDemande {
  date: string;
  poste: string;
  sens: string;
  montant: number;
  justificatif?: string | null;
  rapproche?: boolean;
  compteNum?: string | null;
  compteLib?: string | null;
  compteTresorerieNum?: string;
  compteTresorerieLib?: string;
  journalCode?: string;
  journalLib?: string;
  pieceDate?: string | null;
  ecritureLib?: string | null;
}

interface DonneesAvoirDemande {
  factureOrigineId: string;
  contactId: string | null;
  evenementId: string | null;
  lignes: LigneFacture[];
  tauxTva: number;
  motif: string;
  creeParId: string | null;
}

/**
 * Applique une demande approuvée : crée réellement l'entité visée, à
 * partir du payload déjà validé stocké dans `donnees` à la création de la
 * demande. Appelé uniquement par la route d'approbation, après passage du
 * statut en "approuvee".
 */
export async function appliquerDemandeApprobation(demande: {
  typeEntite: TypeEntiteApprobation;
  donnees: unknown;
}) {
  if (demande.typeEntite === "paiement") {
    const d = demande.donnees as DonneesPaiementDemande;
    const [cree] = await db
      .insert(paiements)
      .values({
        evenementId: d.evenementId ?? null,
        artisteId: d.artisteId ?? null,
        role: d.role ?? null,
        montantSaisi: d.montantSaisi?.toString() ?? null,
        montantCalcule: d.montantCalcule?.toString() ?? null,
        factureRecue: d.factureRecue ?? false,
        referenceFacture: d.referenceFacture ?? null,
        dateVersement: d.dateVersement ?? null,
      })
      .returning();
    return cree;
  }

  if (demande.typeEntite === "mouvement") {
    const d = demande.donnees as DonneesMouvementDemande;
    const [cree] = await db
      .insert(mouvements)
      .values({
        date: d.date,
        poste: d.poste,
        sens: d.sens,
        montant: d.montant.toString(),
        justificatif: d.justificatif ?? null,
        rapproche: d.rapproche ?? false,
        compteNum: d.compteNum ?? null,
        compteLib: d.compteLib ?? null,
        ...(d.compteTresorerieNum ? { compteTresorerieNum: d.compteTresorerieNum } : {}),
        ...(d.compteTresorerieLib ? { compteTresorerieLib: d.compteTresorerieLib } : {}),
        ...(d.journalCode ? { journalCode: d.journalCode } : {}),
        ...(d.journalLib ? { journalLib: d.journalLib } : {}),
        pieceDate: d.pieceDate ?? null,
        ecritureLib: d.ecritureLib ?? null,
      })
      .returning();
    return cree;
  }

  // avoir_facture
  const d = demande.donnees as DonneesAvoirDemande;
  const montants = calculerMontantsFacture(d.lignes, d.tauxTva);
  const maintenant = new Date();
  const numero = await prochainNumeroFacture("avoir", maintenant.getFullYear());
  const [avoir] = await db
    .insert(factures)
    .values({
      statut: "avoir",
      numero,
      contactId: d.contactId,
      evenementId: d.evenementId,
      lignes: d.lignes,
      tauxTva: String(d.tauxTva),
      ...montants,
      dateEmission: maintenant.toISOString().slice(0, 10),
      factureOrigineId: d.factureOrigineId,
      motifAvoir: d.motif,
      creeParId: d.creeParId,
      valideeParId: d.creeParId,
      valideeLe: maintenant,
    })
    .returning();
  return avoir;
}
