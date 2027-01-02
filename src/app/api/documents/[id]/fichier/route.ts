import { eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { documents, utilisateurs } from "@/db/schema-metier";
import type { Role } from "@/lib/autorisation";
import { estAutorise, obtenirSession } from "@/lib/autorisation";
import { lireDocument } from "@/lib/documents-stockage";
import { gedActive } from "@/lib/ged-activation";

// Seul point d'accès au contenu réel d'un document : jamais servi
// statiquement (contrairement aux photos de pages publiques, publiques par
// nature). Un administrateur/gestionnaire accède à tout ; un artiste
// uniquement à ses propres contrats/attestations (cf. /mes-evenements,
// même logique d'accès scopé par ligne).
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = obtenirSession(request);
  if (!session) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }

  const droitTable = estAutorise(session.role as Role, "documents", "lecture");
  const candidatArtiste = !droitTable && session.role === "artiste";
  if (!droitTable && !candidatArtiste) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 403 });
  }

  if (!(await gedActive())) {
    return NextResponse.json(
      {
        error:
          "La GED (gestion électronique de documents) est réservée aux paliers Pro et Custom.",
      },
      { status: 403 },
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

  if (!droitTable) {
    const autorise = await peutLireArtiste(session, document);
    if (!autorise) {
      return NextResponse.json({ error: "Non autorisé" }, { status: 403 });
    }
  }

  let contenu: Buffer;
  try {
    contenu = await lireDocument(document.cheminFichier);
  } catch {
    return NextResponse.json({ error: "Fichier introuvable" }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(contenu), {
    headers: {
      "Content-Type": document.typeMime,
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(document.nomOriginal)}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}

async function peutLireArtiste(
  session: { userId: string; role: string },
  document: { typeDocument: string; artisteId: string | null },
): Promise<boolean> {
  if (session.role !== "artiste") return false;
  if (!["contrat", "attestation"].includes(document.typeDocument)) return false;
  if (!document.artisteId) return false;

  const [utilisateur] = await db
    .select({ artisteId: utilisateurs.artisteId })
    .from(utilisateurs)
    .where(eq(utilisateurs.id, session.userId))
    .limit(1);

  return utilisateur?.artisteId === document.artisteId;
}
