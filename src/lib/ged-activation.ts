import { creerVerificateurRegistre } from "./registre-cache";

// GED (gestion électronique de documents) : réservée aux paliers Pro et
// Custom, argument commercial du passage au palier Pro. Le palier
// Essentiel/Découverte garde le fonctionnement actuel (PDF téléchargeables
// non classés, hors de ce module).
//
// Activation automatique : suit le palier du client enregistré au registre
// central (abonnements.palier), voir src/lib/registre-cache.ts pour la
// logique de vérification et de repli.
const PALIERS_GED = new Set(["pro", "custom"]);

export const gedActive = creerVerificateurRegistre((corps) => {
  const palier = (corps as { palier?: string }).palier;
  return palier ? PALIERS_GED.has(palier) : undefined;
}, "MODULE_GED_ACTIF");
