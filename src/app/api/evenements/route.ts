import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { and, desc, eq, lt, or } from "drizzle-orm";
import { db } from "@/db";
import { evenements } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { evenementSchema, validerCorps } from "@/lib/validation";
import { notifier } from "@/lib/push";
import {
  decoderCurseur,
  encoderCurseur,
  lireLimite,
} from "@/lib/pagination-curseur";
import { TAG_KPIS_PILOTAGE } from "@/lib/cache-tags";

// Pagination par curseur (tri décroissant sur date, id en départage) : voir
// src/lib/pagination-curseur.ts. archives=1 reprend le filtre déjà présent
// sur la page (masqué par défaut).
export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "evenements", "lecture");
  if (refus) return refus;

  const { searchParams } = new URL(request.url);
  const limite = lireLimite(searchParams);
  const afficherArchives = searchParams.get("archives") === "1";
  const curseurBrut = searchParams.get("curseur");
  const curseur = curseurBrut ? decoderCurseur(curseurBrut) : null;

  const conditions = [
    afficherArchives ? undefined : eq(evenements.archive, false),
    curseur
      ? or(
          lt(evenements.date, curseur.valeur),
          and(eq(evenements.date, curseur.valeur), lt(evenements.id, curseur.id)),
        )
      : undefined,
  ].filter((c): c is NonNullable<typeof c> => c !== undefined);

  const page = await db
    .select()
    .from(evenements)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(evenements.date), desc(evenements.id))
    .limit(limite + 1);

  const aPlus = page.length > limite;
  const items = page.slice(0, limite);
  const dernier = items.at(-1);
  const curseurSuivant =
    aPlus && dernier
      ? encoderCurseur({ valeur: dernier.date, id: dernier.id })
      : null;

  return NextResponse.json({ items, curseurSuivant });
}

export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "evenements", "ecriture");
  if (refus) return refus;

  const validation = validerCorps(evenementSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const [cree] = await db
    .insert(evenements)
    .values({
      nom: validation.donnees.nom,
      date: validation.donnees.date,
      lieuId: validation.donnees.lieuId ?? null,
    })
    .returning();

  await notifier("billetterie", {
    titre: "Nouvel évènement",
    corps: cree.nom,
    url: `/evenements/${cree.id}`,
  });

  revalidateTag(TAG_KPIS_PILOTAGE, { expire: 0 });

  return NextResponse.json(cree, { status: 201 });
}
