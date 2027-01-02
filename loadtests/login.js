// Test de charge — Connexion (Login) MidasERP
// Cible : POST /api/auth/login avec identifiants démo
// Seuils : p95 < 400ms, 20 VUs, 20s

import { check, group, sleep } from 'k6';
import {
  BASE_URL,
  DEMO_EMAIL,
  DEMO_PASSWORD,
  post,
  seConnecter,
  pauseHumaine,
  verifierReponse,
  metriques,
} from './common.js';

// ============================================================================
// CONFIGURATION DU TEST
// ============================================================================

export const options = {
  scenarios: {
    login: {
      executor: 'constant-vus',
      vus: 20,
      duration: '20s',
      gracefulStop: '5s',
    },
  },

  thresholds: {
    // Latence p95 < 400ms (inclut hachage bcrypt + DB)
    'http_req_duration{type:default}': ['p(95)<400'],
    // Taux d'erreur < 1% (échecs auth légitimes exclus via check)
    'http_req_failed': ['rate<0.01'],
    // Aucune erreur 5xx
    'http_req_duration{status:500}': ['count<1'],
    'http_req_duration{status:502}': ['count<1'],
    'http_req_duration{status:503}': ['count<1'],
    'http_req_duration{status:504}': ['count<1'],
    // Métriques personnalisées
    'taux_erreur': ['rate<0.01'],
    // p95 endpoint login
    'http_req_duration{endpoint:/api/auth/login}': ['p(95)<400'],
  },

  tags: {
    test: 'login',
    environnement: __ENV.ENVIRONNEMENT || 'local',
  },

  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
};

// ============================================================================
// DONNÉES DE TEST
// ============================================================================

// Variations d'identifiants pour tester le rate-limiting IP/email
// (le limiteur clé = `${ip}:${email}`)
const VARIANTES_IDENTIFIANTS = [
  { email: DEMO_EMAIL, password: DEMO_PASSWORD, description: 'Admin démo (valide)' },
  { email: 'gestion.demo@midaserp.local', password: DEMO_PASSWORD, description: 'Gestionnaire démo (valide)' },
  { email: 'mc.demo@midaserp.local', password: DEMO_PASSWORD, description: 'MC démo (valide)' },
  { email: 'artiste.demo@midaserp.local', password: DEMO_PASSWORD, description: 'Artiste démo (valide)' },
  { email: 'pilotage.demo@midaserp.local', password: DEMO_PASSWORD, description: 'Pilotage démo (valide)' },
  // Identifiants invalides pour tester le comportement d'échec (5% des cas)
  { email: 'inconnu@midaserp.local', password: 'MauvaisMotDePasse123', description: 'Invalide (existe pas)', invalide: true },
  { email: DEMO_EMAIL, password: 'MauvaisMotDePasse123', description: 'Invalide (mauvais mdp)', invalide: true },
];

// ============================================================================
// FONCTION PRINCIPALE
// ============================================================================

export default function () {
  // Choisir un identifiant (95% valides, 5% invalides)
  const identifiants = VARIANTES_IDENTIFIANTS[
    Math.random() < 0.95
      ? Math.floor(Math.random() * (VARIANTES_IDENTIFIANTS.length - 2))
      : VARIANTES_IDENTIFIANTS.length - 2 + Math.floor(Math.random() * 2)
  ];

  group(`Login - ${identifiants.description}`, () => {
    const reponse = post('/api/auth/login', {
      email: identifiants.email,
      motDePasse: identifiants.password,
    }, {
      tags: {
        endpoint: '/api/auth/login',
        type: identifiants.invalide ? 'invalide' : 'valide',
        role: identifiants.email.split('.')[0], // admin, gestion, mc, artiste, pilotage
      },
    });

    // Pour les identifiants valides : attendre 200 + cookie session
    // Pour les invalides : attendre 401
    const statutAttendu = identifiants.invalide ? 401 : 200;

    check(reponse, {
      [`Login ${identifiants.description} - Status ${statutAttendu}`]: (r) => r.status === statutAttendu,
      [`Login ${identifiants.description} - Pas d'erreur 5xx`]: (r) => r.status < 500,
      [`Login ${identifiants.description} - Réponse JSON`]: (r) => {
        try {
          JSON.parse(r.body);
          return true;
        } catch {
          return false;
        }
      },
    }, { endpoint: '/api/auth/login', type: identifiants.invalide ? 'invalide' : 'valide' });

    // Si succès, vérifier la présence du cookie de session
    if (!identifiants.invalide && reponse.status === 200) {
      const setCookie = reponse.headers['Set-Cookie'] || reponse.headers['set-cookie'];
      check(reponse, {
        'Login valide - Cookie session présent': () => setCookie && setCookie.includes('session='),
        'Login valide - Cookie HttpOnly': () => setCookie && setCookie.includes('HttpOnly'),
        'Login valide - Cookie Secure (prod)': () => !setCookie || __ENV.NODE_ENV !== 'production' || setCookie.includes('Secure'),
        'Login valide - Cookie SameSite=Lax': () => setCookie && setCookie.includes('SameSite=Lax'),
      }, { endpoint: '/api/auth/login' });

      // Test optionnel : utiliser le cookie pour accéder à une page protégée
      if (Math.random() < 0.1) { // 10% des connexions réussies
        const match = setCookie.match(/session=([^;]+)/);
        if (match) {
          const cookie = match[1];
          pauseHumaine(50, 150);

          // Accès à la page d'accueil (protégée)
          const reponseAccueil = get('/', {
            headers: { Cookie: `session=${cookie}` },
            tags: { endpoint: '/ (après login)', postLogin: 'true' },
          });
          verifierReponse(reponseAccueil, '/ (après login)');
        }
      }
    }

    // Pause entre tentatives de login (200-800ms)
    pauseHumaine(200, 800);
  });

  // Scénario : tentative brute force (déclenche rate limiting)
  // 2% des itérations font 3 échecs rapides sur le même email
  if (Math.random() < 0.02) {
    group('Login - Test rate limiting (3 échecs rapides)', () => {
      for (let i = 0; i < 3; i++) {
        const reponse = post('/api/auth/login', {
          email: DEMO_EMAIL,
          motDePasse: `MauvaisMotDePasse${i}`,
        }, {
          tags: { endpoint: '/api/auth/login', rateLimitTest: 'true', tentative: String(i + 1) },
        });

        check(reponse, {
          'Rate limit - Status 401 ou 429': (r) => r.status === 401 || r.status === 429,
          'Rate limit - Pas d\'erreur 5xx': (r) => r.status < 500,
        }, { endpoint: '/api/auth/login', rateLimitTest: 'true' });

        // Pause très courte pour déclencher le rate limiting
        sleep(0.05);
      }
    });
  }
}

// ============================================================================
// SETUP / TEARDOWN
// ============================================================================

export function setup() {
  console.log(`[LOGIN] Démarrage test de charge — ${BASE_URL}`);
  console.log(`[LOGIN] Seuils : p95 < 400ms, 20 VUs, 20s`);
  console.log(`[LOGIN] Identifiant démo : ${DEMO_EMAIL}`);
  return { debut: Date.now() };
}

export function teardown(data) {
  const duree = (Date.now() - data.debut) / 1000;
  console.log(`[LOGIN] Test terminé en ${duree.toFixed(1)}s`);
}