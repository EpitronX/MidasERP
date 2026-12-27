// Envoi d'e-mails transactionnels (facture, relance d'impayé) via un
// serveur SMTP générique, par nodemailer (bibliothèque libre, licence
// MIT : https://github.com/nodemailer/nodemailer, vérifié le
// 27/12/2026). Pas de dépendance à un service propriétaire : n'importe
// quel SMTP (Brevo, Gmail, un serveur de l'association...) convient, au
// choix de chaque client lors de sa configuration (voir .env.example).
//
// Même garde que whatsappConfigure() (src/lib/whatsapp.ts) : sans
// configuration SMTP, emailConfigure() est faux et envoyerEmail() ne
// fait rien (pas d'erreur bloquante pour l'appelant direct). Pour les
// tâches de fond (src/lib/taches-metier.ts), qui tournent dans le
// worker, l'absence de configuration lève une erreur explicite : la
// tâche échoue visiblement dans pgboss.job plutôt que de disparaître en
// silence.
import nodemailer from "nodemailer";

export interface PieceJointeEmail {
  nomFichier: string;
  contenu: Buffer;
  typeMime: string;
}

export interface EnvoiEmail {
  destinataire: string;
  sujet: string;
  corpsTexte: string;
  piecesJointes?: PieceJointeEmail[];
}

export function emailConfigure(): boolean {
  return Boolean(
    process.env.SMTP_HOST &&
      process.env.SMTP_PORT &&
      process.env.SMTP_FROM,
  );
}

let transporteur: ReturnType<typeof nodemailer.createTransport> | null = null;

function obtenirTransporteur() {
  if (transporteur) return transporteur;
  transporteur = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT),
    secure: process.env.SMTP_SECURE === "true",
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
      : undefined,
  });
  return transporteur;
}

/**
 * Envoie un e-mail. Lève une erreur si SMTP n'est pas configuré ou si
 * l'envoi échoue, afin qu'un appelant en tâche de fond (pg-boss) voie la
 * tâche échouer et la rejoue plutôt que de perdre l'envoi en silence.
 */
export async function envoyerEmail(options: EnvoiEmail): Promise<void> {
  if (!emailConfigure()) {
    throw new Error(
      "SMTP n'est pas configuré (SMTP_HOST / SMTP_PORT / SMTP_FROM, voir .env.example)",
    );
  }

  await obtenirTransporteur().sendMail({
    from: process.env.SMTP_FROM,
    to: options.destinataire,
    subject: options.sujet,
    text: options.corpsTexte,
    attachments: options.piecesJointes?.map((piece) => ({
      filename: piece.nomFichier,
      content: piece.contenu,
      contentType: piece.typeMime,
    })),
  });
}
