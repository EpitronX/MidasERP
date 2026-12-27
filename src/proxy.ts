import { NextRequest, NextResponse } from "next/server";
import { verifierJetonSession } from "@/lib/auth";
import { verifierLimiteDebit } from "@/lib/rate-limiter";

// Routes accessibles sans session valide. La déconnexion doit rester
// joignable même si le jeton est déjà expiré ou invalide, pour que le
// cookie périmé soit bien supprimé côté client.
const CHEMINS_PUBLICS = [
  "/login",
  "/api/auth/login",
  "/api/auth/logout",
  "/api/licence/verifier",
  // Appels serveur à serveur, authentifiés par clé partagée plutôt que par
  // session utilisateur (cf. la route elle-même).
  "/api/brevo/reserver-envoi",
  // Appelé par Stripe, authentifié par signature (cf. la route elle-même).
  "/api/stripe/webhook",
  // Appelé par Universign, authentifié par signature JWS (cf. la route
  // elle-même).
  "/api/webhooks/universign",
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
  // Health Score hebdomadaire (POST serveur à serveur, clientId vérifié
  // dans la route ; le GET du tableau de bord /sante reste, lui, soumis à
  // verifierDroit à l'intérieur de la route, même principe que
  // /api/sav/tickets ci-dessus).
  "/api/sante",
  // API publique (clés API tierces) : authentifiée par jeton Bearer
  // (src/lib/autorisation.ts, verifierDroitApiPublique), jamais par
  // session de navigateur.
  "/api/public",
];

// Soumission d'une réponse à un questionnaire public : accessible sans
// session (comme /repondre), la route elle-même vérifie accesPublic et
// statut="publie" avant d'accepter.
const REPONSE_QUESTIONNAIRE_PUBLIQUE = /^\/api\/questionnaires\/[^/]+\/reponses$/;

// Téléchargement d'un export global : accessible sans session, le jeton
// (query ?jeton=...) vérifié dans la route elle-même est le seul contrôle
// d'accès (lien destiné à être transmis à un tiers sans compte MIDAS).
const TELECHARGEMENT_EXPORT_GLOBAL = /^\/api\/export-global\/[^/]+\/telecharger$/;

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/api/")) {
    const refus = verifierLimiteDebit(request, pathname);
    if (refus) return refus;
  }

  if (CHEMINS_PUBLICS.some((chemin) => pathname.startsWith(chemin))) {
    return NextResponse.next();
  }

  if (
    request.method === "POST" &&
    REPONSE_QUESTIONNAIRE_PUBLIQUE.test(pathname)
  ) {
    return NextResponse.next();
  }

  if (
    request.method === "GET" &&
    TELECHARGEMENT_EXPORT_GLOBAL.test(pathname)
  ) {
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

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
