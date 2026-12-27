import { NextResponse } from "next/server";
import { z } from "zod";
import {
  billetSchema,
  contactSchema,
  demandeAmeliorationSchema,
  evenementSchema,
  lieuSchema,
} from "@/lib/validation";
import { SCOPES_API_PUBLIQUE_DISPONIBLES } from "@/lib/api-publique-scopes";

// Document OpenAPI 3.1 généré depuis les schémas zod déjà utilisés pour
// valider les requêtes (D4) : reste synchronisé avec le code de
// validation, plutôt qu'une documentation écrite à la main qui s'en
// désynchroniserait. z.toJSONSchema est natif à Zod v4 (déjà une
// dépendance du projet), aucune bibliothèque OpenAPI supplémentaire
// n'est nécessaire.
export async function GET() {
  const document = {
    openapi: "3.1.0",
    info: {
      title: "API publique MIDAS ERP",
      version: "1.1.0",
      description:
        "API par jeton (Bearer, voir POST /api/cles-api/jeton), scopée par " +
        `table et droit (${SCOPES_API_PUBLIQUE_DISPONIBLES.join(", ")}). ` +
        "Périmètre v1, volontairement restreint : Événements, Lieux et " +
        "Billets en lecture/écriture, Contacts en lecture seule, plus un " +
        "canal de demandes de mise à jour/amélioration ouvert à toute " +
        "clé valide. Chemin canonique : /api/public/v1/*. L'ancien chemin " +
        "non versionné (/api/public/*, sans « v1 ») reste disponible en " +
        "alias le temps d'une période de dépréciation, afin de ne pas " +
        "casser les clés API déjà émises ; il sera retiré lors d'une " +
        "prochaine version majeure, annoncée à l'avance.",
    },
    servers: [
      { url: "/api/public/v1", description: "Chemin canonique (recommandé)" },
      { url: "/api/public", description: "Alias historique, non versionné (déprécié)" },
    ],
    security: [{ jetonApiPublique: [] }],
    components: {
      securitySchemes: {
        jetonApiPublique: {
          type: "http",
          scheme: "bearer",
          description:
            "Jeton obtenu via POST /api/cles-api/jeton (registre central), valide 1h.",
        },
      },
      schemas: {
        Evenement: z.toJSONSchema(evenementSchema),
        Lieu: z.toJSONSchema(lieuSchema),
        Billet: z.toJSONSchema(billetSchema),
        Contact: z.toJSONSchema(contactSchema),
        DemandeAmelioration: z.toJSONSchema(demandeAmeliorationSchema),
      },
    },
    paths: {
      "/evenements": {
        get: {
          summary: "Lister les événements",
          security: [{ jetonApiPublique: ["evenements:lecture"] }],
          responses: {
            "200": {
              description: "Liste des événements",
              content: {
                "application/json": {
                  schema: { type: "array", items: { $ref: "#/components/schemas/Evenement" } },
                },
              },
            },
          },
        },
        post: {
          summary: "Créer un événement",
          security: [{ jetonApiPublique: ["evenements:ecriture"] }],
          requestBody: {
            required: true,
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/Evenement" } },
            },
          },
          responses: { "201": { description: "Événement créé" } },
        },
      },
      "/lieux": {
        get: {
          summary: "Lister les lieux",
          security: [{ jetonApiPublique: ["lieux:lecture"] }],
          responses: {
            "200": {
              description: "Liste des lieux",
              content: {
                "application/json": {
                  schema: { type: "array", items: { $ref: "#/components/schemas/Lieu" } },
                },
              },
            },
          },
        },
      },
      "/billets": {
        get: {
          summary: "Lister les billets",
          security: [{ jetonApiPublique: ["billets:lecture"] }],
          responses: {
            "200": {
              description: "Liste des billets",
              content: {
                "application/json": {
                  schema: { type: "array", items: { $ref: "#/components/schemas/Billet" } },
                },
              },
            },
          },
        },
        post: {
          summary: "Créer un billet",
          security: [{ jetonApiPublique: ["billets:ecriture"] }],
          requestBody: {
            required: true,
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/Billet" } },
            },
          },
          responses: { "201": { description: "Billet créé" } },
        },
      },
      "/contacts": {
        get: {
          summary: "Lister les contacts (données personnelles, RGPD)",
          security: [{ jetonApiPublique: ["contacts:lecture"] }],
          responses: {
            "200": {
              description: "Liste des contacts",
              content: {
                "application/json": {
                  schema: { type: "array", items: { $ref: "#/components/schemas/Contact" } },
                },
              },
            },
          },
        },
      },
      "/demandes-amelioration": {
        post: {
          summary: "Signaler une demande de mise à jour ou d'amélioration",
          description: "Ouvert à toute clé API valide, quel que soit son scope.",
          security: [{ jetonApiPublique: [] }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/DemandeAmelioration" },
              },
            },
          },
          responses: { "201": { description: "Demande enregistrée" } },
        },
      },
    },
  };

  return NextResponse.json(document);
}
