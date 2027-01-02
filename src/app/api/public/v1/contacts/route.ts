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
} from "@/lib/api-publique-v1";
import { estAutoriseParScope, obtenirJetonApiPublique } from "@/lib/autorisation";
import { verifierDebitProbleme } from "@/lib/limiteur-api-publique";
import {
  DEFAUT_CLE_API_LECTURE,
  verifierDebitCleApiProbleme,
} from "@/lib/limiteur-cles-api";

// API publique versionnee v1 : contacts en lecture seule (RGPD : le scope
// "contacts:lecture" n'est accorde qu'aux integrations qui en ont besoin).
// Rate-limit en deux couches (défense en profondeur) :
// 1. IP-based (limiteur-api-publique.ts) : protège la vérification JWT elle-même
// 2. Par clé API (limiteur-cles-api.ts) : quota partagé multi-instances par cleId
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
  // Couche 1 : IP-based (protège la vérification Ed25519)
  const debitIp = verifierDebitProbleme(request, "public:v1:contacts:lecture");
  if (debitIp) return debitIp;

  // Vérification JWT + extraction cleId
  const jeton = await obtenirJetonApiPublique(request);
  if (!jeton) {
    return reponseProbleme(401, "Jeton invalide, expiré ou absent");
  }

  // Couche 2 : par clé API (quota partagé multi-instances, format RFC 7807)
  const debitCle = await verifierDebitCleApiProbleme(
    request,
    jeton.cleId ?? "inconnue",
    "contacts",
    "lecture",
    DEFAUT_CLE_API_LECTURE,
  );
  if (debitCle) return debitCle;

  // Vérification des scopes
  if (!estAutoriseParScope(jeton.scopes, "contacts", "lecture")) {
    return reponseProbleme(403, "Scope insuffisant");
  }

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
