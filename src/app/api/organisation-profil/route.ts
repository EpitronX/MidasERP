import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { organisationProfil } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { organisationProfilSchema, validerCorps } from "@/lib/validation";

// Table à une seule ligne : on la crée si elle n'existe pas encore,
// sinon on la met à jour (voir vitrine-informations pour le même principe).
export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "organisationProfil", "lecture");
  if (refus) return refus;

  const [ligne] = await db.select().from(organisationProfil).limit(1);
  return NextResponse.json(ligne ?? null);
}

export async function PUT(request: NextRequest) {
  const refus = verifierDroit(request, "organisationProfil", "ecriture");
  if (refus) return refus;

  const validation = validerCorps(organisationProfilSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }
  const d = validation.donnees;

  const [existante] = await db.select().from(organisationProfil).limit(1);

  const valeurs = {
    profil: d.profil,
    raisonSociale: d.raisonSociale || null,
    siret: d.siret || null,
    siren: d.siren || null,
    rna: d.rna || null,
    adresse: d.adresse || null,
    tvaIntracommunautaire: d.tvaIntracommunautaire || null,
    franchiseTva: d.franchiseTva ?? true,
    tauxUrssaf:
      d.tauxUrssaf === null || d.tauxUrssaf === undefined || d.tauxUrssaf === ""
        ? null
        : String(d.tauxUrssaf),
    eligibiliteCerfa: d.eligibiliteCerfa ?? false,
    exerciceDebut: d.exerciceDebut || null,
    exerciceFin: d.exerciceFin || null,
    tvaMultiTaux: d.tvaMultiTaux ?? false,
    tvaExigibiliteEncaissement: d.tvaExigibiliteEncaissement ?? false,
    updatedAt: new Date(),
  };

  const [sauvegardee] = existante
    ? await db
        .update(organisationProfil)
        .set(valeurs)
        .where(eq(organisationProfil.id, existante.id))
        .returning()
    : await db.insert(organisationProfil).values(valeurs).returning();

  return NextResponse.json(sauvegardee);
}
