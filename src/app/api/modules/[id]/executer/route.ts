import { readFile } from "fs/promises";
import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { modulesVersions } from "@/db/schema";
import { verifierDroit } from "@/lib/autorisation";
import { validerCorps } from "@/lib/validation";
import { executerModule } from "@/lib/modules-sandbox";

const executionSchema = z.object({
  fonctionExportee: z.string().trim().min(1).max(200),
  entree: z.unknown().optional(),
});

// Exécution d'essai d'un module approuvé (réservé aux rôles autorisés en
// écriture sur modules, voir MATRICE), pour vérifier son comportement avant
// une utilisation réelle côté client : même sandbox, mêmes capacités
// approuvées, qu'une exécution en production — sert aussi de première
// validation bout en bout du runtime avant toute intégration côté conteneur client.
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "modules", "ecriture");
  if (refus) return refus;

  const { id } = await params;

  let corps: unknown;
  try {
    corps = await request.json();
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide." }, { status: 400 });
  }

  const validation = validerCorps(executionSchema, corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const [version] = await db
    .select({
      wasmChemin: modulesVersions.wasmChemin,
      capacitesApprouvees: modulesVersions.capacitesApprouvees,
    })
    .from(modulesVersions)
    .where(and(eq(modulesVersions.moduleId, id), eq(modulesVersions.statut, "approuve")))
    .orderBy(desc(modulesVersions.revuLe))
    .limit(1);

  if (!version || !version.wasmChemin) {
    return NextResponse.json(
      { error: "Aucun binaire WASM approuvé pour ce module." },
      { status: 409 },
    );
  }

  const wasmBytes = await readFile(version.wasmChemin);

  const resultat = await executerModule({
    wasmBytes,
    fonctionExportee: validation.donnees.fonctionExportee,
    entree: validation.donnees.entree,
    capacitesApprouvees: version.capacitesApprouvees,
    contexteClient: { nomClient: "Client de test", sousDomaine: "test" },
  });

  if (!resultat.succes) {
    return NextResponse.json({ error: resultat.erreur }, { status: 422 });
  }

  return NextResponse.json({ sortie: resultat.sortie });
}
