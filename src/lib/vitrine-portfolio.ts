// Option payante (hébergement supplémentaire : événements à venir et
// informations générales affichés publiquement), distincte du module
// Pages publiques de base. Activée par client via VITRINE_PORTFOLIO_ACTIVE,
// injecté au conteneur à l'installation.
export function portfolioActif(): boolean {
  return process.env.VITRINE_PORTFOLIO_ACTIVE === "true";
}
