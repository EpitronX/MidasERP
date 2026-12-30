// ACK Monitoring System
// Implements rate-limited monitoring for ACK confirmations using three strategies

import { promises as fs } from "fs";
import * as path from "path";
import * as winreg from "winreg"; // Windows registry API

// Configuration
export interface AckConfig {
  logPaths: string[];
  ackPatterns: RegExp[];
  registryKeys: string[];
  monitorDirs: string[];
  maxChecksPerMinute: number;
  backoffInitialDelay: number;
  maxBackoffDelay: number;
  jitterFactor: number;
}

// ACK Detection Result
export interface AckDetection {
  source: "log" | "registry" | "filesystem";
  timestamp: string;
  details: unknown;
  confirmationId?: string;
  message?: string;
}

// Rate Limiter with exponential backoff and jitter
class RateLimiter {
  private checkCount = 0;
  private lastReset = Date.now();
  private backoffDelay = 0;
  private consecutiveFailures = 0;

  constructor(
    private maxChecksPerMinute: number,
    private initialBackoff: number,
    private maxBackoff: number,
    private jitterFactor: number,
  ) {}

  async waitForSlot(): Promise<void> {
    const now = Date.now();
    const minuteAgo = now - 60000;

    // Reset counter if more than a minute passed
    if (this.lastReset < minuteAgo) {
      this.checkCount = 0;
      this.lastReset = now;
    }

    // Check if we've reached the rate limit
    if (this.checkCount >= this.maxChecksPerMinute) {
      const waitTime = Math.min(
        this.backoffDelay + Math.random() * this.jitterFactor * 1000,
        this.maxBackoff,
      );
      await new Promise((resolve) => setTimeout(resolve, waitTime));
      this.consecutiveFailures++;
      this.backoffDelay = Math.min(
        this.backoffDelay * 2 || this.initialBackoff,
        this.maxBackoff,
      );
    } else {
      this.checkCount++;
      this.consecutiveFailures = 0;
      this.backoffDelay = 0;
    }
  }

  resetBackoff(): void {
    this.consecutiveFailures = 0;
    this.backoffDelay = 0;
  }

  getStats(): { count: number; failures: number; backoffDelay: number } {
    return {
      count: this.checkCount,
      failures: this.consecutiveFailures,
      backoffDelay: this.backoffDelay,
    };
  }
}

// Log File Monitor
class LogMonitor {
  async scanLogFile(
    filePath: string,
    patterns: RegExp[],
  ): Promise<AckDetection[]> {
    try {
      const content = await fs.readFile(filePath, "utf8");
      const detections: AckDetection[] = [];

      // Split into lines and process each line
      const lines = content.split("\n");
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        for (const pattern of patterns) {
          const match = pattern.exec(line);
          if (match) {
            detections.push({
              source: "log",
              timestamp: new Date().toISOString(),
              details: { line: i + 1, text: line, match: match.groups },
              confirmationId: this.extractConfirmationId(line),
              message: line.trim(),
            });
          }
        }
      }
      return detections;
    } catch (error) {
      console.error(`Error reading log file ${filePath}:`, error);
      return [];
    }
  }

  private extractConfirmationId(line: string): string | undefined {
    // Extract confirmation/ACK ID from various formats
    const ackMatch = line.match(
      /(?:ACK|ACK\s+COORD1|confirmation)[\s]*([0-9a-zA-Z-]+)?/,
    );
    return ackMatch?.groups?.[0]?.trim();
  }

  async monitor(): Promise<AckDetection[]> {
    const detections: AckDetection[] = [];
    for (const logPath of [] /* await this.getLogFiles() */) {
      const found = await this.scanLogFile(
        logPath,
        [] /* this.config.ackPatterns */,
      );
      detections.push(...found);
    }
    return detections;
  }
}

// Registry Monitor
class RegistryMonitor {
  // winreg exporte le constructeur lui-même (module.exports = Registry) :
  // avec un import namespace, la valeur runtime est portée par `.default`.
  private readonly constructeur = winreg.default;

  private lireValeurs(
    hive: string,
    keyPath: string,
  ): Promise<Winreg.RegistryItem[]> {
    const cle = new this.constructeur({ hive, key: keyPath });
    return new Promise((resolve, reject) => {
      cle.values((err, items) => (err ? reject(err) : resolve(items)));
    });
  }

  async scanRegistry(keys: string[]): Promise<AckDetection[]> {
    const detections: AckDetection[] = [];

    for (const keyPath of keys) {
      try {
        const valeurs = await this.lireValeurs(winreg.HKLM, keyPath);
        for (const value of valeurs) {
          if (this.isAckValue(value.name, value.value)) {
            detections.push({
              source: "registry",
              timestamp: new Date().toISOString(),
              details: {
                key: keyPath,
                valueName: value.name,
                value: value.value,
              },
              confirmationId: this.extractRegistryAckId(value.value),
              message: `Registry update: ${value.name} = ${value.value}`,
            });
          }
        }
      } catch (error) {
        console.error(`Error accessing registry key ${keyPath}:`, error);
      }
    }
    return detections;
  }

  private isAckValue(name: string, value: unknown): boolean {
    const nameLower = name.toLowerCase();
    const valueStr = String(value).toLowerCase();

    // Check for ACK status indicators
    return (
      nameLower.includes("ack") ||
      nameLower.includes("acknowled") ||
      nameLower.includes("confirmed") ||
      valueStr.includes("ack") ||
      valueStr.includes("acknowledged") ||
      valueStr.includes("confirmed") ||
      valueStr.includes("true") ||
      valueStr.includes("success")
    );
  }

  private extractRegistryAckId(value: unknown): string | undefined {
    const valueStr = String(value);
    const match = valueStr.match(/ACK[:\s]*(\S+)/);
    return match?.[1];
  }

  async monitor(): Promise<AckDetection[]> {
    return this.scanRegistry([] /* this.config.registryKeys */);
  }
}

// File System Monitor
class FileSystemMonitor {
  async scanDirectory(dirPath: string): Promise<AckDetection[]> {
    const detections: AckDetection[] = [];

    try {
      const entries = await fs.readdir(dirPath, { withFileTypes: true });

      for (const entry of entries) {
        if (entry.isFile()) {
          if (entry.name.toLowerCase().endsWith(".ack")) {
            // New .ack file detected
            const content = await fs.readFile(
              path.join(dirPath, entry.name),
              "utf8",
            );
            detections.push({
              source: "filesystem",
              timestamp: new Date().toISOString(),
              details: {
                file: entry.name,
                path: path.join(dirPath, entry.name),
                content,
              },
              confirmationId: this.extractAckFromContent(content),
              message: `New ACK file created: ${entry.name}`,
            });
          }
        } else if (entry.isDirectory()) {
          // Recursive scan
          const subDetections = await this.scanDirectory(
            path.join(dirPath, entry.name),
          );
          detections.push(...subDetections);
        }
      }
    } catch (error) {
      console.error(`Error scanning directory ${dirPath}:`, error);
      return [];
    }

    return detections;
  }

  async monitor(): Promise<AckDetection[]> {
    const detections: AckDetection[] = [];
    for (const dir of [] /* this.config.monitorDirs */) {
      const found = await this.scanDirectory(dir);
      detections.push(...found);
    }
    return detections;
  }

  private extractAckFromContent(content: string): string | undefined {
    const match = content.match(/ACK[:\s]*(\S+)/);
    return match?.[1];
  }
}

// Main ACK Monitor
export class AckMonitor {
  private config: AckConfig;
  private rateLimiter: RateLimiter;
  private monitors: { name: string; monitor: () => Promise<AckDetection[]> }[];
  private lastDetectionTime = 0;

  constructor(config: Partial<AckConfig> = {}) {
    this.config = {
      logPaths: config.logPaths || [],
      ackPatterns: config.ackPatterns || [
        /\bACK\b/g,
        /acknowledge\b/gi,
        /\bconfirmed\b/gi,
        /\bvalidated\b/gi,
        /ACK\s+COORD1/g,
      ],
      registryKeys: config.registryKeys || [],
      monitorDirs: config.monitorDirs || [],
      maxChecksPerMinute: config.maxChecksPerMinute || 10,
      backoffInitialDelay: config.backoffInitialDelay || 1000,
      maxBackoffDelay: config.maxBackoffDelay || 30000,
      jitterFactor: config.jitterFactor || 1000,
    };

    this.rateLimiter = new RateLimiter(
      this.config.maxChecksPerMinute,
      this.config.backoffInitialDelay,
      this.config.maxBackoffDelay,
      this.config.jitterFactor,
    );

    this.monitors = [
      { name: "log", monitor: () => new LogMonitor().monitor() },
      { name: "registry", monitor: () => new RegistryMonitor().monitor() },
      { name: "filesystem", monitor: () => new FileSystemMonitor().monitor() },
    ];
  }

  async detectAck(): Promise<AckDetection[]> {
    const detections: AckDetection[] = [];

    // Wait for rate limit slot
    await this.rateLimiter.waitForSlot();

    // Run all monitors in parallel
    const monitorPromises = this.monitors.map(async ({ name, monitor }) => {
      try {
        const found = await monitor();
        console.log(`[${name}] Checked for ACKs`);
        return { name, detections: found };
      } catch (error) {
        console.error(`[${name}] Monitor error:`, error);
        return { name, detections: [] };
      }
    });

    const results = await Promise.allSettled(monitorPromises);

    for (const result of results) {
      if (result.status === "fulfilled" && result.value.detections.length > 0) {
        detections.push(...result.value.detections);
        this.lastDetectionTime = Date.now();
        this.rateLimiter.resetBackoff();
      }
    }

    return detections;
  }

  async runContinuous(
    onDetection: (detection: AckDetection) => void,
  ): Promise<void> {
    console.log("Starting ACK Monitor...");
    console.log(`Rate limit: ${this.config.maxChecksPerMinute} checks/minute`);
    console.log(
      `Backoff: ${this.config.backoffInitialDelay}ms initial, ${this.config.maxBackoffDelay}ms max`,
    );

    const continuous = async () => {
      try {
        const detections = await this.detectAck();

        for (const detection of detections) {
          console.log(`[ACK DETECTED]`);
          console.log(`Source: ${detection.source}`);
          console.log(`Timestamp: ${detection.timestamp}`);
          console.log(`Details:`, detection.details);
          console.log(`---`);
          onDetection?.(detection);
        }
      } catch (error) {
        console.error("Monitor error:", error);
      }

      // Continue monitoring
      setTimeout(continuous, 5000); // Check every 5 seconds
    };

    continuous();
  }
}

// Export default for use in other modules
export default AckMonitor;
