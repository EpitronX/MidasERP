// Géocodage via Nominatim (OpenStreetMap), gratuit et sans clé. Mis en
// cache dans la table Lieux (colonne geocodeLe) : un lieu n'est géocodé
// qu'une seule fois. Respecte la politique d'usage de Nominatim (un
// User-Agent identifié, une requête à la fois, pas d'appel en boucle).

const USER_AGENT = "MIDAS-Radar-des-plateaux/1.0 (contact via midas-erp)";

export interface ResultatGeocodage {
  latitude: number;
  longitude: number;
}

export async function geocoderAdresse(
  adresse: string,
): Promise<ResultatGeocodage | null> {
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("q", adresse);
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("limit", "1");

  const reponse = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
  if (!reponse.ok) return null;

  const resultats = (await reponse.json()) as Array<{ lat: string; lon: string }>;
  if (resultats.length === 0) return null;

  return {
    latitude: parseFloat(resultats[0].lat),
    longitude: parseFloat(resultats[0].lon),
  };
}
