import { creerVerificateurRegistre } from "./registre-cache";

// Option payante (hébergement supplémentaire : événements à venir et
// informations générales affichés publiquement), distincte du module
// Pages publiques de base. Activation automatique : suit la souscription
// enregistrée au registre central (options_abonnement), voir
// src/lib/registre-cache.ts pour la logique de vérification et de repli.
export const portfolioActif = creerVerificateurRegistre(
  (corps) => (corps as { options?: string[] }).options?.includes("portfolio_vitrine"),
  "VITRINE_PORTFOLIO_ACTIVE",
);
