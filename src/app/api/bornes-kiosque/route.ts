import { NextRequest, NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { bornesKiosque } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { borneKiosqueSchema, validerCorps } from "@/lib/validation";
import { hasherMotDePasse } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "bornesKiosque", "lecture");
  if (refus) return refus;

  const liste = await db
    .select({
      id: bornesKiosque.id,
      nom: bornesKiosque.nom,
      autoriseAdhesion: bornesKiosque.autoriseAdhesion,
      autoriseEmargement: bornesKiosque.autoriseEmargement,
      autoriseBilletterie: bornesKiosque.autoriseBilletterie,
      actif: bornesKiosque.actif,
      createdAt: bornesKiosque.createdAt,
    })
    .from(bornesKiosque)
    .orderBy(desc(bornesKiosque.createdAt));

  return NextResponse.json(liste);
}

export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "bornesKiosque", "ecriture");
  if (refus) return refus;

  const validation = validerCorps(borneKiosqueSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const d = validation.donnees;
  if (!d.pin) {
    return NextResponse.json(
      { error: "Le code PIN est requis à la création." },
      { status: 400 },
    );
  }

  const [cree] = await db
    .insert(bornesKiosque)
    .values({
      nom: d.nom,
      pinHash: hasherMotDePasse(d.pin),
      autoriseAdhesion: d.autoriseAdhesion ?? true,
      autoriseEmargement: d.autoriseEmargement ?? true,
      autoriseBilletterie: d.autoriseBilletterie ?? true,
      actif: d.actif ?? true,
    })
    .returning({
      id: bornesKiosque.id,
      nom: bornesKiosque.nom,
      autoriseAdhesion: bornesKiosque.autoriseAdhesion,
      autoriseEmargement: bornesKiosque.autoriseEmargement,
      autoriseBilletterie: bornesKiosque.autoriseBilletterie,
      actif: bornesKiosque.actif,
      createdAt: bornesKiosque.createdAt,
    });

  return NextResponse.json(cree, { status: 201 });
}
