import { randomBytes } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { clesApi, clients } from "@/db/schema";
import { hasherMotDePasse } from "@/lib/auth";
import { cleApiCreationSchema, validerCorps } from "@/lib/validation";
import { scopeValide } from "@/lib/api-publique-scopes";
import { refuserSiCleInterneInvalide } from "@/lib/cle-interne";

// Registre central : toujours appelé par le conteneur du client
// (clientId obligatoire), jamais par un navigateur, sur le même principe
// que /api/sav/tickets ou /api/brevo/reserver-envoi — pas de session, le
// registre fait confiance au réseau interne entre conteneurs. Le proxy
// applicatif (src/proxy.ts) laisse passer ce chemin sans session pour
// cette raison.
export async function GET(request: NextRequest) {
  const refus = refuserSiCleInterneInvalide(request, "CLES_API_CLE_INTERNE");
  if (refus) return refus;

  const clientId = request.nextUrl.searchParams.get("clientId");
  if (!clientId) {
    return NextResponse.json({ error: "clientId manquant" }, { status: 400 });
  }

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
}

// Le secret n'est renvoyé qu'ici, en clair, une seule fois : il n'est
// jamais stocké ni ré-affichable ensuite (seul secretHash est conservé).
export async function POST(request: NextRequest) {
  const refus = refuserSiCleInterneInvalide(request, "CLES_API_CLE_INTERNE");
  if (refus) return refus;

  const validation = validerCorps(cleApiCreationSchema, await request.json());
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

  const [client] = await db
    .select({ id: clients.id })
    .from(clients)
    .where(eq(clients.id, d.clientId))
    .limit(1);
  if (!client) {
    return NextResponse.json({ error: "Client introuvable" }, { status: 404 });
  }

  const secret = randomBytes(32).toString("base64url");

  const [cree] = await db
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
    });

  return NextResponse.json({ ...cree, secret }, { status: 201 });
}
