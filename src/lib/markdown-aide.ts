// Rendu Markdown minimal pour le centre d'aide (/aide), même principe de
// sécurité que src/lib/texte-riche.ts : tout le texte est échappé avant
// transformation, impossible d'injecter du HTML/JS. Supporte en plus les
// titres (#, ##, ###) et les liens [texte](url), nécessaires à de la
// documentation, en restant un sous-ensemble volontairement limité (pas de
// tableaux, pas d'images, pas de blocs de code imbriqués).
function echapperHtml(texte: string): string {
  return texte
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Seuls http(s) et les ancres internes sont autorisés dans un lien Markdown
// (jamais javascript:, data:, etc.), même garde que urlPhotoValide.
function lienAutorise(url: string): boolean {
  if (url.startsWith("/")) return true;
  try {
    const analysee = new URL(url);
    return analysee.protocol === "https:" || analysee.protocol === "http:";
  } catch {
    return false;
  }
}

function transformerLigne(ligne: string): string {
  const echappee = echapperHtml(ligne);
  return echappee
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/`(.+?)`/g, "<code>$1</code>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>")
    .replace(/\[(.+?)\]\((.+?)\)/g, (correspondance, texte: string, url: string) => {
      const urlDecodee = url.replace(/&amp;/g, "&");
      return lienAutorise(urlDecodee)
        ? `<a href="${url}">${texte}</a>`
        : texte;
    });
}

export function rendreMarkdownAide(contenu: string): string {
  const blocs = contenu.trim().split(/\n\s*\n/);

  return blocs
    .map((bloc) => {
      const titre = bloc.match(/^(#{1,3})\s+(.*)$/);
      if (titre) {
        const niveau = titre[1].length + 1; // "#" d'article = h1 réservé au titre de page
        return `<h${niveau}>${transformerLigne(titre[2])}</h${niveau}>`;
      }

      const lignes = bloc.split("\n").filter((ligne) => ligne.trim() !== "");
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
