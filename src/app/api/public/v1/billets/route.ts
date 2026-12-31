import { and, asc, desc, eq, gt, lt, or, type SQL } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { billets } from "@/db/schema-metier";
import {
  analyserRequeteListe,
  encoderCurseur,
  enveloppeListe,
  filtrerChamps,
  reponseProbleme,
  verifierDroitApiV1,
} from "@/lib/api-publique-v1";
import {
  DEFAUT_ECRITURE,
  lireCorpsJson,
  verifierDebitProbleme,
} from "@/lib/limiteur-api-publique";
import { billetSchema, validerCorps } from "@/lib/validation";
import { declencherWebhook } from "@/lib/webhooks";

// API publique versionnee v1 : billets (lecture paginee par curseur, ecriture).
const OPTIONS = {
  trisAutorises: ["dateAchat"],
  triParDefaut: "-dateAchat",
  champsAutorises: [
    "id",
    "evenementId",
    "contactId",
    "prix",
    "dateAchat",
    "source",
    "scanneLe",
    "scannePar",
  ],
} as const;

export async function GET(request: NextRequest) {
  const debit = verifierDebitProbleme(request, "public:v1:billets:lecture");
  if (debit) return debit;

  const refus = await verifierDroitApiV1(request, "billets", "lecture");
  if (refus) return refus;

  const requete = analyserRequeteListe(request.nextUrl.searchParams, OPTIONS);
  if (!requete.ok)
    return reponseProbleme(requete.statut, requete.titre, requete.detail);

  const { tri, curseur, limite, champs } = requete;
  const comparer = tri.sens === "asc" ? gt : lt;

  let apres: SQL | undefined;
  if (curseur) {
    const valeur = new Date(curseur.valeur);
    if (Number.isNaN(valeur.getTime())) {
      return reponseProbleme(400, "Parametre curseur invalide");
    }
    apres = or(
      comparer(billets.dateAchat, valeur),
      and(eq(billets.dateAchat, valeur), comparer(billets.id, curseur.id)),
    );
  }

  const lignes = await db
    .select()
    .from(billets)
    .where(apres)
    .orderBy(
      tri.sens === "asc" ? asc(billets.dateAchat) : desc(billets.dateAchat),
      tri.sens === "asc" ? asc(billets.id) : desc(billets.id),
    )
    .limit(limite + 1);

  const aSuivant = lignes.length > limite;
  const page = aSuivant ? lignes.slice(0, limite) : lignes;
  const derniere = page.at(-1);
  const curseurSuivant =
    aSuivant && derniere
      ? encoderCurseur({
          valeur: derniere.dateAchat.toISOString(),
          id: derniere.id,
        })
      : null;

  return NextResponse.json(
    enveloppeListe(
      page.map((ligne) => filtrerChamps({ ...ligne }, champs)),
      curseurSuivant,
    ),
  );
}

export async function POST(request: NextRequest) {
  const debit = verifierDebitProbleme(
    request,
    "public:billets:ecriture",
    DEFAUT_ECRITURE,
  );
  if (debit) return debit;

  const refus = await verifierDroitApiV1(request, "billets", "ecriture");
  if (refus) return refus;

  const lecture = await lireCorpsJson(request);
  if (!lecture.ok) {
    return reponseProbleme(lecture.statut, lecture.message);
  }
  const corps = lecture.corps;

  const validation = validerCorps(billetSchema, corps);
  if (!validation.succes) {
    return reponseProbleme(400, "Corps invalide", validation.erreur);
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

  await declencherWebhook("billets.cree", cree);

  return NextResponse.json(cree, { status: 201 });
}
