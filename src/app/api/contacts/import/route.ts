import { type NextRequest, NextResponse } from "next/server";
import { contacts } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { enregistrerConsentementEmail } from "@/lib/consentement-email";
import { parserCsv, validerLignesCsv } from "@/lib/csv";
import { creerAvecAudit } from "@/lib/ecriture-auditee";
import { contactSchema } from "@/lib/validation";

type LigneContact = {
  nom: string;
  email: string | undefined;
  telephone: string | undefined;
  accepteEmails: boolean;
};

const TAILLE_MAX_OCTETS = 5 * 1024 * 1024;
const MAX_LIGNES = 1000;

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

  const contentLength = request.headers.get("content-length");
  if (contentLength && Number(contentLength) > TAILLE_MAX_OCTETS) {
    return NextResponse.json(
      {
        error: `Fichier trop volumineux (${TAILLE_MAX_OCTETS / (1024 * 1024)} Mo maximum)`,
      },
      { status: 413 },
    );
  }

  const texte = await request.text();
  if (new TextEncoder().encode(texte).byteLength > TAILLE_MAX_OCTETS) {
    return NextResponse.json(
      {
        error: `Fichier trop volumineux (${TAILLE_MAX_OCTETS / (1024 * 1024)} Mo maximum)`,
      },
      { status: 413 },
    );
  }
  if (!texte.trim()) {
    return NextResponse.json({ error: "Fichier CSV vide" }, { status: 400 });
  }

  const lignes = parserCsv(texte);
  if (lignes.length - 1 > MAX_LIGNES) {
    return NextResponse.json(
      { error: `Import limité à ${MAX_LIGNES} lignes` },
      { status: 400 },
    );
  }
  const rapport = validerLignesCsv<LigneContact>(lignes, (ligne) => {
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
  });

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
