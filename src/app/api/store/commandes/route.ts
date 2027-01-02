import { desc, eq, inArray } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import {
  commandesModules,
  deploiements,
  lignesCommandeModules,
  modules,
} from "@/db/schema";
import { verifierDroit } from "@/lib/autorisation";
import { creerAvecAudit } from "@/lib/ecriture-auditee";
import {
  commandeModuleSchema,
  lireCorps,
  validerCorps,
} from "@/lib/validation";

// Commandes de modules (store.midaserp) : appel serveur à serveur depuis le
// conteneur d'un client (D13), client identifié par clientId en query param
// (GET) ou par sousDomaine dans le corps (POST), sans session. La table
// "commandes" doit être ajoutée à la MATRICE RBAC dans
// src/lib/autorisation.ts pour que verifierDroit ouvre l'accès aux rôles.
export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "commandes", "lecture");
  if (refus) {
    return refus;
  }

  const clientId = request.nextUrl.searchParams.get("clientId");
  if (!clientId) {
    return NextResponse.json({ error: "clientId manquant" }, { status: 400 });
  }

  const liste = await db
    .select({
      id: commandesModules.id,
      statut: commandesModules.statut,
      montantTotalCentimes: commandesModules.montantTotalCentimes,
      devise: commandesModules.devise,
      createdAt: commandesModules.createdAt,
    })
    .from(commandesModules)
    .where(eq(commandesModules.clientId, clientId))
    .orderBy(desc(commandesModules.createdAt));

  return NextResponse.json(liste);
}

export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "commandes", "ecriture");
  if (refus) {
    return refus;
  }

  const lecture = await lireCorps(request);
  if (!lecture.ok) {
    return NextResponse.json(
      { error: lecture.erreur },
      { status: lecture.statut },
    );
  }

  const validation = validerCorps(commandeModuleSchema, lecture.corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }
  const donnees = validation.donnees;

  const [deploiement] = await db
    .select({ clientId: deploiements.clientId })
    .from(deploiements)
    .where(eq(deploiements.sousDomaine, donnees.sousDomaine))
    .limit(1);
  if (!deploiement) {
    return NextResponse.json(
      { error: "Sous-domaine inconnu" },
      { status: 404 },
    );
  }

  const lignes = await db
    .select({
      id: modules.id,
      prixMensuelCentimes: modules.prixMensuelCentimes,
    })
    .from(modules)
    .where(inArray(modules.id, donnees.moduleIds));

  if (lignes.length !== donnees.moduleIds.length) {
    return NextResponse.json({ error: "Module introuvable" }, { status: 404 });
  }

  const montantTotalCentimes = lignes.reduce(
    (total, ligne) => total + (ligne.prixMensuelCentimes ?? 0),
    0,
  );

  // La commande et ses lignes doivent apparaître ensemble ou pas du tout :
  // une commande sans ligne serait incohérente (montant facturé sans contenu
  // identifiable). creerAvecAudit journalise la création d'audit dans la
  // même transaction que l'insertion de la commande.
  const commande = await creerAvecAudit(
    request,
    commandesModules,
    "commandes_modules",
    {
      clientId: deploiement.clientId,
      montantTotalCentimes,
    },
  );

  await db.insert(lignesCommandeModules).values(
    lignes.map((ligne) => ({
      commandeId: commande.id,
      moduleId: ligne.id,
      prixUnitaireCentimes: ligne.prixMensuelCentimes ?? 0,
    })),
  );

  return NextResponse.json(commande, { status: 201 });
}
