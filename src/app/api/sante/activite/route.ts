import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, lt } from "drizzle-orm";
import { db } from "@/db";
import { activiteHebdomadaire, clients } from "@/db/schema";
import { verifierDroit } from "@/lib/autorisation";
import { activiteHebdomadaireSchema, validerCorps } from "@/lib/validation";
import { calculerScoreSante } from "@/lib/sante";

const SEMAINES_HISTORIQUE = 4;

// Appelé par chaque conteneur client (D13, même logique que
// /api/licence/verifier ou /api/erreurs : pas de session, clientId dans
// le corps, tolérant à l'indisponibilité côté appelant). Le score est
// calculé ici, pas côté client, pour rester comparable même si la formule
// évolue (voir src/lib/sante.ts).
export async function POST(request: NextRequest) {
  const validation = validerCorps(
    activiteHebdomadaireSchema,
    await request.json(),
  );
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }
  const { clientId, semaine, nbEnregistrementsCrees } = validation.donnees;

  const [client] = await db
    .select({ id: clients.id })
    .from(clients)
    .where(eq(clients.id, clientId))
    .limit(1);
  if (!client) {
    return NextResponse.json({ error: "Client introuvable" }, { status: 404 });
  }

  const historique = await db
    .select({ nbEnregistrementsCrees: activiteHebdomadaire.nbEnregistrementsCrees })
    .from(activiteHebdomadaire)
    .where(
      and(
        eq(activiteHebdomadaire.clientId, clientId),
        lt(activiteHebdomadaire.semaine, semaine),
      ),
    )
    .orderBy(desc(activiteHebdomadaire.semaine))
    .limit(SEMAINES_HISTORIQUE);

  const score = calculerScoreSante(
    nbEnregistrementsCrees,
    historique.map((ligne) => ligne.nbEnregistrementsCrees),
  );

  await db
    .insert(activiteHebdomadaire)
    .values({ clientId, semaine, nbEnregistrementsCrees, score })
    .onConflictDoUpdate({
      target: [activiteHebdomadaire.clientId, activiteHebdomadaire.semaine],
      set: { nbEnregistrementsCrees, score },
    });

  return NextResponse.json({ score });
}

// Réservé au rôle "editeur" (équipe MIDAS, tableau de bord /sante) :
// dernier score connu de chaque client.
export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "activiteHebdomadaire", "lecture");
  if (refus) return refus;

  const lignes = await db
    .select({
      clientId: activiteHebdomadaire.clientId,
      clientNom: clients.nom,
      semaine: activiteHebdomadaire.semaine,
      nbEnregistrementsCrees: activiteHebdomadaire.nbEnregistrementsCrees,
      score: activiteHebdomadaire.score,
    })
    .from(activiteHebdomadaire)
    .innerJoin(clients, eq(clients.id, activiteHebdomadaire.clientId))
    .orderBy(desc(activiteHebdomadaire.semaine));

  // Une seule ligne par client : la plus récente (déjà triée par semaine
  // décroissante ci-dessus).
  const parClient = new Map<string, (typeof lignes)[number]>();
  for (const ligne of lignes) {
    if (!parClient.has(ligne.clientId)) {
      parClient.set(ligne.clientId, ligne);
    }
  }

  return NextResponse.json([...parClient.values()]);
}
