import { type NextRequest, NextResponse } from "next/server";
import { verifierDroit } from "@/lib/autorisation";
import { validerCorps, creerEcritureProrataSchema } from "@/lib/validation";
import { creerEcritureProrata } from "@/lib/ledger";
import { avecIdempotence } from "@/lib/idempotence";

async function postEcritureProrata(request: NextRequest) {
  const refus = verifierDroit(request, "ecrituresComptables", "ecriture");
  if (refus) return refus;

  const validation = validerCorps(creerEcritureProrataSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const donnees = validation.donnees;
  // `mode` et `modeProrata` sont deux noms possibles pour la même valeur.
  const mode = donnees.mode ?? donnees.modeProrata;
  if (!mode) {
    return NextResponse.json({ error: "mode ou modeProrata requis" }, { status: 400 });
  }

  try {
    const ids = await creerEcritureProrata({
      montantTotal: donnees.montantTotal,
      dateDebut: donnees.dateDebut,
      dateFin: donnees.dateFin,
      mode,
      compteDebitId: donnees.compteDebitId,
      compteCreditId: donnees.compteCreditId,
      reference: donnees.reference,
      libelle: donnees.libelle,
      journal: donnees.journal,
      origineType: donnees.origineType,
      origineId: donnees.origineId,
    });
    return NextResponse.json({ ids }, { status: 201 });
  } catch (erreur) {
    return NextResponse.json({ error: (erreur as Error).message }, { status: 400 });
  }
}

export const POST = avecIdempotence(postEcritureProrata, { requis: true });
