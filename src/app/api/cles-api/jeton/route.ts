import { NextRequest, NextResponse } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { clesApi } from "@/db/schema";
import { verifierMotDePasse } from "@/lib/auth";
import { signerJetonApiPublique } from "@/lib/jeton-api-publique";
import { cleApiJetonSchema, lireCorps, validerCorps } from "@/lib/validation";

// Registre central, public (voir src/proxy.ts) : appelé directement par
// l'outil tiers, qui n'a pas de session. L'authentification est le
// secret lui-même (D1), jamais un jeton ou un cookie. Plusieurs clés
// actives peuvent exister pour un même client ; on les compare toutes au
// secret reçu (hachage à temps constant, voir verifierMotDePasse), sans
// répéter l'identifiant de la clé dans la requête.
export async function POST(request: NextRequest) {
  const lecture = await lireCorps(request);
  if (!lecture.ok) {
    return NextResponse.json({ error: lecture.erreur }, { status: lecture.statut });
  }
  const validation = validerCorps(cleApiJetonSchema, lecture.corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }
  const { clientId, secret } = validation.donnees;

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
