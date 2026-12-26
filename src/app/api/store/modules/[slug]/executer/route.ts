import { readFile } from "fs/promises";
import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { abonnementsModules, clients, deploiements, modules, modulesVersions } from "@/db/schema";
import { executionModuleClientSchema, validerCorps } from "@/lib/validation";
import { executerModule } from "@/lib/modules-sandbox";

// Appelé par le conteneur d'un client (D13, même principe que
// /api/licence/verifier) : REGISTRE_URL + CLIENT_ID connus du conteneur,
// pas de session. Exécute, dans la même sandbox qu'en test
// (/api/modules/[id]/executer), uniquement un module que ce client a
// réellement souscrit (payant via le panier, ou activé gratuitement via
// /api/store/modules/[slug]/activer), avec seulement ses capacités
// approuvées à la revue.
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;

  const validation = validerCorps(executionModuleClientSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }
  const donnees = validation.donnees;

  const [module_] = await db
    .select({ id: modules.id, statut: modules.statut })
    .from(modules)
    .where(eq(modules.slug, slug))
    .limit(1);
  if (!module_ || module_.statut !== "approuve") {
    return NextResponse.json({ error: "Module introuvable" }, { status: 404 });
  }

  const [abonnement] = await db
    .select({ id: abonnementsModules.id })
    .from(abonnementsModules)
    .where(
      and(
        eq(abonnementsModules.clientId, donnees.clientId),
        eq(abonnementsModules.moduleId, module_.id),
        eq(abonnementsModules.actif, true),
      ),
    )
    .limit(1);
  if (!abonnement) {
    return NextResponse.json(
      { error: "Ce client n'a pas souscrit ce module." },
      { status: 403 },
    );
  }

  const [version] = await db
    .select({
      wasmChemin: modulesVersions.wasmChemin,
      capacitesApprouvees: modulesVersions.capacitesApprouvees,
    })
    .from(modulesVersions)
    .where(and(eq(modulesVersions.moduleId, module_.id), eq(modulesVersions.statut, "approuve")))
    .orderBy(desc(modulesVersions.revuLe))
    .limit(1);
  if (!version || !version.wasmChemin) {
    return NextResponse.json(
      { error: "Aucun binaire WASM approuvé pour ce module." },
      { status: 409 },
    );
  }

  const [client] = await db
    .select({ nom: clients.nom })
    .from(clients)
    .where(eq(clients.id, donnees.clientId))
    .limit(1);
  const [deploiement] = await db
    .select({ sousDomaine: deploiements.sousDomaine })
    .from(deploiements)
    .where(eq(deploiements.clientId, donnees.clientId))
    .limit(1);
  if (!client || !deploiement) {
    return NextResponse.json({ error: "Client introuvable" }, { status: 404 });
  }

  const wasmBytes = await readFile(version.wasmChemin);

  const resultat = await executerModule({
    wasmBytes,
    fonctionExportee: donnees.fonctionExportee,
    entree: donnees.entree,
    capacitesApprouvees: version.capacitesApprouvees,
    contexteClient: { nomClient: client.nom, sousDomaine: deploiement.sousDomaine },
  });

  if (!resultat.succes) {
    return NextResponse.json({ error: resultat.erreur }, { status: 422 });
  }

  return NextResponse.json({ sortie: resultat.sortie });
}
