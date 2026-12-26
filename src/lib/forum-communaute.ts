// Un message masqué reste en base (jamais supprimé) mais son contenu n'est
// rendu qu'à un modérateur ; le public et l'auteur voient un espace réservé.
export function contenuVisibleMessage(
  message: { contenu: string; masque: boolean },
  estModerateur: boolean,
): string | null {
  if (!message.masque) return message.contenu;
  return estModerateur ? message.contenu : null;
}
