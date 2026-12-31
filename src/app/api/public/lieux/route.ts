import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { lieux } from "@/db/schema-metier";
import { estAutoriseParScope, obtenirJetonApiPublique } from "@/lib/autorisation";
import { verifierDebit } from "@/lib/limiteur-api-publique";
import {
  DEFAUT_CLE_API_LECTURE,
  verifierDebitCleApi,
} from "@/lib/limiteur-cles-api";

// API publique, lecture seule (D3 : pas de scope "lieux:ecriture" dans la
// liste fermée des scopes, voir src/lib/api-publique-scopes.ts).
// Rate-limit en deux couches (défense en profondeur) :
// 1. IP-based (limiteur-api-publique.ts) : protège la vérification JWT elle-même
// 2. Par clé API (limiteur-cles-api.ts) : quota partagé multi-instances par cleId
export async function GET(request: NextRequest) {
  // Couche 1 : IP-based (protège la vérification Ed25519)
  const debitIp = verifierDebit(request, "public:lieux:lecture");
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
    "lieux",
    "lecture",
    DEFAUT_CLE_API_LECTURE,
  );
  if (debitCle) return debitCle;

  // Vérification des scopes
  if (!estAutoriseParScope(jeton.scopes, "lieux", "lecture")) {
    return NextResponse.json({ error: "Scope insuffisant" }, { status: 403 });
  }

  const liste = await db.select().from(lieux);
  return NextResponse.json(liste);
}
