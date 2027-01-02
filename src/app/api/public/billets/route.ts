import { desc } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { billets } from "@/db/schema-metier";
import { estAutoriseParScope, obtenirJetonApiPublique } from "@/lib/autorisation";
import { verifierDebit, lireCorpsJson } from "@/lib/limiteur-api-publique";
import {
  DEFAUT_CLE_API_ECRITURE,
  DEFAUT_CLE_API_LECTURE,
  verifierDebitCleApi,
} from "@/lib/limiteur-cles-api";
import { billetSchema, validerCorps } from "@/lib/validation";
import { declencherWebhook } from "@/lib/webhooks";

// Rate-limit en deux couches (défense en profondeur) :
// 1. IP-based (limiteur-api-publique.ts) : protège la vérification JWT elle-même
// 2. Par clé API (limiteur-cles-api.ts) : quota partagé multi-instances par cleId
export async function GET(request: NextRequest) {
  // Couche 1 : IP-based (protège la vérification Ed25519)
  const debitIp = verifierDebit(request, "public:billets:lecture");
  if (debitIp) return debitIp;

  // Vérification JWT + extraction cleId
  const jeton = await obtenirJetonApiPublique(request);
  if (!jeton) {
    return NextResponse.json(
      { error: "Jeton invalide, expiré ou absent" },
      { status: 401 },
    );
  }

  // Couche 2 : par clé API (quota partagé multi-instances)
  const debitCle = await verifierDebitCleApi(
    request,
    jeton.cleId ?? "inconnue",
    "billets",
    "lecture",
    DEFAUT_CLE_API_LECTURE,
  );
  if (debitCle) return debitCle;

  // Vérification des scopes
  if (!estAutoriseParScope(jeton.scopes, "billets", "lecture")) {
    return NextResponse.json({ error: "Scope insuffisant" }, { status: 403 });
  }

  const liste = await db
    .select()
    .from(billets)
    .orderBy(desc(billets.dateAchat));

  return NextResponse.json(liste);
}

export async function POST(request: NextRequest) {
  // Couche 1 : IP-based (protège la vérification Ed25519)
  const debitIp = verifierDebit(request, "public:billets:ecriture");
  if (debitIp) return debitIp;

  // Vérification JWT + extraction cleId
  const jeton = await obtenirJetonApiPublique(request);
  if (!jeton) {
    return NextResponse.json(
      { error: "Jeton invalide, expiré ou absent" },
      { status: 401 },
    );
  }

  // Couche 2 : par clé API (quota partagé multi-instances)
  const debitCle = await verifierDebitCleApi(
    request,
    jeton.cleId ?? "inconnue",
    "billets",
    "ecriture",
    DEFAUT_CLE_API_ECRITURE,
  );
  if (debitCle) return debitCle;

  // Vérification des scopes
  if (!estAutoriseParScope(jeton.scopes, "billets", "ecriture")) {
    return NextResponse.json({ error: "Scope insuffisant" }, { status: 403 });
  }

  const lecture = await lireCorpsJson(request);
  if (!lecture.ok) {
    return NextResponse.json(
      { error: lecture.message },
      { status: lecture.statut },
    );
  }

  const validation = validerCorps(billetSchema, lecture.corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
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
