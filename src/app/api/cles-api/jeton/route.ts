import { NextRequest, NextResponse } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { clesApi } from "@/db/schema";
import { verifierMotDePasse } from "@/lib/auth";
import { signerJetonApiPublique } from "@/lib/jeton-api-publique";
import {
  consommer,
  DEFAUT_ECRITURE,
  verifierDebit,
} from "@/lib/limiteur-api-publique";
import { cleApiJetonSchema, lireCorps, validerCorps } from "@/lib/validation";

// Format attendu du secret émis par POST /api/cles-api (randomBytes(32).toString("base64url")).
// Garde-fou CPU : un secret visiblement invalide est rejeté AVANT le scan scrypt des clés
// (P1 F5-02). On garde la vérification scrypt pour tout candidat bien formé (compatibilité).
const LONGUEUR_SECRET_CLE_API = 43;
const FORMAT_SECRET_CLE_API = /^[A-Za-z0-9_-]{43}$/;

export function formatSecretValide(secret: string): boolean {
  return (
    secret.length === LONGUEUR_SECRET_CLE_API &&
    FORMAT_SECRET_CLE_API.test(secret)
  );
}

// Registre central, public (voir src/proxy.ts) : appelé directement par
// l'outil tiers, qui n'a pas de session. L'authentification est le
// secret lui-même (D1), jamais un jeton ou un cookie. Plusieurs clés
// actives peuvent exister pour un même client ; on les compare toutes au
// secret reçu (hachage à temps constant, voir verifierMotDePasse), sans
// répéter l'identifiant de la clé dans la requête.
export async function POST(request: NextRequest) {
  // Rate limit IP AVANT toute lecture de corps / DB / scrypt (défense DoS, P1 F5-02).
  const refusDebit = verifierDebit(
    request,
    "cles-api:jeton:emission",
    DEFAUT_ECRITURE,
  );
  if (refusDebit) return refusDebit;
  const lecture = await lireCorps(request);
  if (!lecture.ok) {
    return NextResponse.json(
      { error: lecture.erreur },
      { status: lecture.statut },
    );
  }
  const validation = validerCorps(cleApiJetonSchema, lecture.corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }
  const { clientId, secret } = validation.donnees;

  // Rate limit par clientId (défense en profondeur, avant scan scrypt/DB).
  if (
    !consommer(
      `cles-api:jeton:emission|client:${clientId}`,
      DEFAUT_ECRITURE,
      Date.now(),
    )
  ) {
    return NextResponse.json(
      { error: "Trop de requêtes, réessayez plus tard" },
      {
        status: 429,
        headers: {
          "retry-after": String(Math.ceil(DEFAUT_ECRITURE.fenetreMs / 1000)),
        },
      },
    );
  }

  // Early-fail pas cher : format visiblement invalide => 401 SANS scan scrypt/DB.
  if (!formatSecretValide(secret)) {
    return NextResponse.json(
      { error: "Clé invalide ou révoquée" },
      { status: 401 },
    );
  }

  try {
    const candidates = await db
      .select()
      .from(clesApi)
      .where(and(eq(clesApi.clientId, clientId), isNull(clesApi.revoqueeLe)));

    const trouvee = candidates.find((candidate) =>
      verifierMotDePasse(secret, candidate.secretHash),
    );

    if (!trouvee) {
      return NextResponse.json({ error: "Clé invalide ou révoquée" }, { status: 401 });
    }

    await db
      .update(clesApi)
      .set({ derniereUtilisation: new Date() })
      .where(eq(clesApi.id, trouvee.id));

    const { jeton, expiresAt } = await signerJetonApiPublique(
      clientId,
      trouvee.scopes,
      trouvee.id,
    );

    return NextResponse.json({ jeton, expiresAt, scopes: trouvee.scopes });
  } catch {
    return NextResponse.json(
      { error: "Erreur lors de l'opération" },
      { status: 500 },
    );
  }
}
