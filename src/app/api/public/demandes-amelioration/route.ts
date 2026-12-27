// Alias de compatibilité : implémentation réelle sous /api/public/v1 (D1,
// versionnement API). Conservé pour ne pas casser les clés API déjà
// émises avant ce changement ; à retirer après une période de
// dépréciation communiquée aux intégrateurs (voir /api/public/docs).
export { GET, POST } from "../v1/demandes-amelioration/route";
