import { readFile } from "node:fs/promises";
import { and, desc, eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import {
  abonnementsModules,
  clients,
  deploiements,
  modules,
  modulesVersions,
} from "@/db/schema";
import { executerModule } from "@/lib/modules-sandbox";
import { executionModuleClientSchema, validerCorps } from "@/lib/validation";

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
  if (!process.env.REGISTRE_SECRET) {
    return NextResponse.json(
      { error: "Erreur de configuration serveur" },
      { status: 503 },
    );
  }
  const secret = request.headers.get("x-registre-secret");
  if (secret !== process.env.REGISTRE_SECRET) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }

  // Le conteneur client appelant doit s'identifier via l'en-tête X-CLIENT-ID
  // (valorisé depuis son CLIENT_ID d'environnement). Le secret partagé
  // REGISTRE_SECRET authentifie seulement qu'il s'agit d'un conteneur client
  // valide, mais ne dit pas lequel : cet en-tête comble la lacune.
  const clientIdAppelant = request.headers.get("x-client-id");
  if (!clientIdAppelant) {
    return NextResponse.json(
      { error: "En-tête X-CLIENT-ID manquant" },
      { status: 400 },
    );
  }

  const { slug } = await params;

  let donnees: { clientId: string; fonctionExportee: string; entree?: unknown };
  try {
    const validation = validerCorps(
      executionModuleClientSchema,
      await request.json(),
    );
    if (!validation.succes) {
      return NextResponse.json({ error: validation.erreur }, { status: 400 });
    }
    donnees = validation.donnees;
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide" }, { status: 400 });
  }

  // Vérification anti-IDOR : le clientId du corps doit correspondre au
  // clientId de l'appelant (fourni dans l'en-tête X-CLIENT-ID, non
  // falsifiable car défini au déploiement du conteneur).
  if (donnees.clientId !== clientIdAppelant) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 403 });
  }

  let module_: { id: string; statut: string };
  let version: { wasmChemin: string; capacitesApprouvees: string[] };
  let client: { nom: string };
  let deploiement: { sousDomaine: string; clientId: string };
  let wasmBytes: Buffer;
  try {
    const [m] = await db
      .select({ id: modules.id, statut: modules.statut })
      .from(modules)
      .where(eq(modules.slug, slug))
      .limit(1);
    if (m?.statut !== "approuve") {
      return NextResponse.json(
        { error: "Module introuvable" },
        { status: 404 },
      );
    }
    module_ = m;
    const [a] = await db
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
    if (!a) {
      return NextResponse.json(
        { error: "Ce client n'a pas souscrit ce module." },
        { status: 403 },
      );
    }

    const [v] = await db
      .select({
        wasmChemin: modulesVersions.wasmChemin,
        capacitesApprouvees: modulesVersions.capacitesApprouvees,
      })
      .from(modulesVersions)
      .where(
        and(
          eq(modulesVersions.moduleId, module_.id),
          eq(modulesVersions.statut, "approuve"),
        ),
      )
      .orderBy(desc(modulesVersions.revuLe))
      .limit(1);
    if (!v) {
      return NextResponse.json(
        { error: "Aucun binaire WASM approuvé pour ce module." },
        { status: 409 },
      );
    }
    const { wasmChemin, capacitesApprouvees: capacitesV } = v;
    if (!wasmChemin) {
      return NextResponse.json(
        { error: "Aucun binaire WASM approuvé pour ce module." },
        { status: 409 },
      );
    }
    version = { wasmChemin, capacitesApprouvees: capacitesV };

    const [c] = await db
      .select({ nom: clients.nom })
      .from(clients)
      .where(eq(clients.id, donnees.clientId))
      .limit(1);
    const [d] = await db
      .select({
        sousDomaine: deploiements.sousDomaine,
        clientId: deploiements.clientId,
      })
      .from(deploiements)
      .where(eq(deploiements.clientId, donnees.clientId))
      .limit(1);
    if (!c || !d) {
      return NextResponse.json(
        { error: "Client introuvable" },
        { status: 404 },
      );
    }
    // Vérification anti-IDOR defense en profondeur : le clientId du
    // déploiement (trouvé en base) doit correspondre au clientId de
    // l'appelant (fourni dans l'en-tête X-CLIENT-ID, authentifié via
    // le secret partagé REGISTRE_SECRET).
    if (d.clientId !== clientIdAppelant) {
      return NextResponse.json({ error: "Non autorisé" }, { status: 403 });
    }
    client = c;
    deploiement = d;
    wasmBytes = await readFile(version.wasmChemin);
  } catch {
    return NextResponse.json(
      { error: "Erreur lors de l'exécution du module" },
      { status: 500 },
    );
  }

  const resultat = await executerModule({
    wasmBytes,
    fonctionExportee: donnees.fonctionExportee,
    entree: donnees.entree,
    capacitesApprouvees: version.capacitesApprouvees,
    contexteClient: {
      nomClient: client.nom,
      sousDomaine: deploiement.sousDomaine,
    },
  });

  if (!resultat.succes) {
    return NextResponse.json({ error: resultat.erreur }, { status: 422 });
  }

  return NextResponse.json({ sortie: resultat.sortie });
}
