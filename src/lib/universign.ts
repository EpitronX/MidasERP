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

// Idempotence (T-051) : la création d'une transaction est le seul appel
// non idempotent du fichier (POST avec `autostart: true` → e-mail
// d'invitation immédiat). Deux gardes locales complémentaires y sont
// posées : coalescence des créations identiques en vol + fenêtre de rejeu
// des créations abouties (voir « Idempotence de la création » plus bas).
// Limite assumée : mémoire par process, aucune coordination entre
// instances (comme les autres caches du repo).

import { createHash, randomUUID } from "node:crypto";
import { estSentinelleEnv } from "@/lib/env";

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

// --- Idempotence des appels sortants (T-051) ------------------------------

// En-tête envoyé sur les appels sortants vers Universign. La doc du
// prestataire (apps.universign.com/docs/api) ne référence aucun en-tête
// d'idempotence : il est envoyé au standard de fait (Idempotency-Key) et
// sert de repère de traçabilité côté prestataire si cette capacité
// apparaît. La protection réelle contre les doubles transactions (audit
// P2-3 : réponse perdue après timeout T-050, rollback puis rejeu) tient à
// la stabilité de la clé fournie par l'appelant — une clé aléatoire
// générée à la volée ne dédoublonne pas un rejeu, elle documente
// seulement l'appel. Universign répond par ailleurs 409 Conflict sur un
// rejeu concurrent (signal nominal de rejeu côté client).
const ENTETE_IDEMPOTENCE = "Idempotency-Key";

// --- Déduplication des webhooks (T-051) -----------------------------------

// Livraisons webhook déjà traitées (clé → horodatage d'expiration), en
// mémoire du processus comme src/lib/limiteur.ts : le repo n'a ni Redis
// ni magasin partagé, et les re-livraisons d'Universign se font depuis
// la même instance. Limite connue identique au limiteur : la carte se
// réinitialise au redémarrage et ne couvre pas plusieurs instances derrière
// un répartiteur — la garde base (statutSignature = "signe") reste le
// filet de sécurité contre un double traitement.
const DUREE_MEMOIRE_WEBHOOK_MS = 24 * 60 * 60 * 1000; // 24 h
const TAILLE_MAX_MEMOIRE_WEBHOOK = 1000; // plafond d'entrées en mémoire
// Clé combinée "transaction:état" : identifiant + état, bornes comprises.
const LONGUEUR_MAX_CLE_WEBHOOK = 2 * LONGUEUR_MAX_ID + 1;

// --- Idempotence de la création (T-051) -----------------------------------

// Fenêtre pendant laquelle une création strictement identique déjà aboutie
// est rejouée localement au lieu d'être renvoyée au prestataire : couvre le
// rejeu immédiat après une réponse perdue (timeout/rollback puis nouvelle
// tentative) ou un double submit. Les échecs ne sont jamais mémorisés :
// après un refus du prestataire, la relance reste libre.
const FENETRE_IDEMPOTENCE_MS = 60_000;

// Créations en vol (coalescence : deux appels identiques concurrents ne
// partagent qu'un seul POST) et créations abouties récentes (rejeu),
// indexées par empreinte SHA-256 de la demande normalisée.
const creationsEnCours = new Map<string, Promise<TransactionUniversign>>();
const creationsRecentes = new Map<string, { transaction: TransactionUniversign; le: number }>();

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
  // Clé d'idempotence (T-051) : à garder stable sur le rejeu d'une même
  // demande (ex. dérivée de l'identifiant du document métier) pour que le
  // prestataire puisse reconnaître la répétition. Absente → clé aléatoire
  // générée à la volée (traçabilité uniquement, cf. verifierCleIdempotence).
  idempotencyKey?: string;
}

export interface TransactionUniversign {
  id: string;
  state: string;
  name?: string;
  documentId?: string;
}

function valeurUniversign(nom: "UNIVERSIGN_API_KEY" | "UNIVERSIGN_API_URL"): string | undefined {
  const valeur = process.env[nom];
  if (typeof valeur !== "string") return undefined;
  const nettoyee = valeur.trim();
  if (nettoyee === "" || estSentinelleEnv(nettoyee)) return undefined;
  return nettoyee;
}

export function universignConfigure(): boolean {
  return valeurUniversign("UNIVERSIGN_API_KEY") !== undefined;
}

// Hôte de production par défaut. Pour tester sans frais, définir
// UNIVERSIGN_API_URL=https://api.alpha.universign.com/v1 (environnement
// alpha / bac à sable d'Universign).
function universignBase(): string {
  const base = valeurUniversign("UNIVERSIGN_API_URL") || "https://api.universign.com/v1";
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
  const cle = valeurUniversign("UNIVERSIGN_API_KEY");
  // Dégradation silencieuse documentée (règle D13) : si la variable est
  // absente, universignConfigure() renvoie false et l'appelant saute
  // l'étape de signature électronique sans bloquer le flux principal
  // (cf. src/app/api/documents/[id]/signature/route.ts qui renvoie un 500
  // JSON explicite). Ce throw n'intervient que si un appel est lancé
  // malgré l'absence de clé (erreur de programmation) : message homogène
  // en français, sans valeur d'environnement ni URL.
  if (!cle) {
    throw new Error("UNIVERSIGN_API_KEY n'est pas defini (ou valeur placeholder). Signature electronique desactivee.");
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

// Erreur typée (T-051) : le délai a expiré APRÈS envoi de la création de
// transaction, l'issue est donc inconnue — la requête a pu être traitée
// côté Universign alors que la réponse est perdue. L'appelant ne doit pas
// relancer à l'aveugle (sinon 2ᵉ transaction → double e-mail
// d'invitation) : vérifier d'abord le statut, ou annuler l'éventuelle
// orpheline. Le message reste sans URL complète ni secret (D13).
export class ErreurIssueInconnueUniversign extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ErreurIssueInconnueUniversign";
  }
}

function verifierIdUniversign(valeur: string, libelle: string): string {
  if (valeur.length === 0 || valeur.length > LONGUEUR_MAX_ID || !ID_RE.test(valeur)) {
    throw new Error(
      `${libelle} est invalide : 1 à ${LONGUEUR_MAX_ID} caractères (lettres, chiffres, - et _) attendus`,
    );
  }
  return valeur;
}

// Clé d'idempotence fournie par l'appelant (T-051) : même format strict
// que les identifiants — la clé part dans un en-tête HTTP, aucune valeur
// libre ne doit y figer (injection d'en-tête écartée).
function verifierCleIdempotence(valeur: string): string {
  if (valeur.length === 0 || valeur.length > LONGUEUR_MAX_ID || !ID_RE.test(valeur)) {
    throw new Error(
      `La clé d'idempotence est invalide : 1 à ${LONGUEUR_MAX_ID} caractères (lettres, chiffres, - et _) attendus`,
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

// Options d'appel : `idempotencyKey` (T-051) n'est pas une option
// standard de RequestInit — il est extrait avant le fetch et transmis en
// en-tête, jamais laissé dans la requête.
interface OptionsAppelUniversign extends RequestInit {
  idempotencyKey?: string;
}

// `issueInconnueSurTimeout` : true sur le POST de création (T-051) — si le
// délai expire après envoi, l'issue est inconnue et l'erreur typée
// correspondante est levée pour interdire une relance aveugle.
async function appelUniversign(
  chemin: string,
  options: OptionsAppelUniversign = {},
  issueInconnueSurTimeout = false,
): Promise<Response> {
  // Garde défensive : le chemin est construit internelement à partir
  // d'identifiants déjà validés, mais il ne doit jamais contenir d'espace
  // ni échapper du préfixe de base.
  if (!chemin.startsWith("/") || chemin.length > LONGUEUR_MAX_CHEMIN || /\s/.test(chemin)) {
    throw new Error("Chemin d'appel Universign invalide");
  }

  const base = universignBase();
  const cle = universignCle();
  const { idempotencyKey, ...requete } = options;

  let reponse: Response;
  try {
    reponse = await fetch(`${base}${chemin}`, {
      ...requete,
      // Timeout constant documenté (voir DELAI_APPEL_UNIVERSIGN_MS) : le
      // signal est propagé à la lecture du corps, donc l'échange complet est
      // borné à 10 s.
      signal: AbortSignal.timeout(DELAI_APPEL_UNIVERSIGN_MS),
      headers: {
        Authorization: `Bearer ${cle}`,
        "Content-Type": "application/json",
        // Clé d'idempotence (T-051) : présente sur chaque appel sortant
        // pour la traçabilité des rejeux (cf. ENTETE_IDEMPOTENCE).
        ...(idempotencyKey !== undefined ? { [ENTETE_IDEMPOTENCE]: idempotencyKey } : {}),
        ...(options.headers ?? {}),
      },
    });
  } catch (erreur) {
    // Timeout/abort du signal APRÈS envoi (undici : name TimeoutError) :
    // le délai a pu expirer pendant que le prestataire traitait déjà la
    // requête → issue inconnue signalée explicitement (T-051). Les autres
    // causes réseau (DNS, refus de connexion) surviennent avant envoi :
    // message générique inchangé.
    const nomCause =
      typeof erreur === "object" && erreur !== null && "name" in erreur
        ? String((erreur as { name: unknown }).name)
        : "";
    if (issueInconnueSurTimeout && (nomCause === "TimeoutError" || nomCause === "AbortError")) {
      throw new ErreurIssueInconnueUniversign(
        `Universign ${chemin} : délai de ${DELAI_APPEL_UNIVERSIGN_MS} ms dépassé après envoi, issue inconnue — la transaction a peut-être été créée côté prestataire, vérifier son statut avant une nouvelle tentative`,
      );
    }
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

// Empreinte d'une demande de création (T-051) : sha256 des champs
// normalisés + sha256 du fichier (éviter une clé de Map de 28 Mo pour un
// PDF de 20 Mo). Deux demandes strictement identiques = même opération
// métier = même empreinte ; tout champ différent (contenu, signataire,
// ancre, langue…) produit une empreinte distincte.
function empreinteCreation(
  nomDocument: string,
  langue: string,
  nomTransaction: string | undefined,
  signataires: { email: string; nomComplet?: string; ancreChamp: string }[],
  fichier: Buffer,
): string {
  return createHash("sha256")
    .update(
      JSON.stringify({
        nomDocument,
        langue,
        nomTransaction: nomTransaction ?? null,
        signataires: signataires.map((signataire) => [
          signataire.email,
          signataire.nomComplet ?? null,
          signataire.ancreChamp,
        ]),
        fichier: createHash("sha256").update(fichier).digest("hex"),
      }),
    )
    .digest("hex");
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

  // Idempotence (T-051) : une création identique déjà en vol partage le
  // même appel réseau (coalescence) ; une déjà aboutie dans la fenêtre est
  // rejouée localement. Les échecs ne sont pas mémorisés → relance libre
  // après rollback côté appelant.
  // Clé d'idempotence sortante (T-051) : fournie par l'appelant si elle
  // est stable sur le rejeu, sinon générée pour la traçabilité de l'appel.
  const idempotencyKey =
    demande.idempotencyKey !== undefined
      ? verifierCleIdempotence(demande.idempotencyKey)
      : randomUUID();
  const empreinte = empreinteCreation(
    nomDocument,
    langue,
    nomTransaction ?? nomDocument,
    signataires,
    demande.fichier,
  );
  const enCours = creationsEnCours.get(empreinte);
  if (enCours !== undefined) return enCours;
  const anterieur = creationsRecentes.get(empreinte);
  if (anterieur !== undefined) {
    if (Date.now() - anterieur.le < FENETRE_IDEMPOTENCE_MS) return anterieur.transaction;
    creationsRecentes.delete(empreinte);
  }

  const creation = (async (): Promise<TransactionUniversign> => {
    const reponse = await appelUniversign(
      "/transactions",
      { method: "POST", body: JSON.stringify(corps), idempotencyKey },
      // Issue inconnue si le délai expire après envoi (voir
      // ErreurIssueInconnueUniversign).
      true,
    );
    return versTransaction((await reponse.json()) as ReponseTransactionUniversign);
  })();

  creationsEnCours.set(empreinte, creation);
  try {
    const transaction = await creation;
    // Fenêtre glissante : purge des entrées expirées puis mémorisation.
    const maintenant = Date.now();
    for (const [cle, entree] of creationsRecentes) {
      if (maintenant - entree.le >= FENETRE_IDEMPOTENCE_MS) creationsRecentes.delete(cle);
    }
    creationsRecentes.set(empreinte, { transaction, le: maintenant });
    return transaction;
  } finally {
    creationsEnCours.delete(empreinte);
  }
}

export async function obtenirStatutTransaction(
  transactionId: string,
): Promise<TransactionUniversign> {
  // Identifiant interpolé dans l'URL : format strict (anti-injection).
  const id = verifierIdUniversign(transactionId, "L'identifiant de transaction");
  // Vérification (T-051) : clé stable par transaction — deux contrôles du
  // même statut portent la même clé, le rejeu reste reconnaissable.
  const reponse = await appelUniversign(`/transactions/${id}`, {
    idempotencyKey: `statut-${id}`,
  });
  return versTransaction((await reponse.json()) as ReponseTransactionUniversign);
}

export async function annulerTransaction(transactionId: string): Promise<void> {
  const id = verifierIdUniversign(transactionId, "L'identifiant de transaction");
  // POST mutante (T-051) : clé stable par transaction pour qu'un rejeu de
  // l'annulation ne soit pas interprété comme une nouvelle opération.
  await appelUniversign(`/transactions/${id}/cancel`, {
    method: "POST",
    idempotencyKey: `annulation-${id}`,
  });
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

// --- Déduplication des webhooks (T-051) -----------------------------------

// Livraisons déjà traitées (clé → expiration, cf. DUREE_MEMOIRE_WEBHOOK_MS).
// Mémoire du processus : pas de Redis dans le repo, et les re-livraisons
// d'Universign visent la même instance (limite connue documentée en tête
// de section, identique à src/lib/limiteur.ts).
let webhooksTraites = new Map<string, number>();

function verifierCleWebhookUniversign(cle: string): void {
  if (cle.length === 0 || cle.length > LONGUEUR_MAX_CLE_WEBHOOK) {
    throw new Error(
      `La clé de déduplication webhook est invalide : 1 à ${LONGUEUR_MAX_CLE_WEBHOOK} caractères attendus`,
    );
  }
}

function purgerWebhooksExpires(maintenant: number): void {
  for (const [cle, expireLe] of webhooksTraites) {
    if (expireLe <= maintenant) webhooksTraites.delete(cle);
  }
}

// Construit la clé de dédup d'une livraison : transaction + état, donc un
// événement déjà traité est reconnu même re-livré à l'identique. Le
// transactionId passe par le contrôle strict T-050 ; l'état n'est utilisé
// que comme clé de Map (jamais dans un chemin ni une requête) : bornes de
// longueur suffisent.
export function cleWebhookUniversign(transactionId: string, state: string): string {
  const id = verifierIdUniversign(transactionId, "L'identifiant de transaction");
  const etat = state.trim();
  if (etat.length === 0 || etat.length > LONGUEUR_MAX_ID) {
    throw new Error(`L'état de transaction est invalide : 1 à ${LONGUEUR_MAX_ID} caractères attendus`);
  }
  return `${id}:${etat}`;
}

// true si cette livraison a déjà été traitée → la re-livraison reçoit un
// 200 sans action (aucun appel sortant, aucun ré-écriture).
export function estWebhookUniversignTraite(cle: string): boolean {
  verifierCleWebhookUniversign(cle);
  const expireLe = webhooksTraites.get(cle);
  if (expireLe === undefined) return false;
  if (expireLe <= Date.now()) {
    webhooksTraites.delete(cle);
    return false;
  }
  return true;
}

// À appeler UNIQUEMENT une fois le traitement abouti : un échec n'est
// jamais mémorisé, il reste rejouable par une re-livraison ultérieure.
export function marquerWebhookUniversignTraite(cle: string): void {
  verifierCleWebhookUniversign(cle);
  const maintenant = Date.now();
  purgerWebhooksExpires(maintenant);
  // Plafond : une fois la carte pleine, on retire les entrées qui expirent
  // le plus tôt (jamais les fraîches). Un oubli ne fait que re-traiter un
  // événement — la garde base (statutSignature = "signe") empêche toute
  // double écriture — jamais l'inverse.
  if (webhooksTraites.size >= TAILLE_MAX_MEMOIRE_WEBHOOK) {
    const parExpiration = [...webhooksTraites].sort((a, b) => a[1] - b[1]);
    const aRetirer = Math.floor(TAILLE_MAX_MEMOIRE_WEBHOOK / 2);
    for (const [ancienne] of parExpiration.slice(0, aRetirer)) {
      webhooksTraites.delete(ancienne);
    }
  }
  webhooksTraites.set(cle, maintenant + DUREE_MEMOIRE_WEBHOOK_MS);
}

// Réinitialisation — réservé aux tests (chaque cas repart d'une carte
// vide) et au redémarrage du processus.
export function reinitialiserWebhooksUniversign(): void {
  webhooksTraites = new Map();
}
