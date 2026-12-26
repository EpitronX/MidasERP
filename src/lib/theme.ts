import { cookies } from "next/headers";

export type Theme = "clair" | "sombre";

// Mode clair/sombre (D6) : bascule manuelle, pour tous les utilisateurs,
// indépendante du palier. Mémorisée en cookie, clair par défaut.
export async function themeActuel(): Promise<Theme> {
  const magasinCookies = await cookies();
  return magasinCookies.get("theme")?.value === "sombre" ? "sombre" : "clair";
}
