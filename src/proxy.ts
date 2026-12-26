import { NextRequest, NextResponse } from "next/server";
import { verifierJetonSession } from "@/lib/auth";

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
  // Vitrine publique : visible sans connexion par les visiteurs extérieurs.
  "/vitrine",
  // Site commercial de présentation (midaserp.com) : visible sans connexion
  // par les prospects, avant inscription.
  "/presentation",
  // Photos uploadées pour les pages publiques : doivent rester visibles
  // sans connexion, au même titre que la vitrine elle-même.
  "/uploads",
  // Encadré intégrable en iframe sur le site existant d'un client.
  "/widget",
  // Formulaire de réponse à un questionnaire public (cf. la route
  // elle-même : refusé si le questionnaire n'est pas publié ou pas
  // marqué accès public).
  "/repondre",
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

  if (
    request.method === "POST" &&
    REPONSE_QUESTIONNAIRE_PUBLIQUE.test(pathname)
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
    // La racine du domaine doit montrer le site commercial à un visiteur
    // non connecté plutôt que l'écran de connexion (pas encore client).
    url.pathname = pathname === "/" ? "/presentation" : "/login";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
