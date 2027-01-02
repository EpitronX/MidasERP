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
} from "@/lib/api-publique-v1";
import { estAutoriseParScope, obtenirJetonApiPublique } from "@/lib/autorisation";
import { lireCorpsJson, verifierDebitProbleme } from "@/lib/limiteur-api-publique";
import {
  DEFAUT_CLE_API_ECRITURE,
  DEFAUT_CLE_API_LECTURE,
  verifierDebitCleApiProbleme,
} from "@/lib/limiteur-cles-api";
import { evenementSchema, validerCorps } from "@/lib/validation";
import { declencherWebhook } from "@/lib/webhooks";

// API publique versionnee v1 (Phase 1, P1.10) : reprend le perimetre de
// /api/public/evenements (memes schemas, meme table) avec pagination par
// curseur, tri et selection de champs sur GET, et erreurs RFC 7807.
// Rate-limit en deux couches (défense en profondeur) :
// 1. IP-based (limiteur-api-publique.ts) : protège la vérification JWT elle-même
// 2. Par clé API (limiteur-cles-api.ts) : quota partagé multi-instances par cleId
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
  // Couche 1 : IP-based (protège la vérification Ed25519)
  const debitIp = verifierDebitProbleme(request, "public:v1:evenements:lecture");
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
    "evenements",
    "lecture",
    DEFAUT_CLE_API_LECTURE,
  );
  if (debitCle) return debitCle;

  // Vérification des scopes
  if (!estAutoriseParScope(jeton.scopes, "evenements", "lecture")) {
    return reponseProbleme(403, "Scope insuffisant");
  }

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
  // Couche 1 : IP-based (protège la vérification Ed25519)
  const debitIp = verifierDebitProbleme(
    request,
    "public:evenements:ecriture",
    // DEFAUT_ECRITURE from limiteur-api-publique is compatible (same values)
    { maxRequetes: 30, fenetreMs: 60_000 },
  );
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
    "evenements",
    "ecriture",
    DEFAUT_CLE_API_ECRITURE,
  );
  if (debitCle) return debitCle;

  // Vérification des scopes
  if (!estAutoriseParScope(jeton.scopes, "evenements", "ecriture")) {
    return reponseProbleme(403, "Scope insuffisant");
  }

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
