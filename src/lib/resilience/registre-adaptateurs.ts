// Registre des appels à des services tiers pouvant être rejoués en
// différé par le worker (voir src/workers/index.ts et
// src/lib/resilience/appel-resilient.ts). Chaque adaptateur est une
// fonction pure (ne dépend que de ses données, jamais d'une requête HTTP
// en cours) : c'est ce qui permet de la rejouer plus tard, dans le
// conteneur worker, sans contexte de requête.
//
// Pour ajouter un appel résilient : écrire l'adaptateur ici (ou dans son
// propre fichier puis le réexporter ici), l'appeler via
// `executerAvecRepli(nom, donnees)` au lieu d'un appel direct.
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { documents } from "@/db/schema-metier";
import {
  creerDemandeSignature,
  type SignataireUniversign,
} from "@/lib/universign";

export interface DonneesDemandeSignatureDifferee {
  documentId: string;
  nomDocument: string;
  cheminFichier: string;
  signataires: SignataireUniversign[];
}

// Rejoue une demande de signature Universign qui a échoué au moment de la
// requête initiale (service indisponible, timeout). Relit le fichier
// depuis le disque (le worker est un processus distinct, sans l'objet
// Buffer de la requête d'origine) et met à jour le document à l'issue.
async function rejouerDemandeSignatureUniversign(
  donnees: DonneesDemandeSignatureDifferee,
): Promise<void> {
  const { readFile } = await import("fs/promises");
  const path = await import("path");
  const { DOSSIER_DOCUMENTS } = await import("@/lib/documents-stockage");

  const fichier = await readFile(
    path.join(DOSSIER_DOCUMENTS, donnees.cheminFichier),
  );
  const transaction = await creerDemandeSignature({
    nomDocument: donnees.nomDocument,
    fichier,
    signataires: donnees.signataires,
  });

  await db
    .update(documents)
    .set({
      statutSignature: "envoye_signature",
      signaturePrestataireId: transaction.id,
      misAJourLe: new Date(),
    })
    .where(eq(documents.id, donnees.documentId));
}

export const ADAPTATEURS = {
  "universign.demander_signature": rejouerDemandeSignatureUniversign,
} as const;

export type NomAdaptateur = keyof typeof ADAPTATEURS;
