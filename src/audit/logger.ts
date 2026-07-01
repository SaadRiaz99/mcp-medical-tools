// Append-only JSON-line audit log. One entry per tool call.
// Writes to <logDir>/audit-<YYYY-MM-DD>.log. We hash the input payload so
// PHI is not written in plaintext.
import { createHash } from "node:crypto";
import { appendFile, mkdir, stat } from "node:fs/promises";
import { join } from "node:path";
import type { ServerConfig } from "../config.js";

export type AuditOutcome = "ok" | "denied" | "error";

export interface AuditEntry {
  timestamp: string;
  userId: string;
  tool: string;
  inputHash: string;
  outcome: AuditOutcome;
  durationMs: number;
  errorMessage?: string;
}

export class AuditLogger {
  private logDir: string;
  private currentDate: string = "";
  private currentPath: string = "";
  private writeQueue: Promise<void> = Promise.resolve();

  constructor(config: ServerConfig) {
    this.logDir = config.logDir;
  }

  private async ensureLogFile(): Promise<string> {
    const today = new Date().toISOString().slice(0, 10);
    if (today !== this.currentDate) {
      this.currentDate = today;
      await mkdir(this.logDir, { recursive: true });
      this.currentPath = join(this.logDir, `audit-${today}.log`);
      // touch the file
      try {
        await stat(this.currentPath);
      } catch {
        await appendFile(this.currentPath, "");
      }
    }
    return this.currentPath;
  }

  static hashInput(input: unknown): string {
    const json = JSON.stringify(input ?? {});
    return createHash("sha256").update(json).digest("hex").slice(0, 16);
  }

  record(entry: Omit<AuditEntry, "timestamp">): void {
    const fullEntry: AuditEntry = {
      ...entry,
      timestamp: new Date().toISOString()
    };
    // serialize writes so the log is not interleaved
    this.writeQueue = this.writeQueue
      .then(async () => {
        const path = await this.ensureLogFile();
        await appendFile(path, JSON.stringify(fullEntry) + "\n", "utf8");
      })
      .catch((err) => {
        // Audit failures must not crash the server; emit to stderr.
        console.error("[audit] write failed:", err);
      });
  }

  // Flush pending writes — call before server shutdown.
  async flush(): Promise<void> {
    await this.writeQueue;
  }
}
