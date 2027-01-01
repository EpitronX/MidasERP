// Appels du conteneur client vers le registre central pour le module SAV
// (REGISTRE_URL + CLIENT_ID), même logique non bloquante que
// vitrine-portfolio.ts (D13) : si le registre est injoignable ou non
// configuré, les pages /support l'affichent sans faire planter
// l'application. Authentification S2S par clé interne SAV_S2S_CLE_INTERNE
// (en-tête x-cle-interne, comparaison timing-safe côté registre).
import { z } from "zod";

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

const ticketSchema = z.object({
  id: z.string(),
  sujet: z.string(),
  description: z.string().nullable(),
  statut: z.string(),
  priorite: z.string(),
  createdAt: z.string(),
});

const messageTicketSchema = z.object({
  id: z.string(),
  auteur: z.enum(["client", "editeur"]),
  auteurNom: z.string().nullable(),
  contenu: z.string(),
  createdAt: z.string(),
});

const quotaSavSchema = z.object({
  ticketsCeMois: z.number(),
  plafond: z.number().nullable(),
  horsForfait: z.boolean(),
});

const ticketAvecMessagesSchema = ticketSchema.extend({
  messages: z.array(messageTicketSchema),
});

const ticketCreeSchema = ticketSchema.extend({
  quota: quotaSavSchema,
});

const listeTicketsSchema = z.array(ticketSchema);

function normaliserUrlRegistre(urlRegistre: string): string | undefined {
  if (!urlRegistre.startsWith("https://")) return undefined;
  return urlRegistre.replace(/\/+$/, "");
}

function configuration(): { urlRegistre: string; clientId: string; cleInterne?: string } | undefined {
  const urlRegistreBrut = process.env.REGISTRE_URL;
  const clientId = process.env.CLIENT_ID;
  if (!urlRegistreBrut || !clientId) return undefined;
  const urlRegistre = normaliserUrlRegistre(urlRegistreBrut);
  if (!urlRegistre) return undefined;
  const cleInterneBrute = process.env.SAV_S2S_CLE_INTERNE?.trim();
  const cleInterne = cleInterneBrute ? cleInterneBrute : undefined;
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
  schema: z.ZodType<T>,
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
    const json: unknown = await reponse.json();
    const parse = schema.safeParse(json);
    if (!parse.success) return undefined;
    return parse.data;
  } catch {
    // Repli non bloquant D13 : registre injoignable, timeout, JSON invalide, etc.
    return undefined;
  }
}

export async function listerMesTickets(): Promise<Ticket[] | undefined> {
  const config = configuration();
  if (!config) return undefined;
  return appelRegistre<Ticket[]>(
    `/api/sav/tickets?clientId=${encodeURIComponent(config.clientId)}`,
    listeTicketsSchema,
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
    const json: unknown = await reponse.json();
    const parse = ticketAvecMessagesSchema.safeParse(json);
    if (!parse.success) return { statut: "indisponible" };
    return {
      statut: "trouve",
      ticket: parse.data,
    };
  } catch {
    // Repli non bloquant D13 : registre injoignable, timeout, JSON invalide, etc.
    return { statut: "indisponible" };
  }
}

export async function obtenirMonQuotaSav(): Promise<QuotaSav | undefined> {
  const config = configuration();
  if (!config) return undefined;
  return appelRegistre<QuotaSav>(
    `/api/sav/quota?clientId=${encodeURIComponent(config.clientId)}`,
    quotaSavSchema,
  );
}

export async function creerMonTicket(donnees: {
  sujet: string;
  description?: string;
  priorite?: string;
}): Promise<(Ticket & { quota: QuotaSav }) | undefined> {
  const config = configuration();
  if (!config) return undefined;
  return appelRegistre<Ticket & { quota: QuotaSav }>(`/api/sav/tickets`, ticketCreeSchema, {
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
  return appelRegistre<MessageTicket>(
    `/api/sav/tickets/${encodeURIComponent(ticketId)}/messages`,
    messageTicketSchema,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clientId: config.clientId, ...donnees }),
    },
  );
}
