import { NextRequest, NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { champsPersonnalisesDefinitions } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import {
  champPersonnaliseDefinitionSchema,
  validerCorps,
} from "@/lib/validation";
import { estViolationUniciteEmail } from "@/lib/api";

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "champsPersonnalisesDefinitions", "lecture");
  if (refus) return refus;

  const entite = request.nextUrl.searchParams.get("entite");

  const requete = db
    .select()
    .from(champsPersonnalisesDefinitions)
    .orderBy(asc(champsPersonnalisesDefinitions.ordre));

  const liste = entite
    ? await requete.where(
        eq(
          champsPersonnalisesDefinitions.entite,
          entite as "contact" | "adherent" | "evenement",
        ),
      )
    : await requete;

  return NextResponse.json(liste);
}

export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "champsPersonnalisesDefinitions", "ecriture");
  if (refus) return refus;

  const validation = validerCorps(
    champPersonnaliseDefinitionSchema,
    await request.json(),
  );
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  if (validation.donnees.type === "liste" && !validation.donnees.options?.length) {
    return NextResponse.json(
      { error: "Une liste de choix doit avoir au moins une option" },
      { status: 400 },
    );
  }

  try {
    const [cree] = await db
      .insert(champsPersonnalisesDefinitions)
      .values({
        entite: validation.donnees.entite,
        cle: validation.donnees.cle,
        libelle: validation.donnees.libelle,
        type: validation.donnees.type,
        options: validation.donnees.options ?? null,
        obligatoire: validation.donnees.obligatoire ?? false,
        ordre: validation.donnees.ordre ?? 0,
      })
      .returning();

    return NextResponse.json(cree, { status: 201 });
  } catch (erreur) {
    if (estViolationUniciteEmail(erreur)) {
      return NextResponse.json(
        { error: "Cette clé existe déjà pour cette entité." },
        { status: 409 },
      );
    }
    throw erreur;
  }
}
