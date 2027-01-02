import { eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { abonnements, clients } from "@/db/schema";
import { verifierDroit } from "@/lib/autorisation";
import { supprimerParId } from "@/lib/api";
import { consignerAudit } from "@/lib/audit";
import { idSchema, lireCorps, validerCorps } from "@/lib/validation";
import { z } from "zod";
import {
  calculerProrata,
  CalculProrataEntree,
  Palier,
  CycleFacturation,
  TypeStructure,
} from "@/lib/prorata-abonnement";

const abonnementMajSchema = z.object({
  palier: z.enum(["decouverte", "essentiel", "pro", "custom"]).optional(),
  cycleFacturation: z.enum(["mensuel", "annuel"]).optional(),
  statut: z.enum(["essai", "actif", "expire", "annule"]).optional(),
  dateFin: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  miseAJourAutomatique: z.boolean().optional(),
  plafondTicketsSavNegocie: z.number().int().nullable().optional(),
});

function obtenirTypeStructure(clientId: string): Promise<TypeStructure | null> {
  return db
    .select({ typeStructure: clients.typeStructure })
    .from(clients)
    .where(eq(clients.id, clientId))
    .limit(1)
    .then((rows) => (rows[0]?.typeStructure as TypeStructure) ?? null);
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "abonnements", "lecture");
  if (refus) return refus;

  const { id } = await params;
  if (!idSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  const [abonnement] = await db
    .select()
    .from(abonnements)
    .where(eq(abonnements.id, id))
    .limit(1);

  if (!abonnement) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(abonnement);
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "abonnements", "ecriture");
  if (refus) return refus;

  const { id } = await params;
  if (!idSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  const lecture = await lireCorps(request);
  if (!lecture.ok) {
    return NextResponse.json({ error: lecture.erreur }, { status: lecture.statut });
  }

  const validation = validerCorps(abonnementMajSchema.partial(), lecture.corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }
  if (Object.keys(validation.donnees).length === 0) {
    return NextResponse.json({ error: "Aucun champ à modifier" }, { status: 400 });
  }

  const donnees = validation.donnees;
  const changementPalierOuCycle =
    "palier" in donnees || "cycleFacturation" in donnees;

  const misAJour = await db.transaction(async (tx) => {
    const [avant] = await tx
      .select()
      .from(abonnements)
      .where(eq(abonnements.id, id))
      .limit(1);
    if (!avant) return null;

    // Calcul du prorata si changement de palier ou cycle
    let prorataInfo: { montant: number; sens: string } | null = null;
    if (changementPalierOuCycle && avant.statut === "actif" && avant.dateFin) {
      const typeStructure = await obtenirTypeStructure(avant.clientId);
      if (typeStructure) {
        const entree: CalculProrataEntree = {
          palierActuel: avant.palier as Palier,
          cycleActuel: (avant.cycleFacturation ?? "mensuel") as CycleFacturation,
          palierNouveau: (donnees.palier ?? avant.palier) as Palier,
          cycleNouveau: (donnees.cycleFacturation ?? avant.cycleFacturation ?? "mensuel") as CycleFacturation,
          typeStructure,
          dateFinActuelle: new Date(avant.dateFin),
          dateCalcul: new Date(),
        };
        const prorata = calculerProrata(entree);
        if (prorata.montantTotal !== 0) {
          prorataInfo = { montant: prorata.montantTotal, sens: prorata.sens };
          // TODO: créer une écriture comptable / facture d'avoir ou de complément
          console.log(
            `[Prorata] Abonnement ${id}: ${prorata.sens} de ${Math.abs(prorata.montantTotal)} € (${prorata.joursRestants} jours restants)`,
          );
        }
      }
    }

    // Convertir dateFin (string AAAA-MM-JJ) en Date pour Drizzle (timestamp)
    const dateFinConvertie = donnees.dateFin ? new Date(donnees.dateFin) : donnees.dateFin;
    const donneesPourMaj = {
      ...donnees,
      dateFin: dateFinConvertie,
    } as { palier?: "decouverte" | "essentiel" | "pro" | "custom"; cycleFacturation?: "mensuel" | "annuel"; statut?: "essai" | "actif" | "expire" | "annule"; dateFin: Date | null | undefined; miseAJourAutomatique?: boolean; plafondTicketsSavNegocie?: number | null };

    const [maj] = await tx
      .update(abonnements)
      .set(donneesPourMaj)
      .where(eq(abonnements.id, id))
      .returning();
    if (!maj) return null;

    await consignerAudit(tx, request, {
      action: "modification",
      table: "abonnements",
      entiteId: id,
      avant,
      apres: maj,
    });

    return { ...maj, prorata: prorataInfo };
  });

  if (!misAJour) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(misAJour);
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!idSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }
  return supprimerParId(request, "abonnements", abonnements, id);
}