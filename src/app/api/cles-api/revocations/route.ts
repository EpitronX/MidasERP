import { and, desc, eq, gte, lt, or, type SQL } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { jetonsRevokes, jetonsEmis } from "@/db/schema";
import { refuserSiCleInterneInvalide } from "@/lib/cle-interne";

// Endpoint S2S : liste des jti révoqués pour un client donné.
// Appelé par les conteneurs clients pour synchroniser leur cache de révocation.
// Authentification : clé interne partagée (x-cle-interne), même patron que
// /api/licence/verifier et /api/cles-api/* (T-028 / T-048a).
//
// Paramètres :
// - clientId (requis) : UUID du client conteneur
// - depuis (optionnel) : timestamp epoch ms — ne retourner que les révocations
//   postérieures (delta sync). Par défaut : toutes les révocations non expirées.
// - limite (optionnel, défaut 500, max 2000) : pagination
// - curseur (optionnel) : curseur opaque pour pagination (base64url de
//   { revokeLe: ISOString, jti: string })
//
// Réponse : { revocations: [{ jti, cleId, revokeLe }], curseurSuivant: string|null }
// Ordre : revokeLe DESC, jti DESC (le plus récent en premier).
// Seules les révocations de jetons non encore expirés (expiresAt > now) sont
// retournées : un jeton expiré n'a plus besoin d'être révoqué activement.

const schemaRequeteRevocations = z.object({
  clientId: z.string().uuid({ message: "clientId invalide" }),
  depuis: z.string().nullish().transform((v) => (v ? parseInt(v, 10) : undefined)).pipe(z.number().int().positive().optional()),
  limite: z.string().nullish().transform((v) => (v ? parseInt(v, 10) : 500)).pipe(z.number().int().positive().max(2000)),
  curseur: z.string().nullish(),
});



function decoderCurseur(texte: string): { revokeLe: Date; jti: string } | null {
  try {
    const brut: unknown = JSON.parse(Buffer.from(texte, "base64url").toString("utf8"));
    if (typeof brut !== "object" || brut === null) return null;
    const obj = brut as Record<string, unknown>;
    if (typeof obj.revokeLe !== "string" || typeof obj.jti !== "string") return null;
    const date = new Date(obj.revokeLe);
    if (isNaN(date.getTime())) return null;
    return { revokeLe: date, jti: obj.jti };
  } catch {
    return null;
  }
}

function encoderCurseur(revokeLe: Date, jti: string): string {
  return Buffer.from(JSON.stringify({ revokeLe: revokeLe.toISOString(), jti }), "utf8").toString("base64url");
}

export async function GET(request: NextRequest) {
  // Garde S2S : clé interne partagée, comparée en temps constant.
  const refus = refuserSiCleInterneInvalide(request, "CLES_API_CLE_INTERNE");
  if (refus) return refus;

  const validationQuery = schemaRequeteRevocations.safeParse({
    clientId: request.nextUrl.searchParams.get("clientId"),
    depuis: request.nextUrl.searchParams.get("depuis"),
    limite: request.nextUrl.searchParams.get("limite"),
    curseur: request.nextUrl.searchParams.get("curseur"),
  });

  if (!validationQuery.success) {
    return NextResponse.json(
      { error: validationQuery.error.issues[0]?.message ?? "Paramètres invalides" },
      { status: 400 },
    );
  }

  const { clientId, depuis, limite, curseur } = validationQuery.data;
  const maintenant = new Date();

  try {
    // On joint jetons_revokes avec jetons_emis pour filtrer :
    // - par clientId (via jetons_emis.client_id)
    // - par expiration : on ne retourne que les jti dont le jeton original n'est pas encore expiré
    // - optionnellement par date de révocation (depuis)
    // - pagination par curseur (revokeLe DESC, jti DESC)

    const conditions: SQL[] = [
      eq(jetonsEmis.clientId, clientId),
      eq(jetonsRevokes.jti, jetonsEmis.jti), // jointure implicite via where
      // Le jeton original n'est pas encore expiré
      gte(jetonsEmis.expiresAt, maintenant),
    ];

    if (depuis !== undefined) {
      const dateDepuis = new Date(depuis);
      if (!isNaN(dateDepuis.getTime())) {
        conditions.push(gte(jetonsRevokes.revokeLe, dateDepuis));
      }
    }

    if (curseur) {
      const curseurDecode = decoderCurseur(curseur);
      if (curseurDecode) {
        // Curseur : revokeLe < curseur.revokeLe OR (revokeLe = curseur.revokeLe AND jti < curseur.jti)
        conditions.push(
          or(
            lt(jetonsRevokes.revokeLe, curseurDecode.revokeLe),
            and(
              eq(jetonsRevokes.revokeLe, curseurDecode.revokeLe),
              lt(jetonsRevokes.jti, curseurDecode.jti),
            ),
          )!,
        );
      }
    }

    const lignes = await db
      .select({
        jti: jetonsRevokes.jti,
        cleId: jetonsRevokes.cleId,
        revokeLe: jetonsRevokes.revokeLe,
      })
      .from(jetonsRevokes)
      .innerJoin(jetonsEmis, eq(jetonsRevokes.jti, jetonsEmis.jti))
      .where(and(...conditions))
      .orderBy(desc(jetonsRevokes.revokeLe), desc(jetonsRevokes.jti))
      .limit(limite + 1);

    const aSuivant = lignes.length > limite;
    const page = aSuivant ? lignes.slice(0, limite) : lignes;
    const derniere = page.at(-1);

    const curseurSuivant = aSuivant && derniere
      ? encoderCurseur(derniere.revokeLe, derniere.jti)
      : null;

    return NextResponse.json({
      revocations: page.map((ligne) => ({
        jti: ligne.jti,
        cleId: ligne.cleId,
        revokeLe: ligne.revokeLe.toISOString(),
      })),
      curseurSuivant,
    });
  } catch {
    // D13 : jamais de stack ni de 500 HTML. 503 JSON = indisponibilité transitoire.
    return NextResponse.json(
      { error: "Service indisponible, réessayez plus tard." },
      { status: 503 },
    );
  }
}