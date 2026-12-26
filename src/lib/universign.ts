// Client API Universign (prestataire de signature électronique choisi
// pour les contrats artistes, cf. thread "Ajouter la signature
// électronique", paiement à l'usage sans abonnement). Lazy comme
// src/lib/stripe.ts : ne lit UNIVERSIGN_API_KEY qu'au premier usage réel.
// Non testé avec une vraie clé (aucune fournie pendant le développement) :
// à vérifier avant la première demande réelle, idéalement d'abord contre
// l'environnement alpha (bac à sable) d'Universign.
//
// Un seul document par transaction est géré ici (cas des contrats
// artistes : un PDF, un ou plusieurs signataires). Le champ de signature
// de chaque signataire est positionné par ancrage textuel (`ancreChamp`),
// c'est-à-dire la chaîne exacte du gabarit PDF sous laquelle Universign
// place le champ, plutôt que des coordonnées x/y fixes qui dépendraient
// de la mise en page de chaque document.

export interface SignataireUniversign {
  email: string;
  nomComplet?: string;
  // Texte exact du gabarit PDF sous lequel placer le champ de signature
  // de ce signataire (ex. "Signature de l'artiste :").
  ancreChamp: string;
}

export interface DemandeSignatureUniversign {
  nomDocument: string;
  fichier: Buffer;
  signataires: SignataireUniversign[];
  langue?: string;
  nomTransaction?: string;
}

export interface TransactionUniversign {
  id: string;
  state: string;
  name?: string;
  documentId?: string;
}

export function universignConfigure(): boolean {
  return Boolean(process.env.UNIVERSIGN_API_KEY);
}

// Hôte de production par défaut. Pour tester sans frais, définir
// UNIVERSIGN_API_URL=https://api.alpha.universign.com/v1 (environnement
// alpha / bac à sable d'Universign).
function universignBase(): string {
  return process.env.UNIVERSIGN_API_URL || "https://api.universign.com/v1";
}

function universignCle(): string {
  const cle = process.env.UNIVERSIGN_API_KEY;
  if (!cle) {
    throw new Error("UNIVERSIGN_API_KEY n'est pas défini");
  }
  return cle;
}

async function appelUniversign(chemin: string, options: RequestInit = {}): Promise<Response> {
  const reponse = await fetch(`${universignBase()}${chemin}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${universignCle()}`,
      "Content-Type": "application/json",
      ...(options.headers ?? {}),
    },
  });

  if (!reponse.ok) {
    const corps = await reponse.text();
    throw new Error(`Universign ${chemin} a échoué (${reponse.status}) : ${corps}`);
  }

  return reponse;
}

interface ReponseTransactionUniversign {
  id: string;
  state: string;
  name?: string;
  documents?: { id: string }[];
}

function versTransaction(donnees: ReponseTransactionUniversign): TransactionUniversign {
  return {
    id: donnees.id,
    state: donnees.state,
    name: donnees.name,
    documentId: donnees.documents?.[0]?.id,
  };
}

// Crée et démarre en un seul appel une transaction de signature simple
// (un document, un champ de signature par signataire). Le signataire
// reçoit immédiatement l'e-mail d'invitation d'Universign.
export async function creerDemandeSignature(
  demande: DemandeSignatureUniversign,
): Promise<TransactionUniversign> {
  if (demande.signataires.length === 0) {
    throw new Error("Au moins un signataire est requis");
  }

  const champs = demande.signataires.map((signataire, index) => ({
    id: `champ_${index}`,
    type: "signature",
    anchor: signataire.ancreChamp,
  }));

  const signatures = demande.signataires.map((_signataire, index) => ({
    field: `champ_${index}`,
    signer: demande.signataires[index].email,
  }));

  const participants = demande.signataires.map((signataire) => ({
    email: signataire.email,
    schedule: [0],
    ...(signataire.nomComplet ? { full_name: signataire.nomComplet } : {}),
  }));

  const corps = {
    autostart: true,
    name: demande.nomTransaction ?? demande.nomDocument,
    language: demande.langue ?? "fr",
    documents: [
      {
        name: demande.nomDocument,
        content: demande.fichier.toString("base64"),
        fields: champs,
      },
    ],
    signatures,
    participants,
  };

  const reponse = await appelUniversign("/transactions", {
    method: "POST",
    body: JSON.stringify(corps),
  });

  return versTransaction((await reponse.json()) as ReponseTransactionUniversign);
}

export async function obtenirStatutTransaction(
  transactionId: string,
): Promise<TransactionUniversign> {
  const reponse = await appelUniversign(`/transactions/${transactionId}`);
  return versTransaction((await reponse.json()) as ReponseTransactionUniversign);
}

export async function annulerTransaction(transactionId: string): Promise<void> {
  await appelUniversign(`/transactions/${transactionId}/cancel`, { method: "POST" });
}

// Télécharge le document signé. Par défaut via /archives (recommandé par
// Universign, disponible tant que la transaction reste archivée) ; passer
// immediat: true pour /transactions/.../archive/... juste après l'état
// "completed" (disponible seulement 60 jours, mais sans attendre
// l'archivage qui peut prendre quelques minutes).
export async function telechargerDocumentSigne(
  transactionId: string,
  documentId: string,
  options: { immediat?: boolean } = {},
): Promise<Buffer> {
  const chemin = options.immediat
    ? `/transactions/${transactionId}/archive/documents/${documentId}/download`
    : `/archives/${transactionId}/documents/${documentId}/download`;
  const reponse = await appelUniversign(chemin);
  return Buffer.from(await reponse.arrayBuffer());
}

// Télécharge l'attestation de preuve (evidence file). Une transaction
// annulée ou expirée utilise un chemin différent (sans /archives).
export async function telechargerAttestation(
  transactionId: string,
  options: { langue?: string; annuleeOuExpiree?: boolean } = {},
): Promise<Buffer> {
  const langue = options.langue ?? "fr";
  const chemin = options.annuleeOuExpiree
    ? `/transactions/${transactionId}/requester-attestation?lang=${langue}`
    : `/archives/${transactionId}/requester-attestation?lang=${langue}`;
  const reponse = await appelUniversign(chemin);
  return Buffer.from(await reponse.arrayBuffer());
}
