import { and, asc, desc, eq, gt, lt, or, type SQL } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { lieux } from "@/db/schema-metier";
import {
  analyserRequeteListe,
  encoderCurseur,
  enveloppeListe,
  filtrerChamps,
  reponseProbleme,
  verifierDroitApiV1,
} from "@/lib/api-publique-v1";
import { verifierDebitProbleme } from "@/lib/limiteur-api-publique";

// API publique versionnee v1 : lieux en lecture seule.
const OPTIONS = {
  trisAutorises: ["nom", "createdAt"],
  triParDefaut: "nom",
  champsAutorises: [
    "id",
    "nom",
    "adresse",
    "ville",
    "capacite",
    "contact",
    "createdAt",
  ],
} as const;

export async function GET(request: NextRequest) {
  const debit = verifierDebitProbleme(request, "public:v1:lieux:lecture");
  if (debit) return debit;

  const refus = await verifierDroitApiV1(request, "lieux", "lecture");
  if (refus) return refus;

  const requete = analyserRequeteListe(request.nextUrl.searchParams, OPTIONS);
  if (!requete.ok)
    return reponseProbleme(requete.statut, requete.titre, requete.detail);

  const { tri, curseur, limite, champs } = requete;
  const comparer = tri.sens === "asc" ? gt : lt;

  let apres: SQL | undefined;
  if (curseur) {
    if (tri.champ === "nom") {
      apres = or(
        comparer(lieux.nom, curseur.valeur),
        and(eq(lieux.nom, curseur.valeur), comparer(lieux.id, curseur.id)),
      );
    } else {
      const valeur = new Date(curseur.valeur);
      if (Number.isNaN(valeur.getTime())) {
        return reponseProbleme(400, "Parametre curseur invalide");
      }
      apres = or(
        comparer(lieux.createdAt, valeur),
        and(eq(lieux.createdAt, valeur), comparer(lieux.id, curseur.id)),
      );
    }
  }

  const lignes = await db
    .select()
    .from(lieux)
    .where(apres)
    .orderBy(
      tri.champ === "nom"
        ? tri.sens === "asc"
          ? asc(lieux.nom)
          : desc(lieux.nom)
        : tri.sens === "asc"
          ? asc(lieux.createdAt)
          : desc(lieux.createdAt),
      tri.sens === "asc" ? asc(lieux.id) : desc(lieux.id),
    )
    .limit(limite + 1);

  const aSuivant = lignes.length > limite;
  const page = aSuivant ? lignes.slice(0, limite) : lignes;
  const derniere = page.at(-1);
  const curseurSuivant =
    aSuivant && derniere
      ? encoderCurseur({
          valeur:
            tri.champ === "nom"
              ? derniere.nom
              : derniere.createdAt.toISOString(),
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
