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
} from "@/lib/api-publique-v1";
import { estAutoriseParScope, obtenirJetonApiPublique } from "@/lib/autorisation";
import { lireCorpsJson, verifierDebitProbleme } from "@/lib/limiteur-api-publique";
import {
  DEFAUT_CLE_API_ECRITURE,
  DEFAUT_CLE_API_LECTURE,
  verifierDebitCleApiProbleme,
} from "@/lib/limiteur-cles-api";
import { billetSchema, validerCorps } from "@/lib/validation";
import { declencherWebhook } from "@/lib/webhooks";

// API publique versionnee v1 : billets (lecture paginee par curseur, ecriture).
// Rate-limit en deux couches (défense en profondeur) :
// 1. IP-based (limiteur-api-publique.ts) : protège la vérification JWT elle-même
// 2. Par clé API (limiteur-cles-api.ts) : quota partagé multi-instances par cleId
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
  // Couche 1 : IP-based (protège la vérification Ed25519)
  const debitIp = verifierDebitProbleme(request, "public:v1:billets:lecture");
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
    "billets",
    "lecture",
    DEFAUT_CLE_API_LECTURE,
  );
  if (debitCle) return debitCle;

  // Vérification des scopes
  if (!estAutoriseParScope(jeton.scopes, "billets", "lecture")) {
    return reponseProbleme(403, "Scope insuffisant");
  }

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
  // Couche 1 : IP-based (protège la vérification Ed25519)
  const debitIp = verifierDebitProbleme(
    request,
    "public:billets:ecriture",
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
    "billets",
    "ecriture",
    DEFAUT_CLE_API_ECRITURE,
  );
  if (debitCle) return debitCle;

  // Vérification des scopes
  if (!estAutoriseParScope(jeton.scopes, "billets", "ecriture")) {
    return reponseProbleme(403, "Scope insuffisant");
  }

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
