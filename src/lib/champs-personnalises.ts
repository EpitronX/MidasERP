import { z } from "zod";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  champsPersonnalisesDefinitions,
  type champPersonnaliseEntiteEnum,
} from "@/db/schema-metier";

export type EntiteChampPersonnalise =
  (typeof champPersonnaliseEntiteEnum.enumValues)[number];

export type DefinitionChampPersonnalise = {
  cle: string;
  libelle: string;
  type: "texte" | "nombre" | "date" | "booleen" | "liste";
  options: string[] | null;
  obligatoire: boolean;
  ordre: number;
};

// Liste des définitions actives pour une entité, triées pour un rendu de
// formulaire stable. Appelée par les routes API d'écriture (validation) et
// par les pages de formulaire (rendu des champs).
export async function listerDefinitionsActives(
  entite: EntiteChampPersonnalise,
): Promise<DefinitionChampPersonnalise[]> {
  const lignes = await db
    .select()
    .from(champsPersonnalisesDefinitions)
    .where(eq(champsPersonnalisesDefinitions.entite, entite))
    .orderBy(asc(champsPersonnalisesDefinitions.ordre));

  return lignes
    .filter((ligne) => ligne.actif)
    .map((ligne) => ({
      cle: ligne.cle,
      libelle: ligne.libelle,
      type: ligne.type,
      options: Array.isArray(ligne.options)
        ? (ligne.options as string[])
        : null,
      obligatoire: ligne.obligatoire,
      ordre: ligne.ordre,
    }));
}

function schemaPourType(definition: DefinitionChampPersonnalise) {
  let schema: z.ZodTypeAny;
  switch (definition.type) {
    case "texte":
      schema = z.string().trim().max(2000);
      break;
    case "nombre":
      schema = z.number();
      break;
    case "date":
      schema = z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/, "Date invalide (AAAA-MM-JJ)");
      break;
    case "booleen":
      schema = z.boolean();
      break;
    case "liste":
      schema = z.enum(
        (definition.options && definition.options.length > 0
          ? definition.options
          : [""]) as [string, ...string[]],
      );
      break;
  }
  return definition.obligatoire ? schema : schema.nullable().optional();
}

// Récupère les définitions actives de l'entité et valide les valeurs
// reçues en une seule étape : à appeler depuis les routes API de
// création/modification de contacts, adhérents et événements.
export async function validerEtPreparerChampsPersonnalises(
  entite: EntiteChampPersonnalise,
  valeurs: unknown,
): Promise<
  { succes: true; donnees: Record<string, unknown> } | {
    succes: false;
    erreur: string;
  }
> {
  const definitions = await listerDefinitionsActives(entite);
  return validerChampsPersonnalises(definitions, valeurs);
}

// Construit un schéma Zod à partir des définitions actives et valide les
// valeurs reçues. Seules les clés connues (définitions actives) sont
// conservées dans le résultat : une valeur orpheline (définition retirée
// depuis) n'est pas réécrite mais n'est pas non plus rejetée en entrée,
// pour ne pas bloquer un formulaire qui renvoie l'existant sans le
// modifier.
export function validerChampsPersonnalises(
  definitions: DefinitionChampPersonnalise[],
  valeurs: unknown,
): { succes: true; donnees: Record<string, unknown> } | {
  succes: false;
  erreur: string;
} {
  const forme: Record<string, z.ZodTypeAny> = {};
  for (const definition of definitions) {
    forme[definition.cle] = schemaPourType(definition);
  }
  const schema = z.object(forme);
  const resultat = schema.safeParse(valeurs ?? {});
  if (!resultat.success) {
    return {
      succes: false,
      erreur: resultat.error.issues
        .map((i) => `${i.path.join(".")}: ${i.message}`)
        .join(", "),
    };
  }
  // Ne garder que les clés définies (pas undefined) pour un JSONB propre.
  const nettoye: Record<string, unknown> = {};
  for (const [cle, valeur] of Object.entries(resultat.data)) {
    if (valeur !== undefined) nettoye[cle] = valeur;
  }
  return { succes: true, donnees: nettoye };
}
