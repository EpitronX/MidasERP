import path from "path";
import { createReadStream, existsSync } from "fs";
import { NextRequest, NextResponse } from "next/server";
import { Readable } from "stream";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { exportsGlobaux } from "@/db/schema-metier";
import { DOSSIER_EXPORTS } from "@/lib/export-global-stockage";

// Lien sécurisé temporaire : le jeton (query ?jeton=...) est le seul
// contrôle d'accès, volontairement sans session (D : réversibilité
// complète, l'archive peut être transmise à un tiers, ex. un
// expert-comptable, qui n'a pas de compte MIDAS). Voir src/proxy.ts
// (exception de session sur cette route précise) et
// src/lib/export-global-stockage.ts (durée de validité).
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const jeton = request.nextUrl.searchParams.get("jeton");
  if (!jeton) {
    return NextResponse.json({ error: "Jeton manquant" }, { status: 400 });
  }

  const [demande] = await db
    .select()
    .from(exportsGlobaux)
    .where(eq(exportsGlobaux.id, id))
    .limit(1);

  if (!demande || demande.jeton !== jeton) {
    return NextResponse.json({ error: "Lien invalide" }, { status: 404 });
  }
  if (demande.statut !== "termine" || !demande.cheminArchive) {
    return NextResponse.json({ error: "Export pas encore prêt" }, { status: 409 });
  }
  if (demande.expireLe && demande.expireLe.getTime() < Date.now()) {
    return NextResponse.json({ error: "Lien expiré" }, { status: 410 });
  }

  const cheminAbsolu = path.join(DOSSIER_EXPORTS, demande.cheminArchive);
  if (!existsSync(cheminAbsolu)) {
    return NextResponse.json({ error: "Archive introuvable" }, { status: 404 });
  }

  return new NextResponse(Readable.toWeb(createReadStream(cheminAbsolu)) as ReadableStream, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="export-midas-${id}.zip"`,
      ...(demande.tailleOctets
        ? { "Content-Length": String(demande.tailleOctets) }
        : {}),
    },
  });
}
