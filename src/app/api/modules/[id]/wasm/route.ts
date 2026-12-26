import { createHash } from "crypto";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { modulesVersions } from "@/db/schema";
import { verifierDroit } from "@/lib/autorisation";

// Magic bytes WASM ("\0asm").
const ENTETE_WASM = Buffer.from([0x00, 0x61, 0x73, 0x6d]);
const TAILLE_MAX_OCTETS = 10 * 1024 * 1024; // 10 Mo, largement suffisant pour une transformation entrée/sortie

// Hors de public/ : jamais servi directement, uniquement lu côté serveur
// par le runtime d'exécution (src/lib/modules-sandbox.ts).
const DOSSIER_WASM = path.join(process.cwd(), "wasm-modules");

// Dépôt du binaire WASM compilé par l'administrateur, uniquement pour une
// version déjà approuvée (jamais depuis le lien soumis par l'auteur :
// aucune installation automatique). Remplace le binaire existant si un
// nouveau est déposé pour la même version approuvée (ex. correctif après
// un signalement).
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "modules", "ecriture");
  if (refus) return refus;

  const { id } = await params;

  const [version] = await db
    .select({ id: modulesVersions.id })
    .from(modulesVersions)
    .where(and(eq(modulesVersions.moduleId, id), eq(modulesVersions.statut, "approuve")))
    .orderBy(desc(modulesVersions.revuLe))
    .limit(1);

  if (!version) {
    return NextResponse.json(
      { error: "Ce module n'a aucune version approuvée : rien à exécuter avant la revue." },
      { status: 409 },
    );
  }

  const formulaire = await request.formData();
  const fichier = formulaire.get("fichier");
  if (!(fichier instanceof File)) {
    return NextResponse.json({ error: "Aucun fichier reçu" }, { status: 400 });
  }
  if (fichier.size > TAILLE_MAX_OCTETS) {
    return NextResponse.json(
      { error: `Fichier trop volumineux (${TAILLE_MAX_OCTETS / (1024 * 1024)} Mo maximum)` },
      { status: 400 },
    );
  }

  const octets = Buffer.from(await fichier.arrayBuffer());
  if (!octets.subarray(0, 4).equals(ENTETE_WASM)) {
    return NextResponse.json({ error: "Le fichier n'est pas un binaire WASM valide." }, { status: 400 });
  }

  const hache = createHash("sha256").update(octets).digest("hex");
  const nomFichier = `${randomUUID()}.wasm`;
  await mkdir(DOSSIER_WASM, { recursive: true });
  await writeFile(path.join(DOSSIER_WASM, nomFichier), octets);

  const [mis_a_jour] = await db
    .update(modulesVersions)
    .set({ wasmChemin: path.join(DOSSIER_WASM, nomFichier), wasmHacheSha256: hache })
    .where(eq(modulesVersions.id, version.id))
    .returning();

  return NextResponse.json(mis_a_jour, { status: 201 });
}
