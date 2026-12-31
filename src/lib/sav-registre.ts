// Appels du conteneur client vers le registre central pour le module SAV
// (REGISTRE_URL + CLIENT_ID), même logique non bloquante que
// vitrine-portfolio.ts (D13) : si le registre est injoignable ou non
// configuré, les pages /support l'affichent sans faire planter
// l'application. Authentification S2S par clé interne SAV_S2S_CLE_INTERNE
// (en-tête x-cle-interne, comparaison timing-safe côté registre).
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

function configuration(): { urlRegistre: string; clientId: string; cleInterne?: string } | undefined {
  const urlRegistre = process.env.REGISTRE_URL;
  const clientId = process.env.CLIENT_ID;
  if (!urlRegistre || !clientId) return undefined;
  const cleInterne = process.env.SAV_S2S_CLE_INTERNE;
  return { urlRegistre, clientId, cleInterne };
}

function construireEntetes(init?: RequestInit): HeadersInit {
  const entetes = new Headers(init?.headers);
  const config = configuration();
  if (config?.cleInterne) {
    entetes.set("x-cle-interne", config.cleInterne);
  }
  return entetes;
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
      headers: construireEntetes(options),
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
  const resultat = await consulterMonTicket(id);
  return resultat.statut === "trouve" ? resultat.ticket : undefined;
}

// Lecture discriminée d'un ticket (audit P2 B2) : « introuvable » (404 du
// central, ou 403 = ticket rattaché à un autre locataire → on ne révèle pas
// son existence) se distingue de « indisponible » (registre non configuré,
// injoignable, timeout, 401 de session, 5xx). /support/[id] affiche alors un
// 404 local dans le premier cas et le message de panne dans le second, au
// lieu d'un 404 systématique.
export type ResultatLectureTicket =
  | { statut: "trouve"; ticket: Ticket & { messages: MessageTicket[] } }
  | { statut: "introuvable" }
  | { statut: "indisponible" };

export async function consulterMonTicket(
  id: string,
): Promise<ResultatLectureTicket> {
  const config = configuration();
  if (!config) return { statut: "indisponible" };
  try {
    const reponse = await fetch(
      `${config.urlRegistre}/api/sav/tickets/${encodeURIComponent(id)}?clientId=${encodeURIComponent(config.clientId)}`,
      {
        signal: AbortSignal.timeout(5000),
        headers: construireEntetes(),
      },
    );
    if (reponse.status === 404 || reponse.status === 403) {
      return { statut: "introuvable" };
    }
    if (!reponse.ok) return { statut: "indisponible" };
    return {
      statut: "trouve",
      ticket: (await reponse.json()) as Ticket & { messages: MessageTicket[] },
    };
  } catch {
    return { statut: "indisponible" };
  }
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
    headers: construireEntetes({ headers: { "Content-Type": "application/json" } }),
    body: JSON.stringify({ clientId: config.clientId, ...donnees }),
  });
}

export async function envoyerMonMessage(
  ticketId: string,
  donnees: { auteurNom?: string; contenu: string },
): Promise<MessageTicket | undefined> {
  const config = configuration();
  if (!config) return undefined;
  return appelRegistre<MessageTicket>(
    `/api/sav/tickets/${encodeURIComponent(ticketId)}/messages`,
    {
      method: "POST",
      headers: construireEntetes({ headers: { "Content-Type": "application/json" } }),
      body: JSON.stringify({ clientId: config.clientId, ...donnees }),
    },
  );
}
