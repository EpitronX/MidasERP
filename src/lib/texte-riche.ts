// Texte enrichi minimal, volontairement pas un éditeur HTML complet :
// gras (**x**), italique (*x*), paragraphes (ligne vide) et listes à puces
// (ligne commençant par "- "). Tout le texte est échappé avant
// transformation : impossible d'injecter du HTML/JS depuis le contenu
// saisi, ce qui est indispensable puisque ces pages sont publiques et non
// authentifiées.
function echapperHtml(texte: string): string {
  return texte
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function transformerLigne(ligne: string): string {
  return echapperHtml(ligne)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>");
}

export function rendreTexteRiche(contenu: string): string {
  const paragraphes = contenu.trim().split(/\n\s*\n/);

  return paragraphes
    .map((paragraphe) => {
      const lignes = paragraphe.split("\n").filter((ligne) => ligne.trim() !== "");
      const estListe = lignes.every((ligne) => ligne.trim().startsWith("- "));

      if (estListe && lignes.length > 0) {
        const items = lignes
          .map((ligne) => `<li>${transformerLigne(ligne.trim().slice(2))}</li>`)
          .join("");
        return `<ul>${items}</ul>`;
      }

      return `<p>${lignes.map(transformerLigne).join("<br />")}</p>`;
    })
    .join("\n");
}

// Valide qu'une URL de photo est soit un fichier uploadé via
// /api/pages-publiques/upload (chemin relatif /uploads/..., jamais de
// traversée de chemin), soit une URL http(s) externe simple — jamais un
// schéma exécutable (javascript:, data:, etc.).
export function urlPhotoValide(url: string): boolean {
  if (/^\/uploads\/[a-zA-Z0-9-]+\.(jpg|png|webp|gif)$/.test(url)) {
    return true;
  }
  try {
    const analysee = new URL(url);
    return analysee.protocol === "https:" || analysee.protocol === "http:";
  } catch {
    return false;
  }
}
