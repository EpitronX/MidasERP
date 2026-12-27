import { NextRequest, NextResponse } from "next/server";
import { contacts } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { champVersion, contactSchema, validerCorps } from "@/lib/validation";
import { supprimerParId } from "@/lib/api";
import { enregistrerConsentementEmail } from "@/lib/consentement-email";
import {
  modifierAvecAudit,
  reponseConflitVersion,
} from "@/lib/ecriture-auditee";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "contacts", "ecriture");
  if (refus) return refus;

  const { id } = await params;

  const validation = validerCorps(
    contactSchema.extend(champVersion),
    await request.json(),
  );
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const resultat = await modifierAvecAudit<typeof contacts.$inferSelect>(
    request,
    contacts,
    "contacts",
    id,
    validation.donnees.version,
    {
      nom: validation.donnees.nom,
      email: validation.donnees.email || null,
      telephone: validation.donnees.telephone ?? null,
      accepteEmails: validation.donnees.accepteEmails,
    },
  );

  if (resultat.statut === "introuvable") {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }
  if (resultat.statut === "conflit") {
    return reponseConflitVersion(resultat.actuel);
  }

  await enregistrerConsentementEmail(
    resultat.donnee.id,
    resultat.donnee.accepteEmails,
  );

  return NextResponse.json(resultat.donnee);
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return supprimerParId(request, "contacts", contacts, id);
}
