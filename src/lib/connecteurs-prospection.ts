// Connecteurs de prospection (mail, Instagram, WhatsApp) : thread
// "Connecter mail/Insta/WhatsApp pour prospection", 27/12/2026 (D1 à D3).
// Chaque client connecte son propre compte, en plus du numéro WhatsApp
// Business de notification d'équipe (whatsappGroupes, inchangé) et de
// Brevo (e-mails transactionnels, inchangé).
//
// Le secret (jeton OAuth Gmail/Outlook, identifiants WABA, jeton
// Instagram...) n'est jamais stocké en clair : chiffré ici avec AES-256-GCM
// avant d'être écrit dans connecteursProspection.secretChiffre. Tant que
// CONNECTEURS_PROSPECTION_CLE n'est pas définie, toute tentative de
// chiffrer ou déchiffrer un secret échoue explicitement (pas de repli en
// clair), pour ne jamais écrire un jeton en clair en base par erreur de
// configuration.

import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "crypto";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  connecteursProspection,
  type prospectionCanalEnum,
} from "@/db/schema-metier";

export type CanalProspection = (typeof prospectionCanalEnum.enumValues)[number];

function cle(): Buffer {
  const secret = process.env.CONNECTEURS_PROSPECTION_CLE;
  if (!secret) {
    throw new Error(
      "CONNECTEURS_PROSPECTION_CLE non définie : impossible de chiffrer ou " +
        "déchiffrer un secret de connecteur de prospection.",
    );
  }
  // Dérivation déterministe depuis le secret d'environnement (chaîne
  // libre) vers une clé AES-256 de 32 octets, même principe qu'une clé de
  // session dérivée d'une phrase de passe.
  return scryptSync(secret, "connecteurs-prospection", 32);
}

export function chiffrerSecret(valeurClaire: string): string {
  const iv = randomBytes(12);
  const chiffreur = createCipheriv("aes-256-gcm", cle(), iv);
  const chiffre = Buffer.concat([
    chiffreur.update(valeurClaire, "utf8"),
    chiffreur.final(),
  ]);
  const tag = chiffreur.getAuthTag();
  return [iv, tag, chiffre].map((partie) => partie.toString("base64")).join(".");
}

export function dechiffrerSecret(valeurChiffree: string): string {
  const [ivB64, tagB64, chiffreB64] = valeurChiffree.split(".");
  if (!ivB64 || !tagB64 || !chiffreB64) {
    throw new Error("Secret de connecteur de prospection mal formé.");
  }
  const dechiffreur = createDecipheriv(
    "aes-256-gcm",
    cle(),
    Buffer.from(ivB64, "base64"),
  );
  dechiffreur.setAuthTag(Buffer.from(tagB64, "base64"));
  return Buffer.concat([
    dechiffreur.update(Buffer.from(chiffreB64, "base64")),
    dechiffreur.final(),
  ]).toString("utf8");
}

export async function obtenirConnecteur(canal: CanalProspection) {
  const [connecteur] = await db
    .select()
    .from(connecteursProspection)
    .where(
      and(
        eq(connecteursProspection.canal, canal),
        eq(connecteursProspection.connecte, true),
      ),
    )
    .limit(1);
  return connecteur ?? null;
}

export async function obtenirSecretConnecteur(
  canal: CanalProspection,
): Promise<string | null> {
  const connecteur = await obtenirConnecteur(canal);
  if (!connecteur?.secretChiffre) return null;
  return dechiffrerSecret(connecteur.secretChiffre);
}
