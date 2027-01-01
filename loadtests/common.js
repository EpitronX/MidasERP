// Utilitaires partagés pour les tests de charge k6 — MidasERP
// Ce fichier fournit la configuration de base, les seuils communs et les helpers
// pour générer des jetons de démo et construire les requêtes.

import { check, sleep } from 'k6';
import { Counter, Rate, Trend } from 'k6/metrics';

// ============================================================================
// CONFIGURATION GLOBALE
// ============================================================================

// URL de base — à surcharger via `-e BASE_URL=https://...` ou variable d'env
export const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';

// Identifiants de démo (créés par `npm run db:seed-demo`)
// Surchargeables via `-e DEMO_EMAIL=... -e DEMO_PASSWORD=...`
export const DEMO_EMAIL = __ENV.DEMO_EMAIL || 'admin.demo@midaserp.local';
export const DEMO_PASSWORD = __ENV.DEMO_PASSWORD || 'DemoPass123456'; // ≥ 12 caractères

// Jeton API publique de démo (généré côté registre via /api/cles-api)
// Pour les tests locaux, on utilise un jeton "demo" qui passera la vérification
// Ed25519 locale si la clé publique est configurée (API_PUBLIQUE_CLE_PUBLIQUE).
// En l'absence de clé, l'API répond 503 (repli non bloquant D13).
export const DEMO_API_TOKEN = __ENV.DEMO_API_TOKEN || 'demo-token-vitrine-read';

// Client ID pour la vérification locale du jeton (doit correspondre au conteneur)
export const CLIENT_ID = __ENV.CLIENT_ID || 'demo-client';

// En-têtes communs
export const COMMON_HEADERS = {
  'Accept': 'application/json',
  'Content-Type': 'application/json',
  'User-Agent': 'k6-loadtest-midaserp/1.0',
};

// ============================================================================
// SEUILS COMMUNS (réutilisables par tous les scripts)
// ============================================================================

export const SEUILS_COMMUNS = {
  // Latence : p95 < 500ms par défaut (ajustable par script)
  'http_req_duration{type:default}': ['p(95)<500'],
  // Taux d'erreur HTTP < 1%
  'http_req_failed': ['rate<0.01'],
  // Aucune erreur 5xx
  'http_req_duration{status:500}': ['count<1'],
  'http_req_duration{status:502}': ['count<1'],
  'http_req_duration{status:503}': ['count<1'],
  'http_req_duration{status:504}': ['count<1'],
};

// ============================================================================
// MÉTRIQUES PERSONNALISÉES
// ============================================================================

export const metriques = {
  // Compteurs
  requetesTotal: new Counter('requetes_total'),
  requetesSucces: new Counter('requetes_succes'),
  requetesEchec: new Counter('requetes_echec'),

  // Taux
  tauxErreur: new Rate('taux_erreur'),

  // Tendances (latences)
  latenceConnexion: new Trend('latence_connexion', true),
  latenceRequete: new Trend('latence_requete', true),
};

// ============================================================================
// HELPERS
// ============================================================================

/**
 * Effectue une requête HTTP avec gestion d'erreurs standardisée,
 * mise à jour des métriques et vérification (check) k6.
 *
 * @param {string} method - Méthode HTTP (GET, POST, etc.)
 * @param {string} url - URL complète ou relative à BASE_URL
 * @param {object} [params={}] - Paramètres k6 (headers, body, tags, etc.)
 * @returns {object} Réponse k6
 */
export function requete(method, url, params = {}) {
  const urlComplete = url.startsWith('http') ? url : `${BASE_URL}${url}`;
  const debut = Date.now();

  const reponse = http.request(method, urlComplete, params);

  const duree = Date.now() - debut;
  metriques.latenceRequete.add(duree);

  // Tags pour agrégation par endpoint
  const tags = { endpoint: urlComplete.split('?')[0].replace(BASE_URL, '') };

  // Mise à jour métriques
  metriques.requetesTotal.add(1, tags);
  if (reponse.status >= 200 && reponse.status < 400) {
    metriques.requetesSucces.add(1, tags);
  } else {
    metriques.requetesEchec.add(1, tags);
    metriques.tauxErreur.add(1, tags);
  } else {
    metriques.tauxErreur.add(0, tags);
  }

  // Vérification k6 (apparaît dans le summary)
  check(reponse, {
    [`${method} ${tags.endpoint} - status 2xx`]: (r) => r.status >= 200 && r.status < 400,
    [`${method} ${tags.endpoint} - pas d'erreur 5xx`]: (r) => r.status < 500,
  }, tags);

  return reponse;
}

/**
 * Wrapper GET avec headers par défaut
 */
export function get(url, params = {}) {
  return requete('GET', url, {
    headers: { ...COMMON_HEADERS, ...params.headers },
    tags: params.tags,
  });
}

/**
 * Wrapper POST avec headers par défaut
 */
export function post(url, body, params = {}) {
  return requete('POST', url, {
    headers: { ...COMMON_HEADERS, ...params.headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
    tags: params.tags,
  });
}

/**
 * Génère un jeton Bearer pour l'API publique.
 * En démo/local : retourne le jeton configuré (DEMO_API_TOKEN).
 * En staging/prod : à remplacer par une vraie génération via l'API du registre.
 */
export function genererJetonApiPublique(scopes = ['evenements:lecture', 'billets:lecture']) {
  // NOTE : En environnement réel, ce jeton serait émis par le registre central
  // via POST /api/cles-api avec signature Ed25519.
  // Ici on utilise une valeur de démo pour les tests de charge locaux.
  return DEMO_API_TOKEN;
}

/**
 * Construit les headers d'authentification pour l'API publique
 */
export function headersApiPublique(token = null) {
  const t = token || genererJetonApiPublique();
  return {
    ...COMMON_HEADERS,
    'Authorization': `Bearer ${t}`,
    'X-Client-Id': CLIENT_ID,
  };
}

/**
 * Effectue une connexion (login) et retourne le cookie de session
 * @returns {object} { success: boolean, cookie?: string, reponse: Response }
 */
export function seConnecter(email = DEMO_EMAIL, password = DEMO_PASSWORD) {
  const reponse = post('/api/auth/login', { email, motDePasse: password });

  const succes = reponse.status === 200;
  let cookie = null;

  if (succes) {
    // Extraire le cookie de session
    const setCookie = reponse.headers['Set-Cookie'] || reponse.headers['set-cookie'];
    if (setCookie) {
      const match = setCookie.match(/session=([^;]+)/);
      if (match) cookie = match[1];
    }
  }

  return { success: succes, cookie, reponse };
}

/**
 * Headers avec cookie de session pour les pages authentifiées
 */
export function headersAvecSession(cookie) {
  return {
    ...COMMON_HEADERS,
    'Cookie': `session=${cookie}`,
  };
}

/**
 * Pause aléatoire entre requêtes pour simuler un comportement humain
 * @param {number} minMs - Minimum en ms (défaut 100)
 * @param {number} maxMs - Maximum en ms (défaut 500)
 */
export function pauseHumaine(minMs = 100, maxMs = 500) {
  const duree = Math.random() * (maxMs - minMs) + minMs;
  sleep(duree / 1000);
}

/**
 * Vérifie que la réponse est valide (status 2xx, pas d'erreur 5xx)
 * et enregistre le résultat dans les métriques.
 */
export function verifierReponse(reponse, nomEndpoint) {
  const ok = reponse.status >= 200 && reponse.status < 400;
  const pasErreur5xx = reponse.status < 500;

  check(reponse, {
    [`${nomEndpoint} - HTTP 2xx`]: ok,
    [`${nomEndpoint} - Pas d'erreur 5xx`]: pasErreur5xx,
  });

  return ok && pasErreur5xx;
}

// Import http à la fin pour éviter les problèmes d'ordre
import http from 'k6/http';

export default {
  BASE_URL,
  DEMO_EMAIL,
  DEMO_PASSWORD,
  DEMO_API_TOKEN,
  CLIENT_ID,
  COMMON_HEADERS,
  SEUILS_COMMUNS,
  metriques,
  requete,
  get,
  post,
  genererJetonApiPublique,
  headersApiPublique,
  seConnecter,
  headersAvecSession,
  pauseHumaine,
  verifierReponse,
};