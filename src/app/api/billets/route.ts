import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, lt, or } from "drizzle-orm";
import { db } from "@/db";
import { billets, contacts, evenements } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { billetSchema, validerCorps } from "@/lib/validation";
import { notifier } from "@/lib/push";
import {
  decoderCurseur,
  encoderCurseur,
  lireLimite,
} from "@/lib/pagination-curseur";

// Pagination par curseur sur dateAchat (tri décroissant, id en départage) :
// voir src/lib/pagination-curseur.ts.
export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "billets", "lecture");
  if (refus) return refus;

  const { searchParams } = new URL(request.url);
  const limite = lireLimite(searchParams);
  const curseurBrut = searchParams.get("curseur");
  const curseur = curseurBrut ? decoderCurseur(curseurBrut) : null;

  const condition = curseur
    ? or(
        lt(billets.dateAchat, new Date(curseur.valeur)),
        and(
          eq(billets.dateAchat, new Date(curseur.valeur)),
          lt(billets.id, curseur.id),
        ),
      )
    : undefined;

  const page = await db
    .select({
      id: billets.id,
      prix: billets.prix,
      dateAchat: billets.dateAchat,
      source: billets.source,
      evenementNom: evenements.nom,
      contactNom: contacts.nom,
    })
    .from(billets)
    .leftJoin(evenements, eq(billets.evenementId, evenements.id))
    .leftJoin(contacts, eq(billets.contactId, contacts.id))
    .where(condition)
    .orderBy(desc(billets.dateAchat), desc(billets.id))
    .limit(limite + 1);

  const aPlus = page.length > limite;
  const items = page.slice(0, limite);
  const dernier = items.at(-1);
  const curseurSuivant =
    aPlus && dernier
      ? encoderCurseur({
          valeur: dernier.dateAchat.toISOString(),
          id: dernier.id,
        })
      : null;

  return NextResponse.json({ items, curseurSuivant });
}

export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "billets", "ecriture");
  if (refus) return refus;

  const validation = validerCorps(billetSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const [cree] = await db
    .insert(billets)
    .values({
      evenementId: validation.donnees.evenementId,
      contactId: validation.donnees.contactId ?? null,
      prix: validation.donnees.prix.toString(),
      source: validation.donnees.source ?? null,
    })
    .returning();

  await notifier("billetterie", {
    titre: "Nouveau billet vendu",
    corps: `Billet à ${cree.prix} € enregistré.`,
    url: `/billets/${cree.id}`,
  });

  return NextResponse.json(cree, { status: 201 });
}
