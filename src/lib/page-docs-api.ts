// Page de documentation interactive de l'API publique (Phase 1, P1.10),
// servie sur /api/docs sans session. Scalar (open-source, CDN, aucune
// dependance npm) lit le document OpenAPI genere par /api/public/docs.

function echapperAttribut(valeur: string): string {
  return valeur
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function pageDocumentationApi(urlOpenApi: string): string {
  const url = echapperAttribut(urlOpenApi);
  return `<!doctype html>
<html lang="fr">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex" />
    <title>Documentation API publique MIDAS ERP</title>
  </head>
  <body>
    <script id="api-reference" data-url="${url}"></script>
    <script src="https://cdn.jsdelivr.net/npm/@scalar/api-reference"></script>
  </body>
</html>
`;
}
