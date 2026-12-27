import { traiterRelancesDues } from "../lib/prospection";

// À exécuter périodiquement (planifié côté infrastructure, cf.
// traduire-vitrine.ts) : relance automatiquement les messages de
// prospection e-mail dus, et bascule en "relance_bloquee" (avec
// notification d'équipe) ceux des autres canaux qui ne peuvent pas être
// relancés automatiquement (D2/D3, D5).
//
// Usage : DATABASE_URL=... npm run prospection:verifier-relances

traiterRelancesDues()
  .then(() => process.exit(0))
  .catch((erreur) => {
    console.error(erreur);
    process.exit(1);
  });
