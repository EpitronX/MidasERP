import { type NextRequest, NextResponse } from "next/server";
import { verifierJetonSession } from "@/lib/auth";
import { verifierRbacCentralise } from "@/lib/rbac-middleware";

// Routes accessibles sans session valide. La déconnexion doit rester
// joignable même si le jeton est déjà expiré ou invalide, pour que le
// cookie périmé soit bien supprimé côté client.
const CHEMINS_PUBLICS = [
  "/login",
  "/api/auth/login",
  "/api/auth/logout",
  // Sonde de sante (Docker healthcheck, supervision externe), sans session.
  "/api/health",
  // Documentation interactive de l'API publique (page statique Scalar).
  "/api/docs",
  "/api/licence/verifier",
  // Appels serveur à serveur, authentifiés par clé partagée plutôt que par
  // session utilisateur (cf. la route elle-même).
  "/api/brevo/reserver-envoi",
  // Appelé par Stripe, authentifié par signature (cf. la route elle-même).
  "/api/stripe/webhook",
  // Appelé par Universign, authentifié par signature JWS (cf. la route
  // elle-même).
  "/api/webhooks/universign",
  // Dispatch des webhooks sortants, appelé par un cron externe et authentifié
  // par le secret partagé WEBHOOKS_DISPATCH_SECRET (cf. la route elle-même).
  "/api/webhooks/dispatch",
  // Vitrine publique : visible sans connexion par les visiteurs extérieurs.
  "/vitrine",
  // Photos uploadées pour les pages publiques : doivent rester visibles
  // sans connexion, au même titre que la vitrine elle-même.
  "/uploads",
  // Encadré intégrable en iframe sur le site existant d'un client.
  "/widget",
  // Pages légales (RGPD) : doivent rester lisibles sans connexion, par les
  // visiteurs de la vitrine publique comme par les utilisateurs internes.
  "/mentions-legales",
  "/confidentialite",
  // Formulaire de réponse à un questionnaire public (cf. la route
  // elle-même : refusé si le questionnaire n'est pas publié ou pas
  // marqué accès public).
  "/repondre",
  // Store de modules : catalogue, fiche produit, soumission, signalement
  // et paiement, visibles/utilisables sans connexion (store.midaserp).
  // La modération (/api/modules/...) reste, elle, authentifiée.
  "/store",
  "/api/store",
  // Espace communautaire (blog.midaserp) : authentifié par son propre
  // cookie "session_communaute" (src/lib/communaute-auth.ts), distinct du
  // cookie "session" des conteneurs clients. Chaque route y vérifie
  // elle-même cette session dédiée ; le proxy applicatif ne doit pas
  // exiger une session de conteneur client pour y accéder.
  "/communaute",
  "/api/communaute",
  // Registre central, appels serveur à serveur depuis le conteneur d'un
  // client (clientId vérifié dans la route elle-même), même principe que
  // /api/licence/verifier et /api/brevo/reserver-envoi ci-dessus.
  "/api/cles-api",
  // Module SAV : appels serveur à serveur depuis le conteneur d'un client
  // (authentifiés par clé partagée SAV_S2S_CLE_INTERNE dans l'en-tête
  // x-cle-interne, vérifiée dans les routes elles-mêmes).
  "/api/sav",
  // API publique (clés API tierces) : authentifiée par jeton Bearer
  // (src/lib/autorisation.ts, verifierDroitApiPublique), jamais par
  // session de navigateur.
  "/api/public",
];

// Soumission d'une réponse à un questionnaire public : accessible sans
// session (comme /repondre), la route elle-même vérifie accesPublic et
// statut="publie" avant d'accepter.
const REPONSE_QUESTIONNAIRE_PUBLIQUE = /^\/api\/questionnaires\/[^/]+\/reponses$/;

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (CHEMINS_PUBLICS.some((chemin) => pathname.startsWith(chemin))) {
    return NextResponse.next();
  }

  if (request.method === "POST" && REPONSE_QUESTIONNAIRE_PUBLIQUE.test(pathname)) {
    return NextResponse.next();
  }

  const jeton = request.cookies.get("session")?.value;
  const session = jeton ? verifierJetonSession(jeton) : null;

  if (!session) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
    }
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  // Filet RBAC centralisé : contrôle rôle/table/droit sur chaque requête API
  // adossée à une table connue, en plus (jamais à la place) du contrôle que
  // chaque route applique déjà elle-même. Voir src/lib/rbac-middleware.ts.
  if (pathname.startsWith("/api/")) {
    const refusRbac = verifierRbacCentralise(request, session.role);
    if (refusRbac) return refusRbac;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
