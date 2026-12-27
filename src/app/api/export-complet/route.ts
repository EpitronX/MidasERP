import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import {
  evenements,
  contacts,
  billets,
  mouvements,
  adherents,
  cotisations,
  documents,
  artistes,
} from "@/db/schema-metier";
import { obtenirSession, estAutorise, type Role } from "@/lib/autorisation";
import { creerZip, versCsv } from "@/lib/zip-simple";

// Export complet synchrone (CSV par table, dans un ZIP), réservé à
// l'administrateur : ne reprend que les tables où il a un droit de
// lecture complet. Pour de très gros volumes, voir la PR "versionnement
// API et export global" (export asynchrone avec stockage) une fois
// fusionnée ; ce bouton restera un export "léger" complémentaire.
const TABLES = [
  { nom: "evenements", table: evenements },
  { nom: "contacts", table: contacts },
  { nom: "billets", table: billets },
  { nom: "mouvements", table: mouvements },
  { nom: "adherents", table: adherents },
  { nom: "cotisations", table: cotisations },
  { nom: "documents", table: documents },
  { nom: "artistes", table: artistes },
] as const;

export async function GET(request: NextRequest) {
  const session = obtenirSession(request);
  if (!session) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }
  if (!estAutorise(session.role as Role, "utilisateurs", "ecriture")) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 403 });
  }

  const fichiers: { nom: string; contenu: string }[] = [];
  for (const { nom, table } of TABLES) {
    const lignes = await db.select().from(table);
    fichiers.push({
      nom: `${nom}.csv`,
      contenu: versCsv(lignes as Record<string, unknown>[]),
    });
  }

  const zip = creerZip(fichiers);
  const horodatage = new Date().toISOString().slice(0, 10);

  return new NextResponse(new Uint8Array(zip), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="midas-export-${horodatage}.zip"`,
    },
  });
}
