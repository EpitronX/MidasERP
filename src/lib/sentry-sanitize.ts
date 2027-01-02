/**
 * Sanitisation RGPD des événements Sentry (V-COMP — P1-2 DON1).
 *
 * Fonction pure : aucune dépendance runtime, aucun effet de bord.
 * Câblée en `beforeSend` / `beforeSendTransaction` dans les configs Sentry
 * (client + serveur + edge hook) pour minimiser les données personnelles
 * remontées à GlitchTip/Sentry.
 *
 * Garanties (conservatrices) :
 * - query strings d'URL supprimées (le path est conservé) ;
 * - e-mails et numéros de téléphone masqués dans les messages/valeurs texte ;
 * - `user.id` conservé uniquement s'il est déjà pseudonymisé (jeton hex) ;
 * - `user.email`, `user.username`, `user.ip_address` toujours supprimés ;
 * - en-têtes de requête sensibles (authorization, cookie, set-cookie) supprimés ;
 * - `sendDefaultPii` reste désactivé côté config (défense en profondeur).
 */

// Type structurel minimal (compatible Sentry v11 Event/ErrorEvent/TransactionEvent)
// pour garder la fonction pure et testable sans dépendance runtime au SDK.
export type EvenementSentrySanitisable = {
  message?: string;
  transaction?: string;
  server_name?: string;
  request?: {
    url?: string;
    query_string?: unknown;
    headers?: Record<string, string>;
    data?: unknown;
    cookies?: unknown;
    env?: unknown;
    [cle: string]: unknown;
  };
  user?: {
    id?: string | number;
    email?: string;
    username?: string;
    ip_address?: string;
    [cle: string]: unknown;
  } | null;
  breadcrumbs?: Array<{
    message?: string;
    category?: string;
    data?: Record<string, unknown>;
    [cle: string]: unknown;
  }>;
  exception?: {
    values?: Array<{
      value?: string;
      type?: string;
      [cle: string]: unknown;
    }>;
    [cle: string]: unknown;
  };
  logentry?: {
    message?: string;
    formatted?: string;
    params?: unknown[];
    [cle: string]: unknown;
  } | null;
  extra?: Record<string, unknown>;
  contexts?: Record<string, unknown>;
  tags?: Record<string, unknown>;
  [cle: string]: unknown;
};

const REGEX_EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
// Numéro de téléphone : séquences de 8+ chiffres pouvant être séparées par
// espaces, points, tirets, parenthèses, avec + optionnel. Conservateur.
const REGEX_TELEPHONE = /(?<!\w)(?:\+?\d[\d\s().-]{7,}\d)(?!\w)/g;
// Jeton pseudonymisé accepté (ex. FNV-1a hex 8 chars, ou hash hex plus long).
const REGEX_ID_PSEUDONYMISE = /^[a-f0-9]{8,64}$/i;

const ENTETES_SENSIBLES = new Set([
  "authorization",
  "cookie",
  "set-cookie",
  "x-api-key",
  "x-auth-token",
  "proxy-authorization",
]);

export function masquerEmail(texte: string): string {
  return texte.replace(REGEX_EMAIL, "[email-masqué]");
}

export function masquerTelephone(texte: string): string {
  return texte.replace(REGEX_TELEPHONE, "[tel-masqué]");
}

export function masquerPiiTexte(texte: string): string {
  return masquerTelephone(masquerEmail(texte));
}

function estIdPseudonymise(id: unknown): id is string {
  return typeof id === "string" && REGEX_ID_PSEUDONYMISE.test(id);
}

/**
 * Supprime la query string d'une URL tout en conservant son chemin.
 * Retourne l'URL d'origine si elle ne peut pas être parsée de façon sûre.
 */
export function supprimerQueryStringUrl(url: string): string {
  if (!url) return url;
  try {
    const parsee = new URL(url);
    parsee.search = "";
    parsee.hash = "";
    return parsee.toString();
  } catch {
    // URL relative ou malformée : coupe au premier '?' ou '#'.
    const indexCoupe = url.search(/[?#]/);
    return indexCoupe === -1 ? url : url.slice(0, indexCoupe);
  }
}

function sanitiserDonneesInconnues(valeur: unknown, profondeur = 0): unknown {
  if (profondeur > 4) return "[tronqué]";
  if (typeof valeur === "string") return masquerPiiTexte(valeur);
  if (typeof valeur === "number" || typeof valeur === "boolean" || valeur == null) return valeur;
  if (Array.isArray(valeur)) {
    return valeur.slice(0, 50).map((item) => sanitiserDonneesInconnues(item, profondeur + 1));
  }
  if (typeof valeur === "object") {
    const source = valeur as Record<string, unknown>;
    const sortie: Record<string, unknown> = {};
    for (const [cle, sousValeur] of Object.entries(source)) {
      // Clé sensible : on masque la valeur entièrement.
      if (ENTETES_SENSIBLES.has(cle.toLowerCase()) || /password|secret|token|cookie|authorization/i.test(cle)) {
        sortie[cle] = "[masqué]";
      } else {
        sortie[cle] = sanitiserDonneesInconnues(sousValeur, profondeur + 1);
      }
    }
    return sortie;
  }
  return valeur;
}

function sanitiserEntetes(
  headers: Record<string, string> | undefined,
): Record<string, string> | undefined {
  if (!headers) return headers;
  const sorties: Record<string, string> = {};
  for (const [cle, valeur] of Object.entries(headers)) {
    if (ENTETES_SENSIBLES.has(cle.toLowerCase())) {
      // Entête sensible : on ne conserve pas la valeur.
      continue;
    }
    sorties[cle] = typeof valeur === "string" ? masquerPiiTexte(valeur) : valeur;
  }
  return sorties;
}

function sanitiserRequest(event: EvenementSentrySanitisable): void {
  if (!event.request) return;
  if (typeof event.request.url === "string") {
    event.request.url = supprimerQueryStringUrl(event.request.url);
  }
  // La query string peut contenir des PII (email, token) : on la supprime.
  if ("query_string" in event.request) {
    delete event.request.query_string;
  }
  if ("cookies" in event.request) {
    delete event.request.cookies;
  }
  if ("data" in event.request && event.request.data !== undefined) {
    event.request.data = sanitiserDonneesInconnues(event.request.data);
  }
  if ("env" in event.request && event.request.env !== undefined) {
    event.request.env = sanitiserDonneesInconnues(event.request.env);
  }
  event.request.headers = sanitiserEntetes(event.request.headers);
}

function sanitiserUser(event: EvenementSentrySanitisable): void {
  if (!event.user) return;
  const id = event.user.id;
  const idPseudonymise = estIdPseudonymise(id);
  // On ne conserve QUE l'id pseudonymisé. Tout le reste (email, username,
  // ip_address, champs libres) est supprimé par défaut (conservateur).
  if (idPseudonymise) {
    event.user = { id: String(id) };
  } else {
    delete event.user;
  }
}

function sanitiserBreadcrumbs(event: EvenementSentrySanitisable): void {
  if (!Array.isArray(event.breadcrumbs)) return;
  for (const crumb of event.breadcrumbs) {
    if (typeof crumb.message === "string") {
      crumb.message = masquerPiiTexte(crumb.message);
    }
    if (crumb.data && typeof crumb.data === "object") {
      crumb.data = sanitiserDonneesInconnues(crumb.data) as Record<string, unknown>;
    }
  }
}

function sanitiserException(event: EvenementSentrySanitisable): void {
  const valeurs = event.exception?.values;
  if (!Array.isArray(valeurs)) return;
  for (const valeur of valeurs) {
    if (typeof valeur.value === "string") {
      valeur.value = masquerPiiTexte(valeur.value);
    }
  }
}

/**
 * Sanitize un événement Sentry en place et le retourne.
 * - Supprime les query strings des URL (garde le path).
 * - Masque e-mails/téléphones dans messages, exceptions, breadcrumbs.
 * - Supprime les PII utilisateur (conserve uniquement un id pseudonymisé).
 * - Supprime les en-têtes sensibles.
 *
 * Fonction pure au sens "pas d'I/O" ; elle mute l'objet reçu (pattern Sentry)
 * et le retourne pour chaînage.
 */
export function sanitizerEventSentry<T>(event: T): T {
  if (!event || typeof event !== "object") return event;
  const e = event as EvenementSentrySanitisable;

  if (typeof e.message === "string") {
    e.message = masquerPiiTexte(e.message);
  }
  if (typeof e.transaction === "string") {
    // Le nom de transaction peut contenir des segments d'URL avec query.
    e.transaction = masquerPiiTexte(supprimerQueryStringUrl(e.transaction));
  }
  // server_name peut exposer un hostname interne ; conservateur : on le retire.
  if ("server_name" in e) {
    delete e.server_name;
  }

  sanitiserRequest(e);
  sanitiserUser(e);
  sanitiserBreadcrumbs(e);
  sanitiserException(e);

  if (e.logentry) {
    if (typeof e.logentry.message === "string") {
      e.logentry.message = masquerPiiTexte(e.logentry.message);
    }
    if (typeof e.logentry.formatted === "string") {
      e.logentry.formatted = masquerPiiTexte(e.logentry.formatted);
    }
    if (Array.isArray(e.logentry.params)) {
      e.logentry.params = e.logentry.params.map((p) => sanitiserDonneesInconnues(p));
    }
  }

  if (e.extra && typeof e.extra === "object") {
    e.extra = sanitiserDonneesInconnues(e.extra) as Record<string, unknown>;
  }

  return event;
}

/**
 * Taux d'échantillonnage par défaut des traces Sentry.
 * 0.1 = 10 % (conservateur RGPD / volume). Surchargable par env
 * SENTRY_TRACES_SAMPLE_RATE / NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE.
 */
export const TAUX_ECHANTILLONNAGE_TRACES_DEFAUT = 0.1;

export function lireTauxEchantillonnageTraces(valeurEnv: string | undefined): number {
  if (valeurEnv === undefined || valeurEnv === "") return TAUX_ECHANTILLONNAGE_TRACES_DEFAUT;
  const nombre = Number(valeurEnv);
  if (!Number.isFinite(nombre) || nombre < 0 || nombre > 1) return TAUX_ECHANTILLONNAGE_TRACES_DEFAUT;
  return nombre;
}
