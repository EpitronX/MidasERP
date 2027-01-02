// Test de charge — API publique MidasERP (v1)
// Cible : /api/public/v1/evenements, /api/public/v1/billets
// Auth : Bearer token (jeton démo généré localement)
// Seuils : p95 < 300ms, taux erreur < 0.5%, 30 VUs, 30s

import { check, group, sleep } from 'k6';
import {
  BASE_URL,
  get,
  headersApiPublique,
  genererJetonApiPublique,
  pauseHumaine,
  verifierReponse,
  metriques,
} from './common.js';

// ============================================================================
// CONFIGURATION DU TEST
// ============================================================================

export const options = {
  scenarios: {
    api_publique: {
      executor: 'constant-vus',
      vus: 30,
      duration: '30s',
      gracefulStop: '5s',
    },
  },

  thresholds: {
    // Latence globale p95 < 300ms (API plus rapide que pages HTML)
    'http_req_duration{type:default}': ['p(95)<300'],
    // Taux d'erreur HTTP < 0.5% (plus strict pour API)
    'http_req_failed': ['rate<0.005'],
    // Aucune erreur 5xx
    'http_req_duration{status:500}': ['count<1'],
    'http_req_duration{status:502}': ['count<1'],
    'http_req_duration{status:503}': ['count<1'],
    'http_req_duration{status:504}': ['count<1'],
    // Métriques personnalisées
    'taux_erreur': ['rate<0.005'],
    // p95 par endpoint
    'http_req_duration{endpoint:/api/public/v1/evenements}': ['p(95)<300'],
    'http_req_duration{endpoint:/api/public/v1/billets}': ['p(95)<300'],
  },

  tags: {
    test: 'api-publique',
    environnement: __ENV.ENVIRONNEMENT || 'local',
  },

  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
};

// ============================================================================
// DONNÉES DE TEST
// ============================================================================

// Scopes demandés pour le jeton de démo
const SCOPES_DEMO = ['evenements:lecture', 'billets:lecture', 'lieux:lecture', 'contacts:lecture'];

// Paramètres de pagination à tester
const PARAMS_PAGINATION = [
  {},                    // Défaut (limite 20, tri -date)
  { limite: 10 },        // Petite page
  { limite: 50 },        // Grande page
  { tri: 'nom' },        // Tri par nom
  { tri: 'date', sens: 'asc' }, // Tri ascendant
];

// ============================================================================
// FONCTION PRINCIPALE
// ============================================================================

// Générer le jeton une fois par VU (persistant)
const token = genererJetonApiPublique(SCOPES_DEMO);
const headers = headersApiPublique(token);

export default function () {
  // Choix aléatoire de l'endpoint (60% événements, 40% billets)
  const useEvenements = Math.random() < 0.6;
  const endpoint = useEvenements ? '/api/public/v1/evenements' : '/api/public/v1/billets';
  const params = PARAMS_PAGINATION[Math.floor(Math.random() * PARAMS_PAGINATION.length)];

  // Construire l'URL avec query params
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null) searchParams.set(key, String(value));
  });
  const url = `${endpoint}${searchParams.toString() ? `?${searchParams.toString()}` : ''}`;

  group(`API Publique - ${useEvenements ? 'Événements' : 'Billets'}`, () => {
    const reponse = get(url, {
      headers,
      tags: {
        endpoint,
        tri: params.tri || 'defaut',
        limite: params.limite || 'defaut',
      },
    });

    const ok = verifierReponse(reponse, endpoint);

    // Vérifications spécifiques API
    if (ok) {
      check(reponse, {
        [`${endpoint} - JSON valide`]: (r) => {
          try {
            const data = JSON.parse(r.body);
            return data && (Array.isArray(data) || data.items || data.data);
          } catch {
            return false;
          }
        },
        [`${endpoint} - Structure enveloppe`]: (r) => {
          try {
            const data = JSON.parse(r.body);
            // API v1 retourne { items: [], curseurSuivant: ... } ou tableau direct
            return Array.isArray(data) || (data.items && Array.isArray(data.items));
          } catch {
            return false;
          }
        },
        [`${endpoint} - Pas d'erreur auth`]: (r) => r.status !== 401 && r.status !== 403,
      }, { endpoint });
    }

    // Pause entre appels API (50-200ms)
    pauseHumaine(50, 200);
  });

  // Scénario : appel séquentiel événements → billets (15% des itérations)
  if (Math.random() < 0.15) {
    group('API Publique - Enchaînement événements → billets', () => {
      // 1. Liste événements
      const reponseEvents = get('/api/public/v1/evenements?limite=5', {
        headers,
        tags: { endpoint: '/api/public/v1/evenements', chaine: 'true' },
      });
      verifierReponse(reponseEvents, '/api/public/v1/evenements (chaîne)');

      pauseHumaine(50, 150);

      // 2. Liste billets
      const reponseBillets = get('/api/public/v1/billets?limite=5', {
        headers,
        tags: { endpoint: '/api/public/v1/billets', chaine: 'true' },
      });
      verifierReponse(reponseBillets, '/api/public/v1/billets (chaîne)');
    });
  }
}

// ============================================================================
// SETUP / TEARDOWN
// ============================================================================

export function setup() {
  console.log(`[API PUBLIQUE] Démarrage test de charge — ${BASE_URL}`);
  console.log(`[API PUBLIQUE] Seuils : p95 < 300ms, erreur < 0.5%, 30 VUs, 30s`);
  console.log(`[API PUBLIQUE] Token démo : ${genererJetonApiPublique().substring(0, 20)}...`);
  return { debut: Date.now() };
}

export function teardown(data) {
  const duree = (Date.now() - data.debut) / 1000;
  console.log(`[API PUBLIQUE] Test terminé en ${duree.toFixed(1)}s`);
}