import { NextRequest, NextResponse } from "next/server";
import { ENTITES_CORBEILLE, listerCorbeille } from "@/lib/corbeille";
import { estAutorise, obtenirSession, type Role } from "@/lib/autorisation";

// Vue unifiée de la corbeille : ne renvoie, pour chaque entité, que ce que
// le rôle de l'utilisateur a le droit de lire (même matrice de droits que
// la liste normale de l'entité, voir src/lib/autorisation.ts).
export async function GET(request: NextRequest) {
  const session = obtenirSession(request);
  if (!session) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }

  const entitesAutorisees = ENTITES_CORBEILLE.filter((def) =>
    estAutorise(session.role as Role, def.cle, "suppression"),
  );

  const lignes = await listerCorbeille(entitesAutorisees);
  return NextResponse.json(lignes);
}
