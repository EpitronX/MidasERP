import { NextRequest, NextResponse } from "next/server";
import type { z } from "zod";
import { db } from "@/db";
import {
  adherents,
  contacts,
  importsSoldeOuverture,
  materiel,
  mouvements,
} from "@/db/schema-metier";
import { obtenirSession, verifierDroit } from "@/lib/autorisation";
import {
  importSoldeContactSchema,
  importSoldeMaterielSchema,
  importSoldeOuvertureRequestSchema,
  importSoldeTresorerieSchema,
  lireCorps,
  validerCorps,
} from "@/lib/validation";

// Reprise de données (Setup Wizard, D1) : import de soldes d'ouverture pour
// trois types de données (clients → contacts/adhérents, stocks → matériel,
// comptabilité → un mouvement de trésorerie initial par ligne). Toujours en
// deux temps : un aperçu (dryRun: true, aucune écriture, juste la
// validation ligne par ligne) puis, si l'utilisateur confirme, l'import
// réel (dryRun: false) dans une transaction unique. Additif et
// ré-exécutable : jamais de suppression, chaque ligne importée est tracée
// (colonne origineImportId) via une ligne dans imports_solde_ouverture.
export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "importsSoldeOuverture", "ecriture");
  if (refus) return refus;
  const session = obtenirSession(request)!;

  const lecture = await lireCorps(request);
  if (!lecture.ok) {
    return NextResponse.json({ error: lecture.erreur }, { status: lecture.statut });
  }
  const validationRequete = validerCorps(
    importSoldeOuvertureRequestSchema,
    lecture.corps,
  );
  if (!validationRequete.succes) {
    return NextResponse.json({ error: validationRequete.erreur }, { status: 400 });
  }
  const { type, dryRun, lignes } = validationRequete.donnees;

  function validerLigne(ligne: unknown) {
    if (type === "contacts") return validerCorps(importSoldeContactSchema, ligne);
    if (type === "materiel") return validerCorps(importSoldeMaterielSchema, ligne);
    return validerCorps(importSoldeTresorerieSchema, ligne);
  }

  const resultats = lignes.map((ligne, index) => {
    const validation = validerLigne(ligne);
    return validation.succes
      ? { index, valide: true as const, donnees: validation.donnees }
      : { index, valide: false as const, erreur: validation.erreur };
  });

  const valides = resultats.filter((r) => r.valide) as Extract<
    (typeof resultats)[number],
    { valide: true }
  >[];
  const erreurs = resultats.filter((r) => !r.valide);

  if (dryRun) {
    return NextResponse.json({
      apercu: true,
      nombreLignes: lignes.length,
      nombreValides: valides.length,
      nombreErreurs: erreurs.length,
      erreurs,
    });
  }

  if (valides.length === 0) {
    return NextResponse.json(
      { error: "Aucune ligne valide à importer", erreurs },
      { status: 400 },
    );
  }

  const importId = await db.transaction(async (tx) => {
    const [lot] = await tx
      .insert(importsSoldeOuverture)
      .values({
        type,
        nombreLignes: valides.length,
        nombreErreurs: erreurs.length,
        effectueParId: session.userId,
      })
      .returning();

    for (const { donnees } of valides) {
      if (type === "contacts") {
        const d = donnees as z.infer<typeof importSoldeContactSchema>;
        const [contact] = await tx
          .insert(contacts)
          .values({
            nom: d.nom,
            email: d.email || null,
            telephone: d.telephone || null,
            origineImportId: lot.id,
          })
          .returning();
        if (d.estAdherent) {
          await tx.insert(adherents).values({
            contactId: contact.id,
            dateAdhesion: d.dateAdhesion || new Date().toISOString().slice(0, 10),
          });
        }
      } else if (type === "materiel") {
        const d = donnees as z.infer<typeof importSoldeMaterielSchema>;
        await tx.insert(materiel).values({
          nom: d.nom,
          etat: d.etat || null,
          localisation: d.localisation || null,
          origineImportId: lot.id,
        });
      } else {
        const d = donnees as z.infer<typeof importSoldeTresorerieSchema>;
        await tx.insert(mouvements).values({
          date: d.date,
          poste: d.libelle || "Solde d'ouverture",
          sens: d.montant >= 0 ? "recette" : "depense",
          montant: Math.abs(d.montant).toString(),
          origineImportId: lot.id,
        });
      }
    }

    return lot.id;
  });

  return NextResponse.json({
    apercu: false,
    importId,
    nombreImportees: valides.length,
    nombreErreurs: erreurs.length,
    erreurs,
  });
}
