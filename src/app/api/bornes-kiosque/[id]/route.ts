import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { bornesKiosque } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { borneKiosqueSchema, validerCorps } from "@/lib/validation";
import { supprimerParId } from "@/lib/api";
import { hasherMotDePasse } from "@/lib/auth";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "bornesKiosque", "ecriture");
  if (refus) return refus;

  const { id } = await params;

  const validation = validerCorps(borneKiosqueSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const d = validation.donnees;
  const [mis_a_jour] = await db
    .update(bornesKiosque)
    .set({
      nom: d.nom,
      ...(d.pin ? { pinHash: hasherMotDePasse(d.pin) } : {}),
      autoriseAdhesion: d.autoriseAdhesion ?? true,
      autoriseEmargement: d.autoriseEmargement ?? true,
      autoriseBilletterie: d.autoriseBilletterie ?? true,
      actif: d.actif ?? true,
    })
    .where(eq(bornesKiosque.id, id))
    .returning({
      id: bornesKiosque.id,
      nom: bornesKiosque.nom,
      autoriseAdhesion: bornesKiosque.autoriseAdhesion,
      autoriseEmargement: bornesKiosque.autoriseEmargement,
      autoriseBilletterie: bornesKiosque.autoriseBilletterie,
      actif: bornesKiosque.actif,
      createdAt: bornesKiosque.createdAt,
    });

  if (!mis_a_jour) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(mis_a_jour);
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return supprimerParId(request, "bornesKiosque", bornesKiosque, id);
}
