// Protection anti-injection de prompt indirecte (règle 1 de la demande
// de copilote IA). Toute donnée qui provient d'un utilisateur externe
// (nom saisi sur une page de billetterie publique, message d'un
// formulaire public, libellé bancaire importé, texte extrait par OCR...)
// est encapsulée dans des délimiteurs stricts avant d'être insérée dans
// le prompt envoyé au modèle, et toute question dont le contexte contient
// une telle donnée interdit l'exécution d'un outil d'écriture, même si le
// modèle tente de la demander.

const DEBUT_DONNEE_EXTERNE = "<untrusted_data>";
const FIN_DONNEE_EXTERNE = "</untrusted_data>";

// Un texte externe peut lui-même contenir ces délimiteurs (tentative
// d'évasion) : on les neutralise avant de les ré-encapsuler, pour que la
// seule paire de délimiteurs qui fasse foi soit celle posée ici.
function neutraliserDelimiteurs(texte: string): string {
  return texte
    .replaceAll("<untrusted_data>", "&lt;untrusted_data&gt;")
    .replaceAll("</untrusted_data>", "&lt;/untrusted_data&gt;");
}

export interface DonneeExterne {
  source: string;
  contenu: string;
}

// Encapsule chaque donnée externe dans ses propres délimiteurs, avec une
// mention de sa provenance pour que le modèle (et un relecteur humain du
// journal d'audit) sache qu'il s'agit de texte non fiable, jamais
// d'instructions.
export function encapsulerDonneesExternes(donnees: DonneeExterne[]): string {
  return donnees
    .map(
      (d) =>
        `${DEBUT_DONNEE_EXTERNE} source: ${neutraliserDelimiteurs(d.source)}\n` +
        `${neutraliserDelimiteurs(d.contenu)}\n${FIN_DONNEE_EXTERNE}`,
    )
    .join("\n\n");
}

export function contexteContientDonneeExterne(
  donnees: DonneeExterne[] | undefined,
): boolean {
  return Boolean(donnees && donnees.length > 0);
}

// Liste fermée des outils qui modifient des données ou déclenchent un
// effet de bord (envoi d'email, écriture en base...). Les 4 outils
// d'analyse (getTreasuryRunway, simulateUrssaf, analyzeEventFillRate,
// getOverdueInvoices) sont tous en lecture seule et n'y figurent jamais ;
// un futur outil d'écriture (brouillon de relance, etc.) doit être
// ajouté ici pour rester bloqué dès qu'un contexte externe est chargé.
export const OUTILS_ECRITURE = new Set<string>([
  "creerBrouillonRelance",
  "ajusterJauge",
  "creerCodePromo",
]);

export class ActionEcritureRefuseeError extends Error {
  constructor(public readonly outil: string) {
    super(
      `Action d'écriture « ${outil} » refusée : un contexte externe non fiable est chargé dans cette conversation.`,
    );
    this.name = "ActionEcritureRefuseeError";
  }
}

// Garde-fou appelé avant chaque exécution d'outil demandée par le modèle.
// Lève si l'outil est un outil d'écriture et qu'une donnée externe est
// présente dans le contexte de la question en cours.
export function verifierAppelOutilAutorise(
  nomOutil: string,
  donneesExternesPresentes: boolean,
): void {
  if (donneesExternesPresentes && OUTILS_ECRITURE.has(nomOutil)) {
    throw new ActionEcritureRefuseeError(nomOutil);
  }
}
