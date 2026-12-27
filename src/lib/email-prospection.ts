// Envoi depuis la boîte mail personnelle connectée (D1, thread "Connecter
// mail/Insta/WhatsApp pour prospection", 27/12/2026) : distinct de Brevo
// (src/lib/brevo-quota.ts, réservé aux e-mails transactionnels de
// l'application, jamais la boîte de l'utilisateur).
//
// v1 : connexion par SMTP authentifié (hôte, port, utilisateur, mot de
// passe d'application), compatible Gmail, Outlook et tout fournisseur IMAP
// générique sans attendre la validation OAuth de Google/Microsoft
// (plusieurs semaines, cf. cadrage). Le passage à un vrai bouton "Se
// connecter avec Google/Microsoft" (OAuth) reste possible plus tard sans
// changer ce qui suit : seule la provenance du secret dans
// connecteursProspection change, pas la fonction d'envoi elle-même.
//
// Tant que le connecteur n'est pas configuré, n'envoie rien (pas d'erreur
// bloquante pour l'appelant), même principe que whatsappConfigure().

import nodemailer from "nodemailer";
import { obtenirConnecteur, dechiffrerSecret } from "@/lib/connecteurs-prospection";

type IdentifiantsSmtp = {
  hote: string;
  port: number;
  securise: boolean;
  utilisateur: string;
  motDePasse: string;
};

function analyserIdentifiants(secretChiffre: string): IdentifiantsSmtp {
  return JSON.parse(dechiffrerSecret(secretChiffre));
}

export async function emailConfigure(): Promise<boolean> {
  const connecteur = await obtenirConnecteur("email");
  return Boolean(connecteur?.secretChiffre);
}

async function obtenirTransporteur() {
  const connecteur = await obtenirConnecteur("email");
  if (!connecteur?.secretChiffre) return null;

  const identifiants = analyserIdentifiants(connecteur.secretChiffre);
  return {
    transporteur: nodemailer.createTransport({
      host: identifiants.hote,
      port: identifiants.port,
      secure: identifiants.securise,
      auth: { user: identifiants.utilisateur, pass: identifiants.motDePasse },
    }),
    expediteur: connecteur.compteLabel ?? identifiants.utilisateur,
  };
}

export async function envoyerEmailProspection(
  destinataire: string,
  sujet: string,
  corps: string,
): Promise<void> {
  const connexion = await obtenirTransporteur();
  if (!connexion) return;

  await connexion.transporteur.sendMail({
    from: connexion.expediteur,
    to: destinataire,
    subject: sujet,
    text: corps,
  });
}

// Relance : même modèle de message que l'envoi initial, avec un sujet
// préfixé pour rester identifiable dans la boîte du destinataire.
export async function envoyerRelanceEmail(
  destinataire: string,
  modeleMessage: string,
): Promise<void> {
  await envoyerEmailProspection(destinataire, "Relance : MIDAS", modeleMessage);
}
