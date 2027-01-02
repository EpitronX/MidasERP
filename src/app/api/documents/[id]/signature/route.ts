import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { documents } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { demandeSignatureSchema, validerCorps } from "@/lib/validation";
import { SEAU_DOCUMENTS } from "@/lib/documents-stockage";
import { lireObjet } from "@/lib/stockage-s3";
import { gedActive } from "@/lib/ged-activation";
import { creerDemandeSignature, universignConfigure } from "@/lib/universign";

const MESSAGE_NON_ACTIVE =
  "La GED (gestion électronique de documents) est réservée aux paliers Pro et Custom.";

// Envoie un document existant en signature électronique (Universign).
// Un document doit d'abord être mis à "brouillon" via PATCH
// /api/documents/[id] (statutSignature) pour confirmer qu'il est bien
// destiné à la signature : cette route n'envoie jamais un document par
// défaut, seulement ceux explicitement préparés pour ça.
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "documents", "ecriture");
  if (refus) return refus;
  if (!(await gedActive())) {
    return NextResponse.json(
      { error: MESSAGE_NON_ACTIVE, raison: "module_non_active" },
      { status: 403 },
    );
  }
  if (!universignConfigure()) {
    return NextResponse.json(
      { error: "La signature électronique n'est pas configurée (UNIVERSIGN_API_KEY absent)." },
      { status: 500 },
    );
  }

  const { id } = await params;
  const [document] = await db
    .select()
    .from(documents)
    .where(eq(documents.id, id))
    .limit(1);

  if (!document || document.retireLe) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  if (document.statutSignature !== "brouillon") {
    return NextResponse.json(
      {
        error:
          document.statutSignature === "non_concerne"
            ? "Ce document n'est pas préparé pour la signature électronique (passez-le d'abord à \"brouillon\" via PATCH /api/documents/[id])."
            : "Ce document a déjà été envoyé en signature ou est déjà signé.",
      },
      { status: 409 },
    );
  }

  const validation = validerCorps(demandeSignatureSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const objet = await lireObjet(SEAU_DOCUMENTS, document.cheminFichier);
  if (!objet) {
    return NextResponse.json({ error: "Fichier introuvable" }, { status: 404 });
  }
  const fichier = objet.contenu;

  let transaction;
  try {
    transaction = await creerDemandeSignature({
      nomDocument: document.nom,
      fichier,
      signataires: validation.donnees.signataires,
    });
  } catch (erreur) {
    return NextResponse.json(
      { error: erreur instanceof Error ? erreur.message : "Échec de la demande de signature" },
      { status: 502 },
    );
  }

  const [misAJour] = await db
    .update(documents)
    .set({
      statutSignature: "envoye_signature",
      signaturePrestataireId: transaction.id,
      misAJourLe: new Date(),
    })
    .where(eq(documents.id, id))
    .returning();

  return NextResponse.json(misAJour);
}
