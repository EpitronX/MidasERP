import Stripe from "stripe";
import { estSentinelleEnv } from "@/lib/env";

// Lazy, comme src/db/index.ts : ne lit STRIPE_SECRET_KEY qu'au premier
// usage reel, jamais a l'evaluation du module, pour ne pas faire echouer
// le build ou tout autre deploiement ou Stripe n'est pas (encore) configure.
let instance: Stripe | undefined;

function cleStripe(): string | undefined {
  const cle = process.env.STRIPE_SECRET_KEY;
  if (typeof cle !== "string") return undefined;
  const nettoyee = cle.trim();
  if (nettoyee === "" || estSentinelleEnv(nettoyee)) return undefined;
  return nettoyee;
}

export function stripeConfigure(): boolean {
  return cleStripe() !== undefined;
}

export function obtenirStripe(): Stripe {
  if (!instance) {
    const cle = cleStripe();
    if (!cle) {
      throw new Error(
        "STRIPE_SECRET_KEY n'est pas defini (ou valeur placeholder). Le paiement en ligne est desactive.",
      );
    }
    instance = new Stripe(cle);
  }
  return instance;
}
