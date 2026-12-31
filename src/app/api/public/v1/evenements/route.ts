import { and, asc, desc, eq, gt, lt, or, type SQL } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { evenements } from "@/db/schema-metier";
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
import { evenementSchema, validerCorps } from "@/lib/validation";
import { declencherWebhook } from "@/lib/webhooks";

// API publique versionnee v1 (Phase 1, P1.10) : reprend le perimetre de
// /api/public/evenements (memes schemas, meme table) avec pagination par
// curseur, tri et selection de champs sur GET, et erreurs RFC 7807.
const OPTIONS = {
  trisAutorises: ["date", "nom"],
  triParDefaut: "-date",
  champsAutorises: [
    "id",
    "nom",
    "date",
    "lieuId",
    "statut",
    "archive",
    "responsableId",
    "createdAt",
    "communicationLancee",
    "communicationForcee",
  ],
} as const;

export async function GET(request: NextRequest) {
  const debit = verifierDebitProbleme(request, "public:v1:evenements:lecture");
  if (debit) return debit;

  const refus = await verifierDroitApiV1(request, "evenements", "lecture");
  if (refus) return refus;

  const requete = analyserRequeteListe(request.nextUrl.searchParams, OPTIONS);
  if (!requete.ok)
    return reponseProbleme(requete.statut, requete.titre, requete.detail);

  const { tri, curseur, limite, champs } = requete;
  const colonne = tri.champ === "nom" ? evenements.nom : evenements.date;
  const comparer = tri.sens === "asc" ? gt : lt;

  let apres: SQL | undefined;
  if (curseur) {
    apres = or(
      comparer(colonne, curseur.valeur),
      and(eq(colonne, curseur.valeur), comparer(evenements.id, curseur.id)),
    );
  }

  const lignes = await db
    .select()
    .from(evenements)
    .where(apres)
    .orderBy(
      tri.sens === "asc" ? asc(colonne) : desc(colonne),
      tri.sens === "asc" ? asc(evenements.id) : desc(evenements.id),
    )
    .limit(limite + 1);

  const aSuivant = lignes.length > limite;
  const page = aSuivant ? lignes.slice(0, limite) : lignes;
  const derniere = page.at(-1);
  const curseurSuivant =
    aSuivant && derniere
      ? encoderCurseur({
          valeur: tri.champ === "nom" ? derniere.nom : derniere.date,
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
    "public:evenements:ecriture",
    DEFAUT_ECRITURE,
  );
  if (debit) return debit;

  const refus = await verifierDroitApiV1(request, "evenements", "ecriture");
  if (refus) return refus;

  const lecture = await lireCorpsJson(request);
  if (!lecture.ok) {
    return reponseProbleme(lecture.statut, lecture.message);
  }
  const corps = lecture.corps;

  const validation = validerCorps(evenementSchema, corps);
  if (!validation.succes) {
    return reponseProbleme(400, "Corps invalide", validation.erreur);
  }

  const [cree] = await db
    .insert(evenements)
    .values({
      nom: validation.donnees.nom,
      date: validation.donnees.date,
      lieuId: validation.donnees.lieuId ?? null,
      responsableId: validation.donnees.responsableId ?? null,
    })
    .returning();

  await declencherWebhook("evenements.cree", cree);

  return NextResponse.json(cree, { status: 201 });
}
