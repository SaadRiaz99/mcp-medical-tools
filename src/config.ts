// Environment configuration and role-permission policy.
import { resolve } from "node:path";
import type { Role } from "./types.js";

export interface ServerConfig {
  logDir: string;
  dataDir: string;
}

export function loadConfig(): ServerConfig {
  return {
    logDir: resolve(process.env.LOG_DIR ?? "logs"),
    dataDir: resolve(process.env.DATA_DIR ?? "src/data")
  };
}

// Tools declare a required role. A tool with `requiredRole: undefined` is
// available to any authenticated clinical user. Write actions tighten this.
export const CLINICAL_ROLES: Role[] = [
  "clinician",
  "nurse",
  "receptionist",
  "pharmacist",
  "admin"
];

export function isClinicalRole(role: Role | undefined): boolean {
  return role !== undefined && CLINICAL_ROLES.includes(role);
}
