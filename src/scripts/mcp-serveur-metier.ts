#!/usr/bin/env tsx
// Serveur MCP exposant les fonctions métiers déterministes du copilote IA
// (règle 1 : le modèle de langage ne calcule jamais lui-même, il appelle
// ces outils validés par Zod et restitue leurs chiffres exacts). Lancé en
// sous-processus par src/lib/ia/mcp-client.ts (transport stdio), jamais
// appelé directement par une route HTTP.
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
// Imports relatifs (jamais l'alias "@/") : voir le commentaire en tête
// de src/lib/ia/requetes.ts, ce script tourne via tsx en production.
import {
  calculerRunwayTresorerie,
  simulerUrssaf,
  analyserRemplissageEvenement,
  detecterImpayes,
} from "../lib/ia/outils";
import {
  obtenirDonneesTresorerie,
  obtenirEcheancesOuvertes,
  obtenirEvenementsAVenirAvecRemplissage,
  obtenirEvenementAvecRemplissage,
} from "../lib/ia/requetes";

const serveur = new McpServer({
  name: "midas-erp-outils-metier",
  version: "1.0.0",
});

function contenuJson(valeur: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(valeur) }] };
}

serveur.registerTool(
  "getTreasuryRunway",
  {
    description:
      "Calcule le nombre de mois de trésorerie restants à partir du solde actuel, " +
      "de la moyenne des sorties mensuelles et des échéances connues à venir. " +
      "Lecture seule.",
    inputSchema: {},
  },
  async () => {
    const donnees = await obtenirDonneesTresorerie();
    return contenuJson(calculerRunwayTresorerie(donnees));
  },
);

serveur.registerTool(
  "simulateUrssaf",
  {
    description:
      "Simule, à titre indicatif seulement (taux non garantis, jamais une base de " +
      "paie définitive), les charges URSSAF/GUSO pour un montant brut donné. " +
      "Lecture seule, ne modifie aucune donnée.",
    inputSchema: {
      montantBrut: z.number().positive(),
      tauxChargesPatronales: z.number().min(0).max(1).optional(),
      tauxChargesSalariales: z.number().min(0).max(1).optional(),
    },
  },
  async ({ montantBrut, tauxChargesPatronales, tauxChargesSalariales }) => {
    return contenuJson(
      simulerUrssaf({ montantBrut, tauxChargesPatronales, tauxChargesSalariales }),
    );
  },
);

serveur.registerTool(
  "analyzeEventFillRate",
  {
    description:
      "Analyse le taux de remplissage d'un événement à venir (billets vendus / " +
      "capacité du lieu) et signale une anomalie si le remplissage est faible " +
      "alors que l'événement est proche. Sans evenementId, analyse tous les " +
      "événements à venir. Lecture seule.",
    inputSchema: { evenementId: z.string().uuid().optional() },
  },
  async ({ evenementId }) => {
    if (evenementId) {
      const evenement = await obtenirEvenementAvecRemplissage(evenementId);
      if (!evenement) {
        return {
          content: [{ type: "text" as const, text: "Événement introuvable." }],
          isError: true,
        };
      }
      return contenuJson(analyserRemplissageEvenement(evenement));
    }

    const evenements = await obtenirEvenementsAVenirAvecRemplissage();
    return contenuJson(evenements.map(analyserRemplissageEvenement));
  },
);

serveur.registerTool(
  "getOverdueInvoices",
  {
    description:
      "Liste les échéances dépassées (impayés) encore ouvertes, triées par " +
      "retard décroissant, avec le montant total en retard. Lecture seule.",
    inputSchema: {},
  },
  async () => {
    const echeancesOuvertes = await obtenirEcheancesOuvertes();
    return contenuJson(detecterImpayes(echeancesOuvertes));
  },
);

async function main() {
  const transport = new StdioServerTransport();
  await serveur.connect(transport);
}

main().catch((erreur) => {
  console.error("Erreur fatale du serveur MCP outils-métier :", erreur);
  process.exit(1);
});
