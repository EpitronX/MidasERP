// coord-polling.ts — Polling bus de coordination
// Projet : MidasERP

// Forcer l'encodage UTF-8 sur stdout/stderr (prévention mojibake capture console Windows cp1252)
process.stdout.setEncoding('utf8');
process.stderr.setEncoding('utf8');

// Configuration inline (remplace le module .coord/core/config-loader absent)
const config = {
  coordination: {
    bus: {
      max_queue_size: 1000,
    },
  },
};
const bus = config.coordination.bus;

export interface QueueItem {
  id: string;
  payload: unknown;
  retries: number;
}

const queue: QueueItem[] = [];

export function enqueue(item: QueueItem): void {
  if (queue.length >= bus.max_queue_size) {
    throw new Error("Bus saturé (max " + bus.max_queue_size + ")");
  }
  queue.push(item);
}

export function dequeue(): QueueItem | undefined {
  return queue.shift();
}

export function size(): number {
  return queue.length;
}

/**
 * Polling avec pattern récursif setTimeout + unref() pour compatibilité Node v26.
 * Le timer est détaché (unref) pour ne pas bloquer la sortie du processus.
 */
export async function poll(intervalMs: number = 1000): Promise<void> {
  async function tick(): Promise<void> {
    const item = dequeue();
    if (item) {
      try {
        // Traitement item
        console.log("Traitement", item.id);
      } catch (e) {
        item.retries += 1;
        if (item.retries < 3) {
          enqueue(item);
        } else {
          console.error("DLQ:", item.id, e);
        }
      }
    }

    // Recursive setTimeout with unref for Node v26 compatibility
    await new Promise<void>((resolve) => {
      const timer = setTimeout(() => {
        resolve();
        tick();
      }, intervalMs);
      timer.unref();
    });
  }

  await tick();
}

function isMainModule(): boolean {
  const scriptPath = process.argv[1];
  if (!scriptPath) return false;
  const normalizedScript = scriptPath.replace(/\\/g, "/");
  const normalizedUrl = import.meta.url
    .replace("file:///", "file://")
    .replace(/\\/g, "/");
  return normalizedUrl.endsWith(normalizedScript.replace(/^.*[\\/]/, ""));
}

if (isMainModule()) {
  poll().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
