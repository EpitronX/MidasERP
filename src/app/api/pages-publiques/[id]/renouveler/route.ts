import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { pagesPubliques } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { calculerExpiration } from "@/lib/expiration-pages";

function joursValiditePages(): number | null {
  const valeur = process.env.PAGES_PUBLIQUES_EXPIRATION_JOURS;
  return valeur ? Number(valeur) : null;
}

// Action explicite et distincte d'un simple enregistrement de page : au
// palier gratuit, reconduit la page pour une nouvelle période. C'est ici
// que s'accrocherait, plus tard, la prise de paiement du renouvellement
// (aucun moyen de paiement n'est branché dans l'application pour l'instant).
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "pagesPubliques", "ecriture");
  if (refus) return refus;

  const { id } = await params;

  const [mis_a_jour] = await db
    .update(pagesPubliques)
    .set({ expireLe: calculerExpiration(joursValiditePages()) })
    .where(eq(pagesPubliques.id, id))
    .returning();

  if (!mis_a_jour) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(mis_a_jour);
}
