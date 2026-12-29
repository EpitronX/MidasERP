import { eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { consentements } from "@/db/schema-metier";
import { supprimerParId } from "@/lib/api";
import { verifierDroit } from "@/lib/autorisation";
import {
  modifierAvecAudit,
  reponseConflitVersion,
} from "@/lib/ecriture-auditee";
import {
  champVersion,
  consentementSchema,
  validerCorps,
} from "@/lib/validation";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "consentements", "lecture");
  if (refus) return refus;

  const { id } = await params;
  const [consentement] = await db
    .select()
    .from(consentements)
    .where(eq(consentements.id, id))
    .limit(1);

  if (!consentement) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(consentement);
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "consentements", "ecriture");
  if (refus) return refus;

  const { id } = await params;

  let corps: unknown;
  try {
    corps = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Corps de requête invalide (JSON attendu)." },
      { status: 400 },
    );
  }

  const validation = validerCorps(
    consentementSchema.extend(champVersion),
    corps,
  );
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const { version, ...valeurs } = validation.donnees;
  const resultat = await modifierAvecAudit(
    request,
    consentements,
    "consentements",
    id,
    version,
    valeurs,
  );

  if (resultat.statut === "introuvable") {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }
  if (resultat.statut === "conflit") {
    return reponseConflitVersion(resultat.actuel);
  }

  return NextResponse.json(resultat.donnee);
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return supprimerParId(request, "consentements", consentements, id);
}
