import { type NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { abonnements, optionsAbonnement } from "@/db/schema";
import { refuserSiCleInterneInvalide } from "@/lib/cle-interne";
import { validerCorps } from "@/lib/validation";
import { QUOTA_LICENCE_VERIFIER, verifierDebitCleApi } from "@/lib/limiteur-cles-api";

// Appelé par chaque conteneur client (D13 : vérification non bloquante,
// le client doit tolérer une absence de réponse). Inclut les options
// payantes actives (ex. portfolio vitrine), pour que leur activation
// technique suive automatiquement la souscription en base, sans réglage
// manuel du conteneur.
//
// Authentification S2S (T-028 / T-048a) : appel serveur à serveur sans
// session — le proxy laisse passer ce chemin (CHEMINS_PUBLICS), la
// vérification de l'appelant revient donc à la route. On reprend le
// mécanisme en place des routes registre voisines (`/api/cles-api*`) :
// clé interne partagée `x-cle-interne`, comparée en temps constant par
// `refuserSiCleInterneInvalide` (503 si la clé n'est pas configurée,
// 401 sinon). Sans ce garde, n'importe qui connaissant un `clientId`
// interrogeait l'état contractuel d'un client tiers.
//
// Oracle fermé (T-028) : l'appelant non autorisé reçoit toujours la
// MÊME réponse (401 « Non autorisé », ou 503 si la clé n'est pas
// configurée), quelle que soit l'existence ou la validité du `clientId` :
// aucune distinction 400/404/403/200 ne sort avant la garde et aucune
// requête en base n'est émise. Les distinctions métier restent
// accessibles aux seuls appelants authentifiés : elles sont nécessaires
// au fail-closed D13 du consommateur (`registre-cache` classe tout
// non-2xx en refus → désactivation immédiate de l'option).
//
// Rate-limit partagé multi-instances via Postgres (T-024) : remplace
// l'ancien quota en mémoire (600 requêtes / minute). La clé de comptage
// est fixe (`licence:verifier`) car l'appelant est déjà authentifié par
// la clé interne partagée. Fail-open documenté : si la DB est indisponible,
// la requête passe (ne pas bloquer les conteneurs légitimes).
const schemaRequeteLicence = z.object({
  clientId: z.string().uuid("clientId invalide"),
});

// Statuts d'abonnement qui donnent effectivement droit au palier et aux
// options payantes. `expire` et `annule` ne doivent plus rien activer
// côté conteneur client (statut/dateFin sans effet sur les options →
// fail-closed).
const STATUTS_ACTIFS = new Set(["essai", "actif"]);

export async function GET(request: NextRequest) {
  // Garde S2S en tout premier : aucun renseignement (ni existence de
  // clientId) ne sort avant l'authentification.
  const refus = refuserSiCleInterneInvalide(request, "CLES_API_CLE_INTERNE");
  if (refus) return refus;

  // Quota partagé multi-instances via Postgres (600 requêtes / minute).
  // Clé fixe car l'authentification S2S précède : un appelant sans clé
  // interne valide est refusé avant sans consommer de quota.
  const refusQuota = await verifierDebitCleApi(
    request,
    "systeme", // cleId fixe pour la vérification de licence (S2S)
    "licence",
    "verifier",
    QUOTA_LICENCE_VERIFIER,
  );
  if (refusQuota) return refusQuota;

  const clientIdBrut = request.nextUrl.searchParams.get("clientId");
  if (!clientIdBrut) {
    return NextResponse.json({ error: "clientId manquant" }, { status: 400 });
  }
  const validation = validerCorps(schemaRequeteLicence, {
    clientId: clientIdBrut,
  });
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }
  const clientId = validation.donnees.clientId;

  try {
    const [abonnement] = await db
      .select()
      .from(abonnements)
      .where(eq(abonnements.clientId, clientId))
      .limit(1);

    if (!abonnement) {
      // Convention `{ error }` ; l'oracle d'existence est sans effet hors
      // appel authentifié (cf. garde S2S ci-dessus).
      return NextResponse.json(
        { error: "Abonnement introuvable" },
        { status: 404 },
      );
    }

    // Fail-closed : un abonnement expiré, annulé ou dont la date de fin est
    // passée ne doit plus activer palier ni options payantes (le conteneur
    // client classe tout non-2xx en refus → désactivation immédiate).
    const dateFinDepassee =
      abonnement.dateFin !== null && abonnement.dateFin.getTime() < Date.now();
    if (!STATUTS_ACTIFS.has(abonnement.statut) || dateFinDepassee) {
      return NextResponse.json(
        {
          error: "Licence inactive ou expirée",
          statut: abonnement.statut,
          dateFin: abonnement.dateFin,
        },
        { status: 403 },
      );
    }

    const options = await db
      .select({ option: optionsAbonnement.option })
      .from(optionsAbonnement)
      .where(
        and(
          eq(optionsAbonnement.clientId, clientId),
          eq(optionsAbonnement.actif, true),
        ),
      );

    return NextResponse.json({
      statut: abonnement.statut,
      palier: abonnement.palier,
      dateFin: abonnement.dateFin,
      options: options.map((ligne) => ligne.option),
    });
  } catch {
    // D13 : jamais de stack ni de 500 HTML. Un 503 JSON signale une
    // indisponibilité transitoire (à distinguer d'un refus 4xx) : le
    // consommateur (registre-cache) bascule alors sur son repli borné
    // plutôt que de couper la licence pour une panne de base.
    return NextResponse.json(
      { error: "Service indisponible, réessayez plus tard." },
      { status: 503 },
    );
  }
}
