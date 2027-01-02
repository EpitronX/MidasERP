/**
 * Chiffrement AES-256-GCM des données sensibles.
 *
 * Périmètre minimal documenté :
 * - IBAN (paiements, mouvements, cotisations — champs `iban` ou identifiant bancaire lié)
 * - Clés API (futur, champs `clef` dans tables externes)
 * - Identifiants bancaires BIC
 *
 * Algorithme : AES-256-GCM via Web Crypto API (`crypto.subtle`), sans dépendance externe.
 * - IV aléatoire de 12 octets (96 bits) généré à chaque chiffrement
 * - AuthTag de 16 octets (128 bits) inclus dans la sortie
 * - Format de sortie : base64(iv):base64(ciphertext):base64(authTag)
 *
 * Clé de chiffrement :
 * - Variable d'environnement `CHIFFREMENT_CLE` (Base64, 32 octets = 256 bits)
 * - Génération recommandée : `openssl rand -base64 32`
 * - La clé est validée au démarrage (quand la variable est présente) : longueur décodée = 32 octets.
 *   Si la variable est absente, l'erreur est levée au premier appel (convention projet : env lues paresseusement).
 */
import { validerIban } from "@/lib/iban-valid";

const ALGORITHME = "AES-GCM" as const;
const LONGUEUR_IV_OCTETS = 12;
const LONGUEUR_TAG_OCTETS = 16;
const LONGUEUR_TAG_BITS = 128;
const LONGUEUR_CLE_OCTETS = 32;

/** Erreur explicite de chiffrement/configuration (message en français). */
function erreurChiffrement(message: string): Error {
  return new Error(message);
}

/**
 * Décode une chaîne Base64 en octets.
 * Lance une erreur explicite si la valeur n'est pas un Base64 valide.
 */
function decoderBase64(valeur: string, nomChamp: string): Uint8Array {
  if (typeof valeur !== "string" || valeur.trim().length === 0) {
    throw erreurChiffrement(`${nomChamp} est vide ou invalide.`);
  }
  // Validation stricte : refuse les caractères hors alphabet Base64.
  const normalise = valeur.trim();
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(normalise) || normalise.length % 4 !== 0) {
    throw erreurChiffrement(`${nomChamp} n'est pas un encodage Base64 valide.`);
  }
  const octets = Buffer.from(normalise, "base64");
  // Vérifie la fidélité du décodage (Buffer est permissif sur certaines entrées).
  const reencode = octets.toString("base64");
  if (reencode !== normalise) {
    throw erreurChiffrement(`${nomChamp} n'est pas un encodage Base64 valide.`);
  }
  return new Uint8Array(octets);
}

/** Encode des octets en Base64 standard. */
function encoderBase64(octets: Uint8Array): string {
  return Buffer.from(octets).toString("base64");
}

/**
 * Valide et charge la clé de chiffrement depuis l'environnement.
 * Vérification : la clé doit être du Base64 décodant en 32 octets (256 bits).
 */
function chargerCleBrute(): Uint8Array {
  const valeur = process.env.CHIFFREMENT_CLE;
  if (!valeur) {
    throw erreurChiffrement(
      "CHIFFREMENT_CLE n'est pas défini. Générer une clé avec : openssl rand -base64 32",
    );
  }
  const octets = decoderBase64(valeur, "CHIFFREMENT_CLE");
  if (octets.length !== LONGUEUR_CLE_OCTETS) {
    throw erreurChiffrement(
      `CHIFFREMENT_CLE doit décoder en ${LONGUEUR_CLE_OCTETS} octets (256 bits), reçu ${octets.length} octet(s).`,
    );
  }
  return octets;
}

let cleBruteCache: Uint8Array | null = null;

/** Retourne la clé brute (octets), validée et mise en cache. */
function obtenirCleBrute(): Uint8Array {
  if (cleBruteCache) {
    return cleBruteCache;
  }
  cleBruteCache = chargerCleBrute();
  return cleBruteCache;
}

// Validation au chargement du module quand la variable est présente :
// détecte une clé malformée au démarrage. Si la variable est absente,
// l'erreur est différée au premier appel (compatible build/tests sans env).
if (process.env.CHIFFREMENT_CLE) {
  obtenirCleBrute();
}

let cleCryptoPromise: Promise<CryptoKey> | null = null;

/** Retourne l'API Web Crypto (disponible nativement en Node 22 / navigateurs). */
function obtenirCrypto(): Crypto {
  const cryptoApi = globalThis.crypto;
  if (!cryptoApi?.subtle) {
    throw erreurChiffrement(
      "L'API Web Crypto (crypto.subtle) n'est pas disponible dans cet environnement.",
    );
  }
  return cryptoApi;
}

/** Importe la clé AES-256-GCM (mise en cache après le premier import). */
function obtenirCleCrypto(): Promise<CryptoKey> {
  if (!cleCryptoPromise) {
    const cryptoApi = obtenirCrypto();
    // Copie dans un ArrayBuffer "classique" pour satisfaire le typage BufferSource de Web Crypto.
    const copieCle = new Uint8Array(obtenirCleBrute());
    const copieCleBuffer = copieCle.buffer as ArrayBuffer;
    cleCryptoPromise = cryptoApi.subtle.importKey(
      "raw",
      copieCleBuffer,
      { name: ALGORITHME, length: LONGUEUR_CLE_OCTETS * 8 },
      false,
      ["encrypt", "decrypt"],
    );
  }
  return cleCryptoPromise;
}

/**
 * Chiffre une chaîne en clair avec AES-256-GCM.
 *
 * @param texteClair - Texte sensible à protéger (ne doit pas être vide).
 * @returns Chaîne au format `base64(iv):base64(ciphertext):base64(authTag)`.
 */
export async function chiffrer(texteClair: string): Promise<string> {
  if (typeof texteClair !== "string") {
    throw erreurChiffrement("Le texte à chiffrer doit être une chaîne.");
  }
  if (texteClair.length === 0) {
    throw erreurChiffrement("Le texte à chiffrer ne doit pas être vide.");
  }

  const cryptoApi = obtenirCrypto();
  const cle = await obtenirCleCrypto();
  const iv = cryptoApi.getRandomValues(new Uint8Array(LONGUEUR_IV_OCTETS));
  const donnees = new TextEncoder().encode(texteClair);

  const chiffreAvecTag = new Uint8Array(
    await cryptoApi.subtle.encrypt(
      { name: ALGORITHME, iv, tagLength: LONGUEUR_TAG_BITS },
      cle,
      donnees,
    ),
  );

  // Web Crypto concatène ciphertext + authTag ; on les sépare pour le format demandé.
  if (chiffreAvecTag.length < LONGUEUR_TAG_OCTETS) {
    throw erreurChiffrement("Résultat de chiffrement invalide (tag manquant).");
  }
  const indexTag = chiffreAvecTag.length - LONGUEUR_TAG_OCTETS;
  const ciphertext = chiffreAvecTag.slice(0, indexTag);
  const authTag = chiffreAvecTag.slice(indexTag);

  return `${encoderBase64(iv)}:${encoderBase64(ciphertext)}:${encoderBase64(authTag)}`;
}

/**
 * Déchiffre une chaîne produite par `chiffrer`.
 *
 * @param texteChiffre - Chaîne au format `base64(iv):base64(ciphertext):base64(authTag)`.
 * @returns Texte en clair.
 * @throws Error si le format est invalide ou si l'authTag ne correspond pas (donnée altérée/clé incorrecte).
 */
export async function dechiffrer(texteChiffre: string): Promise<string> {
  if (typeof texteChiffre !== "string" || texteChiffre.length === 0) {
    throw erreurChiffrement("Le texte chiffré doit être une chaîne non vide.");
  }

  const parties = texteChiffre.split(":");
  if (parties.length !== 3) {
    throw erreurChiffrement(
      "Format de texte chiffré invalide (attendu : iv:ciphertext:authTag en Base64).",
    );
  }

  const [ivB64, ciphertextB64, authTagB64] = parties;
  const iv = decoderBase64(ivB64, "IV");
  const ciphertext = decoderBase64(ciphertextB64, "Ciphertext");
  const authTag = decoderBase64(authTagB64, "AuthTag");

  if (iv.length !== LONGUEUR_IV_OCTETS) {
    throw erreurChiffrement(
      `IV invalide : ${LONGUEUR_IV_OCTETS} octets attendus, reçu ${iv.length}.`,
    );
  }
  if (authTag.length !== LONGUEUR_TAG_OCTETS) {
    throw erreurChiffrement(
      `AuthTag invalide : ${LONGUEUR_TAG_OCTETS} octets attendus, reçu ${authTag.length}.`,
    );
  }

  // Web Crypto attend ciphertext + authTag concaténés.
  // Copie dans des ArrayBuffer "classiques" pour satisfaire le typage BufferSource.
  const chiffreAvecTag = new Uint8Array(ciphertext.length + authTag.length);
  chiffreAvecTag.set(ciphertext, 0);
  chiffreAvecTag.set(authTag, ciphertext.length);
  const ivBuffer = new Uint8Array(iv);

  const cryptoApi = obtenirCrypto();
  const cle = await obtenirCleCrypto();

  let donneesClaires: ArrayBuffer;
  try {
    donneesClaires = await cryptoApi.subtle.decrypt(
      { name: ALGORITHME, iv: ivBuffer, tagLength: LONGUEUR_TAG_BITS },
      cle,
      chiffreAvecTag,
    );
  } catch {
    // Web Crypto lève une erreur générique (DOMException/OperationError) quand l'authTag est invalide.
    throw erreurChiffrement(
      "Déchiffrement impossible : authTag invalide, données altérées ou clé incorrecte.",
    );
  }

  return new TextDecoder().decode(donneesClaires);
}

/**
 * Chiffre un IBAN après validation et normalisation.
 *
 * @param iban - IBAN en clair (espaces/tirets acceptés).
 * @returns IBAN normalisé chiffré au format `iv:ciphertext:authTag`.
 * @throws Error si l'IBAN est invalide.
 */
export async function chiffrerIBAN(iban: string): Promise<string> {
  if (typeof iban !== "string") {
    throw erreurChiffrement("L'IBAN doit être une chaîne.");
  }
  const resultat = validerIban(iban);
  if (!resultat.valide) {
    throw erreurChiffrement(
      `IBAN invalide : ${resultat.erreur ?? "format ou clé de contrôle incorrect"}.`,
    );
  }
  // On chiffre la forme normalisée (majuscules, sans espaces) pour garantir un format canonique.
  return chiffrer(resultat.iban);
}

/**
 * Déchiffre un IBAN chiffré et vérifie sa validité.
 *
 * @param chiffre - IBAN chiffré au format `iv:ciphertext:authTag`.
 * @returns IBAN normalisé en clair.
 * @throws Error si le déchiffrement échoue ou si la valeur déchiffrée n'est pas un IBAN valide.
 */
export async function dechiffrerIBAN(chiffre: string): Promise<string> {
  const iban = await dechiffrer(chiffre);
  const resultat = validerIban(iban);
  if (!resultat.valide) {
    throw erreurChiffrement(
      "La valeur déchiffrée n'est pas un IBAN valide (donnée corrompue ou mauvaise clé).",
    );
  }
  return resultat.iban;
}
