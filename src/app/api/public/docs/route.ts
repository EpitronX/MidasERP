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

// Catalogue des événements webhook sortants (table webhooks_abonnements /
// webhooks_livraisons, fil "Poser les fondations critiques de l'ERP").
// Liste à garder synchronisée avec EVENEMENTS_WEBHOOK_DISPONIBLES
// (src/lib/validation.ts) : les deux décrivent le même périmètre fermé, ce
// fichier ne l'importe pas pour rester indépendant du moment où cette
// fonctionnalité fusionne sur main.
const EVENEMENTS_WEBHOOK_DOCUMENTES = ["evenements.cree", "billets.cree"] as const;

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
      version: "1.0.0",
      description:
        "API par jeton (Bearer, voir POST /api/cles-api/jeton), scopée par " +
        `table et droit (${SCOPES_API_PUBLIQUE_DISPONIBLES.join(", ")}). ` +
        "Périmètre v1, volontairement restreint : Événements, Lieux et " +
        "Billets en lecture/écriture, Contacts en lecture seule, plus un " +
        "canal de demandes de mise à jour/amélioration ouvert à toute " +
        "clé valide.",
    },
    servers: [{ url: "/api/public" }],
    security: [{ jetonApiPublique: [] }],
    components: {
      securitySchemes: {
        jetonApiPublique: {
          type: "http",
          scheme: "bearer",
          description:
            "Jeton obtenu via POST /api/cles-api/jeton (registre central), valide 1h.",
        },
        signatureWebhook: {
          type: "apiKey",
          in: "header",
          name: "X-Midas-Signature",
          description:
            "HMAC-SHA256 du corps JSON brut de la livraison, avec le secret " +
            "généré à la création de l'abonnement (POST /api/webhooks/abonnements, " +
            "réservé à l'administrateur). Vérifiez cette signature avant de traiter " +
            "l'événement : voir l'exemple n8n dans la description de /webhooks ci-dessous.",
        },
      },
      schemas: {
        Evenement: z.toJSONSchema(evenementSchema),
        Lieu: z.toJSONSchema(lieuSchema),
        Billet: z.toJSONSchema(billetSchema),
        Contact: z.toJSONSchema(contactSchema),
        DemandeAmelioration: z.toJSONSchema(demandeAmeliorationSchema),
        EvenementWebhook: {
          type: "object",
          description:
            "Enveloppe commune à tout événement webhook livré (le détail de " +
            "`donnees` varie selon `evenement`, voir le catalogue ci-dessous).",
          properties: {
            evenement: {
              type: "string",
              enum: EVENEMENTS_WEBHOOK_DOCUMENTES,
              description: "Type de l'événement, voir /webhooks pour le détail de chacun.",
            },
            horodatage: { type: "string", format: "date-time" },
            donnees: { type: "object" },
          },
          required: ["evenement", "horodatage", "donnees"],
        },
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
    // Webhooks sortants (champ natif OpenAPI 3.1, pour les décrire comme
    // des requêtes que MIDAS envoie, plutôt que comme des routes qu'il
    // expose). Abonnement : POST/GET /api/webhooks/abonnements, PATCH/DELETE
    // /api/webhooks/abonnements/{id} (réservés à l'administrateur, en
    // dehors du périmètre jeton/scope de l'API publique ci-dessus — on y
    // enregistre une URL cible, les types d'événements souhaités et on
    // reçoit un secret affiché une seule fois). Idéal pour un workflow n8n :
    // collez l'URL du nœud "Webhook" (ou "Webhook" trigger) de n8n comme
    // URL d'abonnement, et le secret dans un nœud de vérification en amont
    // de votre logique :
    //
    //   const attendu = crypto
    //     .createHmac("sha256", SECRET)
    //     .update(corpsBrutDeLaRequete)
    //     .digest("base64url");
    //   if (attendu !== $request.headers["x-midas-signature"]) {
    //     throw new Error("Signature invalide");
    //   }
    //
    // Livraison avec réessai automatique en cas d'échec (file d'attente,
    // voir le fil "Poser les fondations critiques de l'ERP") : un workflow
    // n8n peut donc répondre une erreur HTTP sans perdre l'événement.
    webhooks: {
      "evenements.cree": {
        post: {
          summary: "Un nouvel événement a été créé",
          security: [{ signatureWebhook: [] }],
          requestBody: {
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/EvenementWebhook" } },
            },
          },
          responses: {
            "200": { description: "Accusé de réception (tout code hors 2xx déclenche un réessai)" },
          },
        },
      },
      "billets.cree": {
        post: {
          summary: "Un nouveau billet a été créé",
          security: [{ signatureWebhook: [] }],
          requestBody: {
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/EvenementWebhook" } },
            },
          },
          responses: {
            "200": { description: "Accusé de réception (tout code hors 2xx déclenche un réessai)" },
          },
        },
      },
    },
  };

  return NextResponse.json(document);
}
