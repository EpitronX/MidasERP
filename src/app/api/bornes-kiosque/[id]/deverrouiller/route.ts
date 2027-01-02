import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { bornesKiosque } from "@/db/schema-metier";
import { deverrouillageBorneSchema, validerCorps } from "@/lib/validation";
import { verifierMotDePasse } from "@/lib/auth";
import { estLimite, enregistrerEchec, reinitialiser } from "@/lib/limiteur";

// Pas de session requise : cette route est appelée depuis la vue publique
// plein écran /borne/[id], affichée sur une tablette en libre accès. Le
// code PIN (4 à 8 chiffres, propre à CET appareil, voir choix D2) est la
// seule protection ; même limiteur de tentatives que la connexion.
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  const validation = validerCorps(deverrouillageBorneSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const cle = `${request.headers.get("x-forwarded-for") ?? "local"}:borne:${id}`;
  if (estLimite(cle)) {
    return NextResponse.json(
      { error: "Trop de tentatives, réessayez plus tard." },
      { status: 429 },
    );
  }

  const [borne] = await db
    .select()
    .from(bornesKiosque)
    .where(eq(bornesKiosque.id, id))
    .limit(1);

  if (!borne || !borne.actif || !verifierMotDePasse(validation.donnees.pin, borne.pinHash)) {
    enregistrerEchec(cle);
    return NextResponse.json({ error: "Code PIN invalide" }, { status: 401 });
  }

  reinitialiser(cle);

  return NextResponse.json({
    nom: borne.nom,
    autoriseAdhesion: borne.autoriseAdhesion,
    autoriseEmargement: borne.autoriseEmargement,
    autoriseBilletterie: borne.autoriseBilletterie,
  });
}
