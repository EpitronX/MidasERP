import { NextResponse } from "next/server";

// Clé publique VAPID, nécessaire côté navigateur pour créer l'abonnement
// push (PushManager.subscribe). Pas de donnée sensible : lisible par tout
// utilisateur authentifié ou non, seule la clé privée doit rester secrète.
export async function GET() {
  const clePublique = process.env.VAPID_PUBLIC_KEY ?? null;
  return NextResponse.json({ clePublique });
}
