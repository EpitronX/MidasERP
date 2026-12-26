import Stripe from "stripe";

// Lazy, comme src/db/index.ts : ne lit STRIPE_SECRET_KEY qu'au premier
// usage réel, jamais à l'évaluation du module, pour ne pas faire échouer
// le build ou tout autre déploiement où Stripe n'est pas (encore) configuré.
let instance: Stripe | undefined;

export function stripeConfigure(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY);
}

export function obtenirStripe(): Stripe {
  if (!instance) {
    const cle = process.env.STRIPE_SECRET_KEY;
    if (!cle) {
      throw new Error("STRIPE_SECRET_KEY n'est pas défini");
    }
    instance = new Stripe(cle);
  }
  return instance;
}
