// Envoi d'email transactionnel via l'API Brevo (fournisseur déjà utilisé
// par l'application pour les campagnes clients, voir src/lib/brevo-quota.ts
// et BREVO_QUOTA_CLE_INTERNE). Clé distincte : BREVO_API_KEY est la clé
// propre à CE conteneur client, utilisée uniquement pour ses emails
// transactionnels internes (résumé quotidien de notifications, pas de
// campagne). Sans clé, aucun email n'est envoyé, sans erreur bloquante
// (même principe que DEEPL_API_KEY pour la traduction de la vitrine).
export async function envoyerEmailTransactionnel(params: {
  destinataire: string;
  sujet: string;
  html: string;
}): Promise<boolean> {
  const cle = process.env.BREVO_API_KEY;
  const expediteur = process.env.BREVO_EXPEDITEUR;
  if (!cle || !expediteur) return false;

  const reponse = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "api-key": cle,
    },
    body: JSON.stringify({
      sender: { email: expediteur, name: "MIDAS ERP" },
      to: [{ email: params.destinataire }],
      subject: params.sujet,
      htmlContent: params.html,
    }),
  });

  return reponse.ok;
}
