// Test de charge — Vitrine publique MidasERP
// Cible : /vitrine, /vitrine/evenements, /vitrine/billetterie
// Seuils : p95 < 500ms, taux erreur < 1%, 50 VUs, 30s

import { check, group, sleep } from 'k6';
import { BASE_URL, COMMON_HEADERS, get, pauseHumaine, verifierReponse, metriques } from './common.js';

// ============================================================================
// CONFIGURATION DU TEST
// ============================================================================

export const options = {
  // Scénario : 50 utilisateurs virtuels pendant 30 secondes
  scenarios: {
    vitrine: {
      executor: 'constant-vus',
      vus: 50,
      duration: '30s',
      gracefulStop: '5s',
    },
  },

  // Seuils d'acceptation (go/no-go)
  thresholds: {
    // Latence globale p95 < 500ms
    'http_req_duration{type:default}': ['p(95)<500'],
    // Taux d'erreur HTTP < 1%
    'http_req_failed': ['rate<0.01'],
    // Aucune erreur 5xx
    'http_req_duration{status:500}': ['count<1'],
    'http_req_duration{status:502}': ['count<1'],
    'http_req_duration{status:503}': ['count<1'],
    'http_req_duration{status:504}': ['count<1'],
    // Métriques personnalisées
    'taux_erreur': ['rate<0.01'],
    // p95 par endpoint critique
    'http_req_duration{endpoint:/vitrine}': ['p(95)<500'],
    'http_req_duration{endpoint:/vitrine/evenements}': ['p(95)<500'],
    'http_req_duration{endpoint:/vitrine/billetterie}': ['p(95)<500'],
  },

  // Tags pour l'agrégation
  tags: {
    test: 'vitrine',
    environnement: __ENV.ENVIRONNEMENT || 'local',
  },

  // Résumé à la fin
  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
};

// ============================================================================
// DONNÉES DE TEST
// ============================================================================

// Langues à tester (simule visiteurs multilingues)
const LANGUES = ['fr', 'en', 'de', 'es', 'it'];

// Poids de visite par page (répartition réaliste)
const POIDS_PAGES = {
  '/vitrine': 0.5,           // 50% : page d'accueil vitrine
  '/vitrine/evenements': 0.3, // 30% : événements à venir
  '/vitrine/billetterie': 0.2, // 20% : billetterie (si portfolio actif)
};

// ============================================================================
// FONCTION PRINCIPALE (exécutée par chaque VU)
// ============================================================================

export default function () {
  // Choisir une langue aléatoire pour ce VU (persistante pendant le test)
  const langue = LANGUES[Math.floor(Math.random() * LANGUES.length)];

  // Choisir une page selon les poids
  const rand = Math.random();
  let page = '/vitrine';
  if (rand < POIDS_PAGES['/vitrine']) {
    page = '/vitrine';
  } else if (rand < POIDS_PAGES['/vitrine'] + POIDS_PAGES['/vitrine/evenements']) {
    page = '/vitrine/evenements';
  } else {
    page = '/vitrine/billetterie';
  }

  group(`Vitrine - ${page}`, () => {
    const url = `${page}${langue !== 'fr' ? `?lang=${langue}` : ''}`;

    const reponse = get(url, {
      headers: {
        ...COMMON_HEADERS,
        'Accept-Language': `${langue},fr;q=0.9`,
      },
      tags: { endpoint: page, langue },
    });

    verifierReponse(reponse, page);

    // Vérifications spécifiques au contenu
    check(reponse, {
      [`${page} - HTML valide`]: (r) => r.body && r.body.includes('<!DOCTYPE html>'),
      [`${page} - Pas de redirection vers login`]: (r) => r.status !== 302 || !r.headers['Location']?.includes('/login'),
    }, { endpoint: page });

    // Pause humaine entre pages (100-500ms)
    pauseHumaine(100, 500);
  });

  // Scénario : visiteur qui navigue sur plusieurs pages (20% des VUs)
  if (Math.random() < 0.2) {
    const autresPages = ['/vitrine', '/vitrine/evenements', '/vitrine/billetterie'].filter(p => p !== page);
    const pageSuivante = autresPages[Math.floor(Math.random() * autresPages.length)];

    group(`Vitrine - Navigation ${page} → ${pageSuivante}`, () => {
      const url = `${pageSuivante}${langue !== 'fr' ? `?lang=${langue}` : ''}`;

      const reponse = get(url, {
        headers: {
          ...COMMON_HEADERS,
          'Accept-Language': `${langue},fr;q=0.9`,
        },
        tags: { endpoint: pageSuivante, langue, navigation: 'true' },
      });

      verifierReponse(reponse, pageSuivante);
      pauseHumaine(200, 800);
    });
  }
}

// ============================================================================
// SETUP / TEARDOWN (optionnel)
// ============================================================================

export function setup() {
  console.log(`[VITRINE] Démarrage test de charge — ${BASE_URL}`);
  console.log(`[VITRINE] Seuils : p95 < 500ms, erreur < 1%, 50 VUs, 30s`);
  return { debut: Date.now() };
}

export function teardown(data) {
  const duree = (Date.now() - data.debut) / 1000;
  console.log(`[VITRINE] Test terminé en ${duree.toFixed(1)}s`);
}