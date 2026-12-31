import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { erreursApplication, utilisateurs } from "@/db/schema-metier";
import { obtenirSession, verifierDroit } from "@/lib/autorisation";
import { erreurClientSchema, lireCorps, validerCorps } from "@/lib/validation";
import { enregistrerErreur } from "@/lib/erreurs";

const LIMITE_LISTE = 500;

// Réservé au rôle "editeur" (équipe MIDAS) : voir MATRICE dans
// src/lib/autorisation.ts.
export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "erreursApplication", "lecture");
  if (refus) return refus;

  const liste = await db
    .select({
      id: erreursApplication.id,
      type: erreursApplication.type,
      message: erreursApplication.message,
      pile: erreursApplication.pile,
      route: erreursApplication.route,
      methode: erreursApplication.methode,
      horodatage: erreursApplication.horodatage,
      utilisateurNom: utilisateurs.nom,
      utilisateurEmail: utilisateurs.email,
    })
    .from(erreursApplication)
    .leftJoin(utilisateurs, eq(erreursApplication.utilisateurId, utilisateurs.id))
    .orderBy(desc(erreursApplication.horodatage))
    .limit(LIMITE_LISTE);

  return NextResponse.json(liste);
}

// Ouvert à tout rôle authentifié (voir MATRICE) : une erreur côté client
// doit pouvoir être signalée quel que soit qui était connecté.
// utilisateurId n'est jamais lu depuis le corps : déduit de la session
// serveur, pour qu'un appelant ne puisse pas l'usurper.
export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "erreursApplication", "ecriture");
  if (refus) return refus;

  // Corps JSON lu et borné (64 Ko) AVANT parse : jamais d'exception
  // propagée, donc plus de 500 sur un corps cassé (T-055 / P1-C15).
  const lecture = await lireCorps(request);
  if (!lecture.ok) {
    return NextResponse.json(
      { error: lecture.erreur },
      { status: lecture.statut },
    );
  }

  const validation = validerCorps(erreurClientSchema, lecture.corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const session = obtenirSession(request);

  await enregistrerErreur({
    type: "client",
    message: validation.donnees.message,
    pile: validation.donnees.pile ?? null,
    route: validation.donnees.route ?? null,
    utilisateurId: session?.userId ?? null,
  });

  return new NextResponse(null, { status: 204 });
}
