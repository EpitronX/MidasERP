#!/usr/bin/env node
// Provisionne les alertes automatiques OpenReplay (D4 : script via l'API
// publique). Réexécutable sans risque : une alerte déjà présente (même
// nom) n'est pas recréée, seulement rapportée.
//
// Prérequis : un compte OpenReplay déjà créé (premier /signup fait à la
// main sur votre instance), avec son email/mot de passe passés en
// variables d'environnement, jamais en argument de ligne de commande.
//
// Usage :
//   OPENREPLAY_URL=https://replay.midaserp.com \
//   OPENREPLAY_EMAIL=admin@midaserp.com \
//   OPENREPLAY_MOT_DE_PASSE=... \
//   OPENREPLAY_PROJECT_ID=1 \
//   [OPENREPLAY_WEBHOOK_URL=https://...] \
//   node infra/openreplay/provisionner-alertes.mjs
//
// Limite connue (à vérifier sur votre instance avant usage en
// production) : le chemin exact de l'API des alertes n'a pas pu être
// confirmé plus précisément que sa présence dans le code source v2.0.0
// (frontend/app/services/AlertsService.ts, backend/pkg/alerts/alerts.go) :
// ce script essaie /v2/api/{projetId}/alerts puis, en repli, /api/{projetId}/alerts.
// Si les deux échouent, créez les alertes une première fois dans
// l'interface (Préférences > Alertes) pour confirmer le chemin réellement
// utilisé par votre version, et signalez l'écart.
//
// Lacune distincte, non traitée ici : les métriques "errors.javascript.count"
// et "errors.backend.count" sont des déclencheurs prédéfinis (confirmés
// dans frontend/app/constants/alertMetrics.ts) et fonctionnent directement.
// Un pic de "rage clicks" (click_rage, auto-capturé par OpenReplay) n'est
// PAS dans cette liste prédéfinie : il faut d'abord créer, dans le
// tableau de bord OpenReplay, une Métrique personnalisée (Cards > Nouvelle
// métrique > Problèmes > "Click Rage"), puis renseigner son identifiant
// de série dans OPENREPLAY_SERIE_RAGE_CLICKS pour que ce script crée
// l'alerte correspondante. Sans cette variable, l'alerte rage clicks est
// simplement ignorée (avec un message explicite), jamais fabriquée au hasard.

const url = requis("OPENREPLAY_URL");
const email = requis("OPENREPLAY_EMAIL");
const motDePasse = requis("OPENREPLAY_MOT_DE_PASSE");
const projetId = requis("OPENREPLAY_PROJECT_ID");
const webhookUrl = process.env.OPENREPLAY_WEBHOOK_URL ?? "";
const serieRageClicks = process.env.OPENREPLAY_SERIE_RAGE_CLICKS ?? "";

function requis(nom) {
  const valeur = process.env[nom];
  if (!valeur) {
    console.error(`Variable manquante : ${nom}`);
    process.exit(1);
  }
  return valeur;
}

async function connecter() {
  const reponse = await fetch(`${url}/api/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: motDePasse }),
  });
  if (!reponse.ok) {
    throw new Error(`Connexion refusée (${reponse.status}) : vérifiez OPENREPLAY_EMAIL / OPENREPLAY_MOT_DE_PASSE.`);
  }
  const corps = await reponse.json();
  const jeton = corps?.data?.jwt ?? corps?.jwt;
  if (!jeton) {
    throw new Error("Jeton introuvable dans la réponse de connexion : l'API a peut-être changé de forme.");
  }
  return jeton;
}

async function appelerAlertes(jeton, chemin, methode, corps) {
  const reponse = await fetch(`${url}${chemin}`, {
    method: methode,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${jeton}`,
    },
    body: corps ? JSON.stringify(corps) : undefined,
  });
  return reponse;
}

// Essaie /v2/api puis /api : voir la limite connue en tête de fichier.
async function listerAlertes(jeton) {
  for (const base of [`/v2/api/${projetId}/alerts`, `/api/${projetId}/alerts`]) {
    const reponse = await appelerAlertes(jeton, base, "GET");
    if (reponse.ok) {
      const corps = await reponse.json();
      return { base, alertes: corps?.data ?? [] };
    }
  }
  throw new Error(
    "Impossible de lister les alertes sur /v2/api ou /api : le chemin a changé sur votre version. " +
      "Créez une alerte manuellement dans l'interface puis inspectez la requête réseau pour trouver le bon chemin.",
  );
}

function notification(nom, description, metrique) {
  return {
    name: nom,
    description,
    active: true,
    detectionMethod: "threshold",
    change: "change",
    query: { left: metrique, operator: ">", right: "0" },
    options: { currentPeriod: 15, previousPeriod: 15 },
    webhook: Boolean(webhookUrl),
    webhookInput: webhookUrl ? [webhookUrl] : [],
    slack: false,
    email: false,
  };
}

async function creerSiAbsente(jeton, base, alertesExistantes, alerte) {
  if (alertesExistantes.some((a) => a.name === alerte.name)) {
    console.log(`Déjà présente, ignorée : ${alerte.name}`);
    return;
  }
  const reponse = await appelerAlertes(jeton, base, "POST", alerte);
  if (!reponse.ok) {
    console.error(`Échec de création de "${alerte.name}" (${reponse.status}).`);
    return;
  }
  console.log(`Créée : ${alerte.name}`);
}

async function main() {
  const jeton = await connecter();
  const { base, alertes } = await listerAlertes(jeton);

  await creerSiAbsente(
    jeton,
    base,
    alertes,
    notification(
      "Pic d'erreurs JavaScript",
      "Alerte MIDAS ERP : hausse des erreurs JavaScript côté navigateur.",
      "errors.javascript.count",
    ),
  );

  await creerSiAbsente(
    jeton,
    base,
    alertes,
    notification(
      "Pic d'erreurs backend",
      "Alerte MIDAS ERP : hausse des erreurs applicatives côté serveur.",
      "errors.backend.count",
    ),
  );

  if (serieRageClicks) {
    await creerSiAbsente(
      jeton,
      base,
      alertes,
      notification(
        "Pic de rage clicks",
        "Alerte MIDAS ERP : hausse des rage clicks (friction ergonomique).",
        serieRageClicks,
      ),
    );
  } else {
    console.log(
      "OPENREPLAY_SERIE_RAGE_CLICKS absente : alerte rage clicks non créée (voir l'en-tête du script).",
    );
  }
}

main().catch((erreur) => {
  console.error(erreur.message);
  process.exit(1);
});
