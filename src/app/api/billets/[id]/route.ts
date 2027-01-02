import { eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { billets, contacts } from "@/db/schema-metier";
import { supprimerParId } from "@/lib/api";
import { obtenirSession, verifierDroit } from "@/lib/autorisation";
import { modifierAvecAudit, reponseConflitVersion } from "@/lib/ecriture-auditee";
import { billetSchema, champVersion, idSchema, lireCorps, validerCorps } from "@/lib/validation";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const refus = verifierDroit(request, "billets", "lecture");
  if (refus) return refus;

  const { id } = await params;
  if (!idSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Identifiant invalide" }, { status: 400 });
  }
  const session = obtenirSession(request);
  const estAdminOuGestionnaire =
    session?.role === "administrateur" || session?.role === "gestionnaire";

  const [billet] = await db
    .select()
    .from(billets)
    .where(eq(billets.id, id))
    .limit(1);

  if (!billet) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  // Contrôle d'accès par ligne (IDOR) : un utilisateur non admin/gestionnaire
  // ne peut accéder qu'aux billets dont il est le responsable du contact
  if (!estAdminOuGestionnaire && billet.contactId) {
    const [contact] = await db
      .select({ responsableId: contacts.responsableId })
      .from(contacts)
      .where(eq(contacts.id, billet.contactId))
      .limit(1);
    if (!contact || contact.responsableId !== session?.userId) {
      return NextResponse.json({ error: "Non autorisé" }, { status: 403 });
    }
  }

  return NextResponse.json(billet);
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const refus = verifierDroit(request, "billets", "ecriture");
  if (refus) return refus;

  const { id } = await params;
  if (!idSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Identifiant invalide" }, { status: 400 });
  }

  const lecture = await lireCorps(request);
  if (!lecture.ok) {
    return NextResponse.json({ error: lecture.erreur }, { status: lecture.statut });
  }

  const validation = validerCorps(billetSchema.extend(champVersion), lecture.corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const d = validation.donnees;

  // Contrôle d'accès par ligne (IDOR) avant modification
  const [billetExistant] = await db
    .select()
    .from(billets)
    .where(eq(billets.id, id))
    .limit(1);
  if (!billetExistant) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  const session = obtenirSession(request);
  const estAdminOuGestionnaire =
    session?.role === "administrateur" || session?.role === "gestionnaire";

  if (!estAdminOuGestionnaire && billetExistant.contactId) {
    const [contact] = await db
      .select({ responsableId: contacts.responsableId })
      .from(contacts)
      .where(eq(contacts.id, billetExistant.contactId))
      .limit(1);
    if (!contact || contact.responsableId !== session?.userId) {
      return NextResponse.json({ error: "Non autorisé" }, { status: 403 });
    }
  }

  const resultat = await modifierAvecAudit(request, billets, "billets", id, d.version, {
    evenementId: d.evenementId,
    contactId: d.contactId ?? null,
    prix: d.prix.toString(),
    source: d.source ?? null,
  });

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
  if (!idSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Identifiant invalide" }, { status: 400 });
  }

  // Contrôle d'accès par ligne (IDOR) avant suppression
  const [billetExistant] = await db
    .select()
    .from(billets)
    .where(eq(billets.id, id))
    .limit(1);
  if (!billetExistant) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  const session = obtenirSession(request);
  const estAdminOuGestionnaire =
    session?.role === "administrateur" || session?.role === "gestionnaire";

  if (!estAdminOuGestionnaire && billetExistant.contactId) {
    const [contact] = await db
      .select({ responsableId: contacts.responsableId })
      .from(contacts)
      .where(eq(contacts.id, billetExistant.contactId))
      .limit(1);
    if (!contact || contact.responsableId !== session?.userId) {
      return NextResponse.json({ error: "Non autorisé" }, { status: 403 });
    }
  }

  return supprimerParId(request, "billets", billets, id);
}
