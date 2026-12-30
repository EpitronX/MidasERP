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

// --- Bornes et constantes (T-050) -----------------------------------------

// Délai maximal par appel sortant vers Universign, constant et documenté :
// 10 s, en cohérence avec le standard du repo (3-10 s, cf. AbortSignal.timeout
// de src/lib/webhooks.ts, registre-cache.ts, cles-api-registre.ts,
// modules-client.ts, sav-registre.ts). Le signal couvre aussi la lecture du
// corps de réponse (text/json/arrayBuffer), donc l'ensemble des échanges du
// fichier : pas de socket maintenue ouverte au-delà du délai (les timeouts
// par défaut d'undici iraient jusqu'à ~300 s).
const DELAI_APPEL_UNIVERSIGN_MS = 10_000;

// Bornes d'entrée : les identifiants sont interpolés dans l'URL appelée
// (injection de chemin/paramètre à écarter), les autres champs sont envoyés
// tels quels au prestataire. Aucun schéma zod n'est importé ici (le fichier
// est autonome, zéro dépendance) : bornes locales.
const LONGUEUR_MAX_ID = 128;
const ID_RE = /^[A-Za-z0-9_-]+$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const LONGUEUR_MAX_EMAIL = 254;
const LONGUEUR_MAX_TEXTE = 200; // nom de document/transaction, nom complet
const LONGUEUR_MAX_ANCRE = 500; // ancre textuelle du gabarit PDF
const LONGUEUR_MAX_CHEMIN = 500;
const LONGUEUR_MAX_URL_BASE = 300;
const LANGUE_RE = /^[a-zA-Z]{2}([_-][a-zA-Z]{2,4})?$/; // fr, en, fr-FR…
const TAILLE_MAX_FICHIER_OCTETS = 20 * 1024 * 1024; // 20 Mo (PDF contractuel)
const LONGUEUR_MAX_CORPS_ERREUR = 300; // corps d'erreur du prestataire tronqué
const NBR_MAX_SIGNATAIRES = 10;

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
  const base = process.env.UNIVERSIGN_API_URL || "https://api.universign.com/v1";
  // L'URL est validée par src/lib/env.ts (urlHttp) si le module est chargé,
  // mais ce fichier lit process.env directement : garde locale fail-closed
  // (longueur bornée, schéma http(s) uniquement — aucun `javascript:`, etc.).
  if (base.length > LONGUEUR_MAX_URL_BASE || !/^https?:\/\//.test(base)) {
    throw new Error(
      "UNIVERSIGN_API_URL invalide : un http(s):// de 300 caractères maximum est attendu",
    );
  }
  return base;
}

function universignCle(): string {
  const cle = process.env.UNIVERSIGN_API_KEY;
  // Dégradation silencieuse documentée (règle D13) : si la variable est
  // absente, universignConfigure() renvoie false et l'appelant saute
  // l'étape de signature électronique sans bloquer le flux principal
  // (cf. src/app/api/documents/[id]/signature/route.ts qui renvoie un 500
  // JSON explicite). Ce throw n'intervient que si un appel est lancé
  // malgré l'absence de clé (erreur de programmation) : message homogène
  // en français, sans valeur d'environnement ni URL.
  if (!cle) {
    throw new Error("UNIVERSIGN_API_KEY n'est pas défini");
  }
  return cle;
}

// Aucune URL complète ne doit fuiter dans les messages d'erreur : le corps
// renvoyé par le prestataire peut contenir des liens internes. Tronqué à
// LONGUEUR_MAX_CORPS_ERREUR pour éviter de faire grossir l'erreur sans borne.
function formaterCorpsErreur(corps: string): string {
  return corps
    .replace(/https?:\/\/\S+/g, "[URL masquée]")
    .slice(0, LONGUEUR_MAX_CORPS_ERREUR);
}

function verifierIdUniversign(valeur: string, libelle: string): string {
  if (valeur.length === 0 || valeur.length > LONGUEUR_MAX_ID || !ID_RE.test(valeur)) {
    throw new Error(
      `${libelle} est invalide : 1 à ${LONGUEUR_MAX_ID} caractères (lettres, chiffres, - et _) attendus`,
    );
  }
  return valeur;
}

function verifierTexteUniversign(valeur: string, libelle: string, maximum: number): string {
  const texte = valeur.trim();
  if (texte.length === 0 || texte.length > maximum) {
    throw new Error(`${libelle} est invalide : 1 à ${maximum} caractères attendus`);
  }
  return texte;
}

function verifierEmailUniversign(valeur: string): string {
  const email = valeur.trim();
  if (email.length > LONGUEUR_MAX_EMAIL || !EMAIL_RE.test(email)) {
    throw new Error(`L'adresse e-mail du signataire est invalide (${LONGUEUR_MAX_EMAIL} caractères maximum)`);
  }
  return email;
}

function verifierLangueUniversign(valeur: string): string {
  if (!LANGUE_RE.test(valeur)) {
    throw new Error("La langue est invalide : un code ISO court est attendu (ex. fr, en, fr-FR)");
  }
  return valeur;
}

async function appelUniversign(chemin: string, options: RequestInit = {}): Promise<Response> {
  // Garde défensive : le chemin est construit internelement à partir
  // d'identifiants déjà validés, mais il ne doit jamais contenir d'espace
  // ni échapper du préfixe de base.
  if (!chemin.startsWith("/") || chemin.length > LONGUEUR_MAX_CHEMIN || /\s/.test(chemin)) {
    throw new Error("Chemin d'appel Universign invalide");
  }

  const base = universignBase();
  const cle = universignCle();

  let reponse: Response;
  try {
    reponse = await fetch(`${base}${chemin}`, {
      ...options,
      // Timeout constant documenté (voir DELAI_APPEL_UNIVERSIGN_MS) : le
      // signal est propagé à la lecture du corps, donc l'échange complet est
      // borné à 10 s.
      signal: AbortSignal.timeout(DELAI_APPEL_UNIVERSIGN_MS),
      headers: {
        Authorization: `Bearer ${cle}`,
        "Content-Type": "application/json",
        ...(options.headers ?? {}),
      },
    });
  } catch {
    // Message homogène en français, sans cause ni URL complète : la cause
    // undici (TimeoutError/DNS) contiendrait l'URL complète du prestataire.
    throw new Error(
      `Universign ${chemin} injoignable : délai de ${DELAI_APPEL_UNIVERSIGN_MS} ms dépassé ou erreur réseau`,
    );
  }

  if (!reponse.ok) {
    const corps = await reponse.text();
    throw new Error(`Universign ${chemin} a échoué (${reponse.status}) : ${formaterCorpsErreur(corps)}`);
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
  if (demande.signataires.length > NBR_MAX_SIGNATAIRES) {
    throw new Error(`Trop de signataires : ${NBR_MAX_SIGNATAIRES} au maximum`);
  }

  // Bornes d'entrée (T-050) : champs métier envoyés au prestataire.
  const nomDocument = verifierTexteUniversign(demande.nomDocument, "Le nom du document", LONGUEUR_MAX_TEXTE);
  if (demande.fichier.length === 0) {
    throw new Error("Le fichier à faire signer est vide");
  }
  if (demande.fichier.length > TAILLE_MAX_FICHIER_OCTETS) {
    throw new Error("Le fichier à faire signer dépasse la taille maximale de 20 Mo");
  }
  const langue = demande.langue !== undefined ? verifierLangueUniversign(demande.langue) : "fr";
  const nomTransaction =
    demande.nomTransaction !== undefined
      ? verifierTexteUniversign(demande.nomTransaction, "Le nom de la transaction", LONGUEUR_MAX_TEXTE)
      : undefined;

  const signataires = demande.signataires.map((signataire) => ({
    email: verifierEmailUniversign(signataire.email),
    nomComplet:
      signataire.nomComplet !== undefined
        ? verifierTexteUniversign(signataire.nomComplet, "Le nom complet du signataire", LONGUEUR_MAX_TEXTE)
        : undefined,
    ancreChamp: verifierTexteUniversign(signataire.ancreChamp, "L'ancre de signature", LONGUEUR_MAX_ANCRE),
  }));

  const champs = signataires.map((signataire, index) => ({
    id: `champ_${index}`,
    type: "signature",
    anchor: signataire.ancreChamp,
  }));

  const signatures = signataires.map((signataire, index) => ({
    field: `champ_${index}`,
    signer: signataire.email,
  }));

  const participants = signataires.map((signataire) => ({
    email: signataire.email,
    schedule: [0],
    ...(signataire.nomComplet ? { full_name: signataire.nomComplet } : {}),
  }));

  const corps = {
    autostart: true,
    name: nomTransaction ?? nomDocument,
    language: langue,
    documents: [
      {
        name: nomDocument,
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
  // Identifiant interpolé dans l'URL : format strict (anti-injection).
  const id = verifierIdUniversign(transactionId, "L'identifiant de transaction");
  const reponse = await appelUniversign(`/transactions/${id}`);
  return versTransaction((await reponse.json()) as ReponseTransactionUniversign);
}

export async function annulerTransaction(transactionId: string): Promise<void> {
  const id = verifierIdUniversign(transactionId, "L'identifiant de transaction");
  await appelUniversign(`/transactions/${id}/cancel`, { method: "POST" });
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
  const idTransaction = verifierIdUniversign(transactionId, "L'identifiant de transaction");
  const idDocument = verifierIdUniversign(documentId, "L'identifiant de document");
  const chemin = options.immediat
    ? `/transactions/${idTransaction}/archive/documents/${idDocument}/download`
    : `/archives/${idTransaction}/documents/${idDocument}/download`;
  const reponse = await appelUniversign(chemin);
  return Buffer.from(await reponse.arrayBuffer());
}

// Télécharge l'attestation de preuve (evidence file). Une transaction
// annulée ou expirée utilise un chemin différent (sans /archives).
export async function telechargerAttestation(
  transactionId: string,
  options: { langue?: string; annuleeOuExpiree?: boolean } = {},
): Promise<Buffer> {
  const idTransaction = verifierIdUniversign(transactionId, "L'identifiant de transaction");
  const langue = options.langue !== undefined ? verifierLangueUniversign(options.langue) : "fr";
  const chemin = options.annuleeOuExpiree
    ? `/transactions/${idTransaction}/requester-attestation?lang=${langue}`
    : `/archives/${idTransaction}/requester-attestation?lang=${langue}`;
  const reponse = await appelUniversign(chemin);
  return Buffer.from(await reponse.arrayBuffer());
}
