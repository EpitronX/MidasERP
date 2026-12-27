import { NextRequest, NextResponse } from "next/server";
import { contacts } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { contactSchema } from "@/lib/validation";
import { parserCsv, validerLignesCsv } from "@/lib/csv";
import { creerAvecAudit } from "@/lib/ecriture-auditee";
import { enregistrerConsentementEmail } from "@/lib/consentement-email";

type LigneContact = {
  nom: string;
  email: string | undefined;
  telephone: string | undefined;
  accepteEmails: boolean;
};

/**
 * Import CSV des contacts (entêtes attendues : nom, email, telephone,
 * accepteEmails). Deux passes :
 * - sans ?confirmer=1 : validation seule, renvoie le rapport (lignes
 *   valides comptées, erreurs ligne par ligne) sans rien écrire ;
 * - avec ?confirmer=1 : insère les lignes valides, chacune auditée.
 * Les lignes en erreur ne bloquent jamais les autres : le rapport les
 * liste, à corriger et réimporter séparément si besoin.
 */
export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "contacts", "ecriture");
  if (refus) return refus;

  const texte = await request.text();
  if (!texte.trim()) {
    return NextResponse.json({ error: "Fichier CSV vide" }, { status: 400 });
  }

  const rapport = validerLignesCsv<LigneContact>(
    parserCsv(texte),
    (ligne) => {
      const validation = contactSchema.safeParse({
        nom: ligne.nom,
        email: ligne.email || null,
        telephone: ligne.telephone || null,
        accepteEmails: ["oui", "true", "1"].includes(
          ligne.accepteemails?.toLowerCase() ?? "",
        ),
      });

      if (!validation.success) {
        return {
          objet: null,
          erreur: validation.error.issues
            .map((i) => `${i.path.join(".")}: ${i.message}`)
            .join(" ; "),
        };
      }

      return {
        objet: {
          nom: validation.data.nom,
          email: validation.data.email || undefined,
          telephone: validation.data.telephone ?? undefined,
          accepteEmails: validation.data.accepteEmails ?? false,
        },
        erreur: null,
      };
    },
  );

  const confirmer = request.nextUrl.searchParams.get("confirmer") === "1";
  if (!confirmer) {
    return NextResponse.json({ apercu: true, ...rapport });
  }

  let inseres = 0;
  for (const donnees of rapport.valides) {
    const cree = await creerAvecAudit(request, contacts, "contacts", {
      nom: donnees.nom,
      email: donnees.email ?? null,
      telephone: donnees.telephone ?? null,
      accepteEmails: donnees.accepteEmails,
    });
    await enregistrerConsentementEmail(cree.id, donnees.accepteEmails);
    inseres += 1;
  }

  return NextResponse.json({
    apercu: false,
    totalLignes: rapport.totalLignes,
    inseres,
    erreurs: rapport.erreurs,
  });
}
