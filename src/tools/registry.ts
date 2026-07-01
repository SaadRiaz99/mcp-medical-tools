// Central tool registry. Every tool module exports a function that registers
// its tools against an McpServer using the shared ToolContext.
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { loadSeed, MemoryStore } from "../store/memoryStore.js";
import { AuditLogger } from "../audit/logger.js";
import { patientTools } from "./patient.js";
import { appointmentTools } from "./appointment.js";
import { prescriptionTools } from "./prescription.js";
import { symptomTools } from "./symptoms.js";
import { labTools } from "./lab.js";
import { eligibilityTools } from "./eligibility.js";
import { telehealthTools } from "./telehealth.js";

export interface ToolContext {
  store: MemoryStore;
  audit: AuditLogger;
}

export type ToolModule = (server: McpServer, ctx: ToolContext) => void;

export const allToolModules: ToolModule[] = [
  patientTools,
  appointmentTools,
  prescriptionTools,
  symptomTools,
  labTools,
  eligibilityTools,
  telehealthTools
];

export async function buildContext(dataDir: string, logDir: string): Promise<ToolContext> {
  const store = new MemoryStore();
  await loadSeed(store, dataDir);
  const audit = new AuditLogger({ logDir, dataDir });
  return { store, audit };
}
