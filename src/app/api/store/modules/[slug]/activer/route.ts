import { and, eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { abonnementsModules, deploiements, modules } from "@/db/schema";
import { activationModuleGratuitSchema, validerCorps } from "@/lib/validation";

// Active un module gratuit pour un client (pas de paiement, donc pas de
// passage par /api/store/panier/commander) : même résolution du client
// par son sous-domaine, pour que l'exécution (voir
// /api/store/modules/[slug]/executer) s'appuie sur la même table
// d'abonnements quel que soit le prix du module.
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

  const { slug } = await params;

  let corps: unknown;
  try {
    corps = await request.json();
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide" }, { status: 400 });
  }

  const validation = validerCorps(activationModuleGratuitSchema, corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const [module_] = await db
    .select({
      id: modules.id,
      prixMensuelCentimes: modules.prixMensuelCentimes,
    })
    .from(modules)
    .where(eq(modules.slug, slug))
    .limit(1);
  if (!module_ || module_.prixMensuelCentimes !== null) {
    return NextResponse.json(
      { error: "Module introuvable ou payant (passer par le panier)." },
      { status: 404 },
    );
  }

  const [deploiement] = await db
    .select({ clientId: deploiements.clientId })
    .from(deploiements)
    .where(eq(deploiements.sousDomaine, validation.donnees.sousDomaine))
    .limit(1);
  if (!deploiement) {
    return NextResponse.json(
      { error: "Sous-domaine inconnu" },
      { status: 404 },
    );
  }

  // Ligne déjà présente : réactivation (200) et non création (201). On
  // détecte l'existence avant le upsert, car le retour de
  // onConflictDoUpdate ne permet pas de distinguer les deux cas.
  const [existant] = await db
    .select({ id: abonnementsModules.id })
    .from(abonnementsModules)
    .where(
      and(
        eq(abonnementsModules.clientId, deploiement.clientId),
        eq(abonnementsModules.moduleId, module_.id),
      ),
    )
    .limit(1);

  const [abonnement] = await db
    .insert(abonnementsModules)
    .values({
      clientId: deploiement.clientId,
      moduleId: module_.id,
      prixMensuelCentimes: 0,
    })
    .onConflictDoUpdate({
      target: [abonnementsModules.clientId, abonnementsModules.moduleId],
      set: { actif: true, dateFin: null },
    })
    .returning();

  return NextResponse.json(abonnement, { status: existant ? 200 : 201 });
}
