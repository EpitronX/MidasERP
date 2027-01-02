import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { contacts } from "@/db/schema-metier";
import { estAutoriseParScope, obtenirJetonApiPublique } from "@/lib/autorisation";
import { verifierDebit } from "@/lib/limiteur-api-publique";
import {
  DEFAUT_CLE_API_LECTURE,
  verifierDebitCleApi,
} from "@/lib/limiteur-cles-api";

// API publique, lecture seule : nom, e-mail, téléphone sont des données
// personnelles (RGPD). Le scope "contacts:lecture" n'est à accorder qu'à
// une intégration qui en a réellement besoin (voir l'écran de gestion des
// clés). Aucune écriture externe sur cette table dans cette première
// version (D3).
// Rate-limit en deux couches (défense en profondeur) :
// 1. IP-based (limiteur-api-publique.ts) : protège la vérification JWT elle-même
// 2. Par clé API (limiteur-cles-api.ts) : quota partagé multi-instances par cleId
export async function GET(request: NextRequest) {
  // Couche 1 : IP-based (protège la vérification Ed25519)
  const debitIp = verifierDebit(request, "public:contacts:lecture");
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
    "contacts",
    "lecture",
    DEFAUT_CLE_API_LECTURE,
  );
  if (debitCle) return debitCle;

  // Vérification des scopes
  if (!estAutoriseParScope(jeton.scopes, "contacts", "lecture")) {
    return NextResponse.json({ error: "Scope insuffisant" }, { status: 403 });
  }

  const liste = await db.select().from(contacts);
  return NextResponse.json(liste);
}
