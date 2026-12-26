// Appels du conteneur client vers le registre central pour le module SAV
// (REGISTRE_URL + CLIENT_ID), même logique non bloquante que
// vitrine-portfolio.ts (D13) : si le registre est injoignable ou non
// configuré, les pages /support l'affichent sans faire planter
// l'application.
export type Ticket = {
  id: string;
  sujet: string;
  description: string | null;
  statut: string;
  priorite: string;
  createdAt: string;
};

export type MessageTicket = {
  id: string;
  auteur: "client" | "editeur";
  auteurNom: string | null;
  contenu: string;
  createdAt: string;
};

export type QuotaSav = {
  ticketsCeMois: number;
  plafond: number | null;
  horsForfait: boolean;
};

function configuration(): { urlRegistre: string; clientId: string } | undefined {
  const urlRegistre = process.env.REGISTRE_URL;
  const clientId = process.env.CLIENT_ID;
  if (!urlRegistre || !clientId) return undefined;
  return { urlRegistre, clientId };
}

async function appelRegistre<T>(
  chemin: string,
  options?: RequestInit,
): Promise<T | undefined> {
  const config = configuration();
  if (!config) return undefined;

  try {
    const reponse = await fetch(`${config.urlRegistre}${chemin}`, {
      ...options,
      signal: AbortSignal.timeout(5000),
    });
    if (!reponse.ok) return undefined;
    return (await reponse.json()) as T;
  } catch {
    return undefined;
  }
}

export async function listerMesTickets(): Promise<Ticket[] | undefined> {
  const config = configuration();
  if (!config) return undefined;
  return appelRegistre<Ticket[]>(
    `/api/sav/tickets?clientId=${encodeURIComponent(config.clientId)}`,
  );
}

export async function obtenirMonTicket(
  id: string,
): Promise<(Ticket & { messages: MessageTicket[] }) | undefined> {
  const config = configuration();
  if (!config) return undefined;
  return appelRegistre<Ticket & { messages: MessageTicket[] }>(
    `/api/sav/tickets/${id}?clientId=${encodeURIComponent(config.clientId)}`,
  );
}

export async function obtenirMonQuotaSav(): Promise<QuotaSav | undefined> {
  const config = configuration();
  if (!config) return undefined;
  return appelRegistre<QuotaSav>(
    `/api/sav/quota?clientId=${encodeURIComponent(config.clientId)}`,
  );
}

export async function creerMonTicket(donnees: {
  sujet: string;
  description?: string;
  priorite?: string;
}): Promise<(Ticket & { quota: QuotaSav }) | undefined> {
  const config = configuration();
  if (!config) return undefined;
  return appelRegistre<Ticket & { quota: QuotaSav }>(`/api/sav/tickets`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ clientId: config.clientId, ...donnees }),
  });
}

export async function envoyerMonMessage(
  ticketId: string,
  donnees: { auteurNom?: string; contenu: string },
): Promise<MessageTicket | undefined> {
  const config = configuration();
  if (!config) return undefined;
  return appelRegistre<MessageTicket>(`/api/sav/tickets/${ticketId}/messages`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ clientId: config.clientId, ...donnees }),
  });
}
