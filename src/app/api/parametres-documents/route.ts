import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { parametresDocuments } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { chiffrerIBAN, dechiffrerIBAN } from "@/lib/chiffrement";
import { parametresDocumentsSchema, validerCorps } from "@/lib/validation";

// L'IBAN est chiffré au repos (AES-256-GCM, CHIFFREMENT_CLE) : déchiffré
// uniquement ici, pour l'administrateur qui configure les documents émis.
export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "parametresDocuments", "lecture");
  if (refus) return refus;

  const [ligne] = await db.select().from(parametresDocuments).limit(1);
  if (!ligne) return NextResponse.json(null);

  let iban: string | null = null;
  if (ligne.iban) {
    try {
      iban = await dechiffrerIBAN(ligne.iban);
    } catch {
      iban = null;
    }
  }

  return NextResponse.json({ ...ligne, iban });
}

export async function PUT(request: NextRequest) {
  const refus = verifierDroit(request, "parametresDocuments", "ecriture");
  if (refus) return refus;

  const validation = validerCorps(parametresDocumentsSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }
  const d = validation.donnees;

  const [existante] = await db.select().from(parametresDocuments).limit(1);

  // Un compteur verrouillé (déjà des documents émis dans l'année) ne peut
  // plus être reculé ni dévérouillé depuis cet écran : seule une avance
  // (correction d'un saut de numérotation) reste possible.
  if (existante?.compteurFactureVerrouille && d.compteurFactureValeur !== undefined) {
    if (
      d.compteurFactureValeur < existante.compteurFactureValeur ||
      d.compteurFactureVerrouille === false
    ) {
      return NextResponse.json(
        { error: "Le compteur de factures est verrouillé : impossible de le reculer ou de le déverrouiller." },
        { status: 409 },
      );
    }
  }
  if (existante?.compteurCerfaVerrouille && d.compteurCerfaValeur !== undefined) {
    if (
      d.compteurCerfaValeur < existante.compteurCerfaValeur ||
      d.compteurCerfaVerrouille === false
    ) {
      return NextResponse.json(
        { error: "Le compteur Cerfa est verrouillé : impossible de le reculer ou de le déverrouiller." },
        { status: 409 },
      );
    }
  }

  let ibanChiffre: string | null;
  try {
    ibanChiffre = d.iban ? await chiffrerIBAN(d.iban) : null;
  } catch (erreur) {
    return NextResponse.json(
      { error: erreur instanceof Error ? erreur.message : "IBAN invalide." },
      { status: 400 },
    );
  }

  const valeurs = {
    logoUrl: d.logoUrl || null,
    couleurAccent: d.couleurAccent || null,
    iban: ibanChiffre,
    mentionsLegales: d.mentionsLegales || null,
    prefixeFacture: d.prefixeFacture ?? existante?.prefixeFacture ?? "FAC",
    compteurFactureAnnee: d.compteurFactureAnnee ?? existante?.compteurFactureAnnee ?? null,
    compteurFactureValeur: d.compteurFactureValeur ?? existante?.compteurFactureValeur ?? 0,
    compteurFactureVerrouille:
      d.compteurFactureVerrouille ?? existante?.compteurFactureVerrouille ?? false,
    prefixeCerfa: d.prefixeCerfa ?? existante?.prefixeCerfa ?? "CERFA",
    compteurCerfaAnnee: d.compteurCerfaAnnee ?? existante?.compteurCerfaAnnee ?? null,
    compteurCerfaValeur: d.compteurCerfaValeur ?? existante?.compteurCerfaValeur ?? 0,
    compteurCerfaVerrouille:
      d.compteurCerfaVerrouille ?? existante?.compteurCerfaVerrouille ?? false,
    updatedAt: new Date(),
  };

  const [sauvegardee] = existante
    ? await db
        .update(parametresDocuments)
        .set(valeurs)
        .where(eq(parametresDocuments.id, existante.id))
        .returning()
    : await db.insert(parametresDocuments).values(valeurs).returning();

  return NextResponse.json({ ...sauvegardee, iban: d.iban || null });
}
