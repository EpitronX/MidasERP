import { type NextRequest, NextResponse } from "next/server";
import { contacts } from "@/db/schema-metier";
import { supprimerParId } from "@/lib/api";
import { obtenirSession, verifierDroit } from "@/lib/autorisation";
import { enregistrerConsentementEmail } from "@/lib/consentement-email";
import {
  modifierAvecAudit,
  reponseConflitVersion,
} from "@/lib/ecriture-auditee";
import { clauseResponsable } from "@/lib/rls";
import { champVersion, contactSchema, validerCorps } from "@/lib/validation";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "contacts", "ecriture");
  if (refus) return refus;

  const { id } = await params;

  let corps: unknown;
  try {
    corps = await request.json();
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide" }, { status: 400 });
  }

  const validation = validerCorps(contactSchema.extend(champVersion), corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const session = obtenirSession(request);
  const d = validation.donnees;

  const resultat = await modifierAvecAudit(
    request,
    contacts,
    "contacts",
    id,
    d.version,
    {
      nom: d.nom,
      email: d.email || null,
      telephone: d.telephone ?? null,
      siret: d.siret || null,
      adresse: d.adresse ?? null,
      tvaIntracommunautaire: d.tvaIntracommunautaire || null,
      ...(d.accepteEmails !== undefined
        ? { accepteEmails: d.accepteEmails }
        : {}),
      responsableId: d.responsableId,
    },
    clauseResponsable(session, contacts.responsableId),
  );

  if (resultat.statut === "introuvable") {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }
  if (resultat.statut === "conflit") {
    return reponseConflitVersion(resultat.actuel);
  }

  if (d.accepteEmails !== undefined) {
    await enregistrerConsentementEmail(id, d.accepteEmails);
  }

  return NextResponse.json(resultat.donnee);
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return supprimerParId(request, "contacts", contacts, id);
}
