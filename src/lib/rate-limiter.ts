import { NextRequest, NextResponse } from "next/server";

// Rate limiter en mémoire du processus (fenêtre glissante), pas de Redis :
// cohérent avec l'architecture actuelle, un conteneur par client. Protège
// contre une surcharge (boucle cliente défaillante, script mal écrit,
// tentative de force brute), pas contre une attaque distribuée outillée
// (hors de portée d'un seul conteneur sans service externe).
//
// Limite : ne partage pas l'état entre plusieurs instances d'un même
// conteneur (aucun cas actuel, un seul process Next.js par client) ni
// entre redémarrages (compteurs réinitialisés, acceptable).
interface Fenetre {
  debut: number;
  compteur: number;
}

const compteurs = new Map<string, Fenetre>();

// Purge périodique pour éviter une fuite mémoire si de nombreuses IP
// distinctes appellent l'API (la Map ne grossit pas indéfiniment).
const DUREE_RETENTION_MS = 10 * 60_000;
if (typeof setInterval !== "undefined") {
  const minuteur = setInterval(() => {
    const maintenant = Date.now();
    for (const [cle, fenetre] of compteurs) {
      if (maintenant - fenetre.debut > DUREE_RETENTION_MS) {
        compteurs.delete(cle);
      }
    }
  }, 60_000);
  minuteur.unref?.();
}

interface Regle {
  // Préfixe de route (comparé avec pathname.startsWith).
  prefixe: string;
  fenetreMs: number;
  maxRequetes: number;
}

// Seuils différenciés : plus stricts sur l'authentification (force brute)
// et les clés API publiques (abus par un tiers), plus larges sur le reste
// de l'API applicative (usage normal de l'interface). La première règle
// qui correspond l'emporte : les règles spécifiques doivent être
// déclarées avant la règle générale ("/api/").
const REGLES: Regle[] = [
  { prefixe: "/api/auth/login", fenetreMs: 60_000, maxRequetes: 10 },
  { prefixe: "/api/communaute/auth", fenetreMs: 60_000, maxRequetes: 10 },
  { prefixe: "/api/cles-api", fenetreMs: 60_000, maxRequetes: 30 },
  { prefixe: "/api/", fenetreMs: 60_000, maxRequetes: 300 },
];

export function trouverRegle(chemin: string): Regle | undefined {
  return REGLES.find((regle) => chemin.startsWith(regle.prefixe));
}

function identifiantAppelant(request: NextRequest): string {
  // X-Forwarded-For posé par le reverse-proxy partagé (infra/docker-compose.yml) ;
  // repli sur un identifiant constant en développement local sans proxy.
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return ip || "local";
}

/**
 * Vérifie le plafond de requêtes pour ce chemin et cet appelant. Renvoie
 * une réponse 429 à propager tel quel si le plafond est dépassé, sinon
 * null (laisser passer la requête).
 */
export function verifierLimiteDebit(
  request: NextRequest,
  pathname: string,
): NextResponse | null {
  const regle = trouverRegle(pathname);
  if (!regle) return null;

  const cle = `${regle.prefixe}:${identifiantAppelant(request)}`;
  const maintenant = Date.now();
  const fenetre = compteurs.get(cle);

  if (!fenetre || maintenant - fenetre.debut > regle.fenetreMs) {
    compteurs.set(cle, { debut: maintenant, compteur: 1 });
    return null;
  }

  fenetre.compteur += 1;
  if (fenetre.compteur > regle.maxRequetes) {
    const attenteSecondes = Math.ceil(
      (regle.fenetreMs - (maintenant - fenetre.debut)) / 1000,
    );
    return NextResponse.json(
      { error: "Trop de requêtes, réessayez dans quelques instants." },
      { status: 429, headers: { "Retry-After": String(attenteSecondes) } },
    );
  }

  return null;
}
