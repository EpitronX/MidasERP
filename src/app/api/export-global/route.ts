import { randomBytes } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { exportsGlobaux, utilisateurs } from "@/db/schema-metier";
import { obtenirSession, verifierDroit } from "@/lib/autorisation";
import { planifierTache } from "@/lib/file-attente";
import { NOM_TACHE_EXPORT_GLOBAL } from "@/lib/export-global-tache";

// Historique des exports demandés (réservé à l'administrateur, voir
// MATRICE "exportsGlobaux").
export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "exportsGlobaux", "lecture");
  if (refus) return refus;

  const liste = await db
    .select({
      id: exportsGlobaux.id,
      statut: exportsGlobaux.statut,
      tailleOctets: exportsGlobaux.tailleOctets,
      expireLe: exportsGlobaux.expireLe,
      erreur: exportsGlobaux.erreur,
      createdAt: exportsGlobaux.createdAt,
      termineLe: exportsGlobaux.termineLe,
      demandeParNom: utilisateurs.nom,
      // Exposé ici uniquement parce que cette route est déjà réservée à
      // l'administrateur (verifierDroit ci-dessus) : c'est lui qui doit
      // pouvoir copier/transmettre le lien de téléchargement complet.
      jeton: exportsGlobaux.jeton,
    })
    .from(exportsGlobaux)
    .innerJoin(utilisateurs, eq(utilisateurs.id, exportsGlobaux.demandeParId))
    .orderBy(desc(exportsGlobaux.createdAt))
    .limit(50);

  return NextResponse.json(liste);
}

// Déclenche un nouvel export global : crée la ligne (statut "en_attente")
// et planifie la tâche pg-boss partagée ("metier.export_global", traitée
// par le worker, voir src/lib/export-global.ts). Ne bloque jamais la
// requête : la génération de l'archive peut prendre plusieurs minutes
// selon le volume de pièces justificatives.
export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "exportsGlobaux", "ecriture");
  if (refus) return refus;

  const session = obtenirSession(request);
  if (!session) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }

  const jeton = randomBytes(32).toString("base64url");
  const [cree] = await db
    .insert(exportsGlobaux)
    .values({ demandeParId: session.userId, jeton })
    .returning({ id: exportsGlobaux.id });

  await planifierTache(NOM_TACHE_EXPORT_GLOBAL, { exportId: cree.id });

  return NextResponse.json({ id: cree.id }, { status: 201 });
}
