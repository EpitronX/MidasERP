import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { contributeursCommunaute } from "@/db/schema";
import { hasherMotDePasse } from "@/lib/auth";
import {
  creerJetonSessionCommunaute,
  definirCookieSessionCommunaute,
} from "@/lib/communaute-auth";
import { inscriptionCommunauteSchema, validerCorps } from "@/lib/validation";
import { estViolationUniciteEmail } from "@/lib/api";

export async function POST(request: NextRequest) {
  const validation = validerCorps(
    inscriptionCommunauteSchema,
    await request.json(),
  );
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const { email, motDePasse, nomAffiche } = validation.donnees;

  try {
    const [cree] = await db
      .insert(contributeursCommunaute)
      .values({
        email,
        motDePasseHash: hasherMotDePasse(motDePasse),
        nomAffiche,
        // Horodatage réel de l'acceptation, jamais une valeur par défaut :
        // la validation ci-dessus garantit que la case a été cochée.
        cguRgpdAccepteesLe: new Date(),
      })
      .returning();

    const jeton = creerJetonSessionCommunaute(cree.id, "contributeur");
    const response = NextResponse.json(
      { ok: true, nomAffiche: cree.nomAffiche },
      { status: 201 },
    );
    definirCookieSessionCommunaute(response, jeton);
    return response;
  } catch (erreur) {
    if (estViolationUniciteEmail(erreur)) {
      return NextResponse.json(
        { error: "Un compte existe déjà avec cet email" },
        { status: 409 },
      );
    }
    throw erreur;
  }
}
