import { randomBytes } from "node:crypto";
import { desc, eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { clesApi, clients } from "@/db/schema";
import { scopeValide } from "@/lib/api-publique-scopes";
import { hasherMotDePasse } from "@/lib/auth";
import { verifierDroit } from "@/lib/autorisation";
import { refuserSiCleInterneInvalide } from "@/lib/cle-interne";
import { cleApiCreationSchema, lireCorps, validerCorps } from "@/lib/validation";

const cleApiListeQuerySchema = z.object({
  clientId: z.string().uuid("clientId invalide"),
});

// Registre central : toujours appelé par le conteneur du client
// (clientId obligatoire), jamais par un navigateur, sur le même principe
// que /api/sav/tickets ou /api/brevo/reserver-envoi — pas de session, le
// registre fait confiance au réseau interne entre conteneurs. Le proxy
// applicatif (src/proxy.ts) laisse passer ce chemin sans session pour
// cette raison.
export async function GET(request: NextRequest) {
  const refusDroit = verifierDroit(request, "clesApi", "lecture");
  if (refusDroit) return refusDroit;

  const refus = refuserSiCleInterneInvalide(request, "CLES_API_CLE_INTERNE");
  if (refus) return refus;

  const validationQuery = validerCorps(cleApiListeQuerySchema, {
    clientId: request.nextUrl.searchParams.get("clientId"),
  });
  if (!validationQuery.succes) {
    return NextResponse.json(
      { error: validationQuery.erreur },
      { status: 400 },
    );
  }
  const clientId = validationQuery.donnees.clientId;

  try {
    const liste = await db
      .select({
        id: clesApi.id,
        nom: clesApi.nom,
        scopes: clesApi.scopes,
        derniereUtilisation: clesApi.derniereUtilisation,
        revoqueeLe: clesApi.revoqueeLe,
        createdAt: clesApi.createdAt,
      })
      .from(clesApi)
      .where(eq(clesApi.clientId, clientId))
      .orderBy(desc(clesApi.createdAt));
    return NextResponse.json(liste);
  } catch {
    return NextResponse.json(
      { error: "Erreur lors de l'opération" },
      { status: 500 },
    );
  }
}

// Le secret n'est renvoyé qu'ici, en clair, une seule fois : il n'est
// jamais stocké ni ré-affichable ensuite (seul secretHash est conservé).
export async function POST(request: NextRequest) {
  const refusDroit = verifierDroit(request, "clesApi", "ecriture");
  if (refusDroit) return refusDroit;

  const refus = refuserSiCleInterneInvalide(request, "CLES_API_CLE_INTERNE");
  if (refus) return refus;

  const lecture = await lireCorps(request);
  if (!lecture.ok) {
    return NextResponse.json({ error: lecture.erreur }, { status: lecture.statut });
  }
  const validation = validerCorps(cleApiCreationSchema, lecture.corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }
  const d = validation.donnees;

  const scopesInvalides = d.scopes.filter((scope) => !scopeValide(scope));
  if (scopesInvalides.length > 0) {
    return NextResponse.json(
      { error: `Scope(s) inconnu(s) : ${scopesInvalides.join(", ")}` },
      { status: 400 },
    );
  }

  try {
    const resultat = await db
      .select({ id: clients.id })
      .from(clients)
      .where(eq(clients.id, d.clientId))
      .limit(1);
    const client = resultat[0];
    if (!client) {
      return NextResponse.json(
        { error: "Client introuvable" },
        { status: 404 },
      );
    }

    const secret = randomBytes(32).toString("base64url");

    const cree = (
      await db
        .insert(clesApi)
        .values({
          clientId: d.clientId,
          nom: d.nom,
          scopes: d.scopes,
          secretHash: hasherMotDePasse(secret),
        })
        .returning({
          id: clesApi.id,
          nom: clesApi.nom,
          scopes: clesApi.scopes,
          createdAt: clesApi.createdAt,
        })
    )[0];

    return NextResponse.json({ ...cree, secret }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Erreur lors de l'opération" },
      { status: 500 },
    );
  }
}
