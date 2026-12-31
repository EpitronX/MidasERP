import { and, asc, desc, eq, gt, lt, or, type SQL } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { contacts } from "@/db/schema-metier";
import {
  analyserRequeteListe,
  encoderCurseur,
  enveloppeListe,
  filtrerChamps,
  reponseProbleme,
  verifierDroitApiV1,
} from "@/lib/api-publique-v1";
import { verifierDebitProbleme } from "@/lib/limiteur-api-publique";

// API publique versionnee v1 : contacts en lecture seule (RGPD : le scope
// "contacts:lecture" n'est accorde qu'aux integrations qui en ont besoin).
const OPTIONS = {
  trisAutorises: ["createdAt", "nom"],
  triParDefaut: "-createdAt",
  champsAutorises: [
    "id",
    "nom",
    "email",
    "telephone",
    "siret",
    "adresse",
    "tvaIntracommunautaire",
    "accepteEmails",
    "dateConsentement",
    "langue",
    "responsableId",
    "createdAt",
  ],
} as const;

export async function GET(request: NextRequest) {
  const debit = verifierDebitProbleme(request, "public:v1:contacts:lecture");
  if (debit) return debit;

  const refus = await verifierDroitApiV1(request, "contacts", "lecture");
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
        comparer(contacts.nom, curseur.valeur),
        and(
          eq(contacts.nom, curseur.valeur),
          comparer(contacts.id, curseur.id),
        ),
      );
    } else {
      const valeur = new Date(curseur.valeur);
      if (Number.isNaN(valeur.getTime())) {
        return reponseProbleme(400, "Parametre curseur invalide");
      }
      apres = or(
        comparer(contacts.createdAt, valeur),
        and(eq(contacts.createdAt, valeur), comparer(contacts.id, curseur.id)),
      );
    }
  }

  const lignes = await db
    .select()
    .from(contacts)
    .where(apres)
    .orderBy(
      tri.champ === "nom"
        ? tri.sens === "asc"
          ? asc(contacts.nom)
          : desc(contacts.nom)
        : tri.sens === "asc"
          ? asc(contacts.createdAt)
          : desc(contacts.createdAt),
      tri.sens === "asc" ? asc(contacts.id) : desc(contacts.id),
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
