import { count, desc, isNotNull } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { contacts } from "@/db/schema-metier";
import { evaluerPlafondAnnuaire } from "@/lib/annuaire-quota";
import { obtenirSession, verifierDroit } from "@/lib/autorisation";
import { enregistrerConsentementEmail } from "@/lib/consentement-email";
import { creerAvecAudit } from "@/lib/ecriture-auditee";
import { clauseResponsable } from "@/lib/rls";
import { contactSchema, validerCorps } from "@/lib/validation";

// Plafond d'annuaire (contacts avec e-mail) du palier du client, injecté à
// l'installation du conteneur. Absent = Pro/Custom, pas de limite.
function plafondAnnuaire(): number | null {
  const valeur = process.env.PLAFOND_CONTACTS_EMAIL;
  return valeur ? Number(valeur) : null;
}

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "contacts", "lecture");
  if (refus) return refus;

  const liste = await db
    .select()
    .from(contacts)
    .where(clauseResponsable(obtenirSession(request), contacts.responsableId))
    .orderBy(desc(contacts.createdAt))
    .limit(500);
  return NextResponse.json(liste);
}

export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "contacts", "ecriture");
  if (refus) return refus;

  let corps: unknown;
  try {
    corps = await request.json();
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide" }, { status: 400 });
  }
  const validation = validerCorps(contactSchema, corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  if (validation.donnees.email) {
    const plafond = plafondAnnuaire();
    const [{ valeur: nombreActuel }] = await db
      .select({ valeur: count() })
      .from(contacts)
      .where(isNotNull(contacts.email));
    const decision = evaluerPlafondAnnuaire(plafond, nombreActuel);
    if (!decision.autorise) {
      return NextResponse.json(
        { error: decision.message, raison: decision.raison },
        { status: 409 },
      );
    }
  }

  // RGPD-2 : pas d'accord implicite, un contact créé sans case cochée
  // explicitement est traité comme non consentant.
  const accepteEmails = validation.donnees.accepteEmails ?? false;

  const cree = await creerAvecAudit(request, contacts, "contacts", {
    nom: validation.donnees.nom,
    email: validation.donnees.email || null,
    telephone: validation.donnees.telephone ?? null,
    siret: validation.donnees.siret || null,
    adresse: validation.donnees.adresse ?? null,
    tvaIntracommunautaire: validation.donnees.tvaIntracommunautaire || null,
    accepteEmails,
    dateConsentement: accepteEmails ? new Date() : null,
    responsableId: validation.donnees.responsableId ?? null,
  });

  await enregistrerConsentementEmail(cree.id, accepteEmails);

  return NextResponse.json(cree, { status: 201 });
}
