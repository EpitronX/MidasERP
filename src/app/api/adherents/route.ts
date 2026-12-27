import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { and, desc, eq, lt, or } from "drizzle-orm";
import { db } from "@/db";
import { adherents, contacts } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { adherentSchema, validerCorps } from "@/lib/validation";
import {
  decoderCurseur,
  encoderCurseur,
  lireLimite,
} from "@/lib/pagination-curseur";
import { TAG_KPIS_PILOTAGE } from "@/lib/cache-tags";

// Pagination par curseur sur dateAdhesion (tri décroissant, id en
// départage) : voir src/lib/pagination-curseur.ts. La page n'avait aucun
// tri explicite jusqu'ici ; on en fixe un pour que la pagination soit
// stable d'une page à l'autre.
export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "adherents", "lecture");
  if (refus) return refus;

  const { searchParams } = new URL(request.url);
  const limite = lireLimite(searchParams);
  const curseurBrut = searchParams.get("curseur");
  const curseur = curseurBrut ? decoderCurseur(curseurBrut) : null;

  const condition = curseur
    ? or(
        lt(adherents.dateAdhesion, curseur.valeur),
        and(
          eq(adherents.dateAdhesion, curseur.valeur),
          lt(adherents.id, curseur.id),
        ),
      )
    : undefined;

  const page = await db
    .select({
      id: adherents.id,
      dateAdhesion: adherents.dateAdhesion,
      alerte: adherents.alerte,
      contactNom: contacts.nom,
    })
    .from(adherents)
    .leftJoin(contacts, eq(adherents.contactId, contacts.id))
    .where(condition)
    .orderBy(desc(adherents.dateAdhesion), desc(adherents.id))
    .limit(limite + 1);

  const aPlus = page.length > limite;
  const items = page.slice(0, limite);
  const dernier = items.at(-1);
  const curseurSuivant =
    aPlus && dernier
      ? encoderCurseur({ valeur: dernier.dateAdhesion, id: dernier.id })
      : null;

  return NextResponse.json({ items, curseurSuivant });
}

export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "adherents", "ecriture");
  if (refus) return refus;

  const validation = validerCorps(adherentSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const d = validation.donnees;
  const [cree] = await db
    .insert(adherents)
    .values({
      contactId: d.contactId ?? null,
      dateAdhesion: d.dateAdhesion,
      alerte: d.alerte ?? false,
    })
    .returning();

  revalidateTag(TAG_KPIS_PILOTAGE, { expire: 0 });

  return NextResponse.json(cree, { status: 201 });
}
