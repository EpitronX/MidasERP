// Client MCP côté orchestration : se connecte (transport stdio) au
// serveur d'outils métiers (src/scripts/mcp-serveur-metier.ts) lancé en
// sous-processus, liste ses outils pour les exposer à Ollama, et exécute
// les appels d'outil validés. Une connexion par requête du copilote
// (processus jetable, coût négligeable face à un appel de modèle local).
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

export interface OutilMcp {
  name: string;
  description: string;
  inputSchema: unknown;
}

export class ClientOutilsMetier {
  private client: Client;
  private transport: StdioClientTransport;

  constructor() {
    // Chemins résolus depuis process.cwd() (répertoire de travail /app,
    // en développement comme dans l'image Docker "runner", voir
    // Dockerfile) : new URL(import.meta.url) pointerait vers le fichier
    // une fois regroupé par le bundler Next.js, à un emplacement qui ne
    // correspond plus à l'arborescence source.
    const cheminTsx = path.join(process.cwd(), "node_modules/.bin/tsx");
    const cheminServeur = path.join(
      process.cwd(),
      "src/scripts/mcp-serveur-metier.ts",
    );
    this.transport = new StdioClientTransport({
      command: cheminTsx,
      args: [cheminServeur],
    });
    this.client = new Client({ name: "midas-erp-copilote", version: "1.0.0" });
  }

  async connecter(): Promise<void> {
    await this.client.connect(this.transport);
  }

  async listerOutils(): Promise<OutilMcp[]> {
    const { tools } = await this.client.listTools();
    return tools.map((t) => ({
      name: t.name,
      description: t.description ?? "",
      inputSchema: t.inputSchema,
    }));
  }

  async appelerOutil(nom: string, parametres: unknown): Promise<string> {
    const resultat = await this.client.callTool({
      name: nom,
      arguments: (parametres ?? {}) as Record<string, unknown>,
    });
    const contenu = resultat.content as Array<{ type: string; text?: string }>;
    const texte = contenu
      .filter((c) => c.type === "text")
      .map((c) => c.text ?? "")
      .join("\n");
    if (resultat.isError) {
      throw new Error(texte || `L'outil ${nom} a renvoyé une erreur.`);
    }
    return texte;
  }

  async fermer(): Promise<void> {
    await this.client.close();
  }
}
