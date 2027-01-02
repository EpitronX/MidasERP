// Chatter (fil d'activité + commentaires internes, choix D-CHAT1 : posé sur
// les 5 fiches métier principales dès cette version). entiteType est la clé
// polymorphe stockée dans chatter_messages (voir src/db/schema-metier.ts) ;
// cette table associe chaque type à la table de droits (src/lib/autorisation.ts)
// qui dit qui peut lire la fiche, donc lire et écrire dans son chatter.
export const CHATTER_ENTITES = {
  contact: "contacts",
  adherent: "adherents",
  artiste: "artistes",
  evenement: "evenements",
  paiement: "paiements",
} as const;

export type ChatterEntiteType = keyof typeof CHATTER_ENTITES;

export function estEntiteChatterValide(
  valeur: string,
): valeur is ChatterEntiteType {
  return valeur in CHATTER_ENTITES;
}

// Le chatter d'une fiche suit le droit de lecture déjà accordé sur sa
// table : pas de matrice séparée à tenir à jour à chaque nouveau rôle.
export function tableDroitPour(entiteType: ChatterEntiteType): string {
  return CHATTER_ENTITES[entiteType];
}

// Mentions @utilisateur : l'éditeur insère le jeton `@[Nom affiché](id)`
// au moment où l'autrice choisit un nom dans la liste déroulante (voir
// src/components/chatter/editeur-message.tsx), jamais saisi à la main.
// Un nom seul ("@Dana") ne peut pas être associé de façon fiable à un
// compte (homonymes, nom partiel), d'où le jeton explicite plutôt qu'un
// simple "@" suivi de texte.
const MENTION_REGEX = /@\[([^\]]+)\]\(([0-9a-f-]{36})\)/gi;

export type SegmentCorpsMessage =
  | { type: "texte"; valeur: string }
  | { type: "mention"; utilisateurId: string; nomAffiche: string };

export function extraireIdsMentionnes(corps: string): string[] {
  const ids = new Set<string>();
  for (const correspondance of corps.matchAll(MENTION_REGEX)) {
    ids.add(correspondance[2].toLowerCase());
  }
  return [...ids];
}

// Découpe le corps en segments texte/mention, pour l'affichage (remplace
// le jeton brut par le nom affiché, stylé comme une mention).
export function segmenterCorpsMessage(corps: string): SegmentCorpsMessage[] {
  const segments: SegmentCorpsMessage[] = [];
  let curseur = 0;

  for (const correspondance of corps.matchAll(MENTION_REGEX)) {
    const index = correspondance.index ?? 0;
    if (index > curseur) {
      segments.push({ type: "texte", valeur: corps.slice(curseur, index) });
    }
    segments.push({
      type: "mention",
      nomAffiche: correspondance[1],
      utilisateurId: correspondance[2].toLowerCase(),
    });
    curseur = index + correspondance[0].length;
  }

  if (curseur < corps.length) {
    segments.push({ type: "texte", valeur: corps.slice(curseur) });
  }

  return segments;
}

export function jetonMention(utilisateurId: string, nomAffiche: string): string {
  return `@[${nomAffiche}](${utilisateurId})`;
}
