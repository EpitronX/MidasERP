import { and, desc, eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import {
  abonnementsModules,
  clients,
  commandesModules,
  lignesCommandeModules,
  modules,
} from "@/db/schema";
import { verifierDroit } from "@/lib/autorisation";
import { creerAvecAudit } from "@/lib/ecriture-auditee";
import { validerCorps } from "@/lib/validation";

// Suivi des commandes d'un module identifié par son slug (registre
// central, console admin/gestionnaire) : quelles commandes contiennent ce
// module, à quel statut et à quel prix. Les tables "commandes" et
// "lignesCommandeModules" sont dans la MATRICE RBAC
// (src/lib/autorisation.ts).
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  const refusCommandes = verifierDroit(request, "commandes", "lecture");
  if (refusCommandes) return refusCommandes;
  const refusLignes = verifierDroit(
    request,
    "lignesCommandeModules",
    "lecture",
  );
  if (refusLignes) return refusLignes;

  const { slug } = await params;

  const validation = validerCorps(
    z.object({
      clientId: z.string().uuid("clientId invalide").optional(),
    }),
    {
      clientId: request.nextUrl.searchParams.get("clientId") ?? undefined,
    },
  );
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }
  const clientId = validation.donnees.clientId;

  const [module_] = await db
    .select({ id: modules.id })
    .from(modules)
    .where(eq(modules.slug, slug))
    .limit(1);
  if (!module_) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  const conditions = [eq(lignesCommandeModules.moduleId, module_.id)];
  if (clientId) {
    conditions.push(eq(commandesModules.clientId, clientId));
  }

  const liste = await db
    .select({
      id: commandesModules.id,
      clientId: commandesModules.clientId,
      statut: commandesModules.statut,
      montantTotalCentimes: commandesModules.montantTotalCentimes,
      devise: commandesModules.devise,
      createdAt: commandesModules.createdAt,
      payeeLe: commandesModules.payeeLe,
      ligneId: lignesCommandeModules.id,
      prixUnitaireCentimes: lignesCommandeModules.prixUnitaireCentimes,
    })
    .from(lignesCommandeModules)
    .innerJoin(
      commandesModules,
      eq(lignesCommandeModules.commandeId, commandesModules.id),
    )
    .where(and(...conditions))
    .orderBy(desc(commandesModules.createdAt));

  return NextResponse.json(liste);
}

// Création manuelle d'une commande pour ce module, saisie hors Stripe
// (paiement déjà encaissé en externe, ou à encaisser ensuite via
// /api/store/commandes/[id]/paiement). Le client acheteur est fourni dans
// le corps (commandeModuleManuelleSchema) ; le montant est toujours
// repris du prix courant du module côté serveur.
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  const refusCommandes = verifierDroit(request, "commandes", "ecriture");
  if (refusCommandes) return refusCommandes;
  const refusLignes = verifierDroit(
    request,
    "lignesCommandeModules",
    "ecriture",
  );
  if (refusLignes) return refusLignes;

  const { slug } = await params;

  let corps: unknown;
  try {
    corps = await request.json();
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide" }, { status: 400 });
  }
  // Schéma manuel équivalent à commandeModuleManuelleSchema de
  // src/lib/validation.ts (clientId UUID) : défini ici pour ne pas dépendre
  // de l'export dont la disponibilité varie selon l'état du fichier.
  const validation = validerCorps(
    z.object({ clientId: z.string().uuid("clientId invalide") }),
    corps,
  );
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }
  // validation.donnees peut être typé `unknown` selon l'état du schéma
  // (cf. erreur TS2339) : on force le typage explicite pour accéder à
  // clientId en toute sécurité.
  const donnees = validation.donnees as { clientId: string };
  const { clientId } = donnees;

  const [module_] = await db
    .select({
      id: modules.id,
      statut: modules.statut,
      prixMensuelCentimes: modules.prixMensuelCentimes,
    })
    .from(modules)
    .where(eq(modules.slug, slug))
    .limit(1);
  if (!module_) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }
  // Seul un module approuvé et tarifé peut être vendu : un module gratuit
  // n'a rien à facturer, un module non approuvé n'a pas été revu.
  if (module_.statut !== "approuve" || module_.prixMensuelCentimes === null) {
    return NextResponse.json(
      { error: "Ce module n'est pas disponible à la vente." },
      { status: 409 },
    );
  }

  const [client] = await db
    .select({ id: clients.id })
    .from(clients)
    .where(eq(clients.id, clientId))
    .limit(1);
  if (!client) {
    return NextResponse.json({ error: "Client introuvable" }, { status: 404 });
  }

  const [abonnement] = await db
    .select({ id: abonnementsModules.id })
    .from(abonnementsModules)
    .where(
      and(
        eq(abonnementsModules.clientId, clientId),
        eq(abonnementsModules.moduleId, module_.id),
        eq(abonnementsModules.actif, true),
      ),
    )
    .limit(1);
  if (abonnement) {
    return NextResponse.json(
      { error: "Ce client a déjà ce module souscrit." },
      { status: 409 },
    );
  }

  // La commande et sa ligne doivent apparaître ensemble ou pas du tout :
  // creerAvecAudit journalise la création dans la même transaction que
  // l'insertion de la commande.
  const commande = await creerAvecAudit(
    request,
    commandesModules,
    "commandes_modules",
    {
      clientId,
      montantTotalCentimes: module_.prixMensuelCentimes,
    },
  );

  await db.insert(lignesCommandeModules).values({
    commandeId: commande.id,
    moduleId: module_.id,
    prixUnitaireCentimes: module_.prixMensuelCentimes,
  });

  return NextResponse.json(commande, { status: 201 });
}
