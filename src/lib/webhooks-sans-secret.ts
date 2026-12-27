// Ne jamais renvoyer le secret d'un abonnement webhook après sa création
// (voir POST /api/webhooks/abonnements) : ce champ sert uniquement à signer
// les livraisons côté serveur.
export function sansSecret<T extends { secret: string }>(
  abonnement: T,
): Omit<T, "secret"> {
  const copie: Partial<T> = { ...abonnement };
  delete copie.secret;
  return copie as Omit<T, "secret">;
}
