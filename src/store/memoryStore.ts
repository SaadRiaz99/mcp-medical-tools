// In-memory data store. Seeded from JSON files at startup. Mutations (booking,
// prescription, prior-auth) write through to the in-memory objects only; the
// process is the source of truth for the lifetime of the server. This is
// intentionally a development scaffold — see README.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type {
  Appointment,
  Drug,
  DrugInteraction,
  InsuranceRule,
  LabResult,
  Patient,
  PriorAuthRequest,
  Provider,
  Prescription,
  SymptomRule,
  TelehealthSession,
  User
} from "../types.js";

export class MemoryStore {
  users: Map<string, User> = new Map();
  patients: Map<string, Patient> = new Map();
  // index by MRN for fast lookup
  patientsByMrn: Map<string, string> = new Map();
  providers: Map<string, Provider> = new Map();
  appointments: Map<string, Appointment> = new Map();
  drugCatalog: Map<string, Drug> = new Map();
  drugInteractions: DrugInteraction[] = [];
  labResults: LabResult[] = [];
  insuranceRules: InsuranceRule[] = [];
  symptomRules: SymptomRule[] = [];
  prescriptions: Map<string, Prescription> = new Map();
  priorAuths: Map<string, PriorAuthRequest> = new Map();
  telehealthSessions: Map<string, TelehealthSession> = new Map();

  // monotonic counter for generated IDs
  private counter = 1;

  nextId(prefix: string): string {
    return `${prefix}-${Date.now().toString(36)}-${this.counter++}`;
  }
}

export async function loadSeed(store: MemoryStore, dataDir: string): Promise<void> {
  const [users, patients, providers, appointments, drugs, labResults, insurance, symptoms] =
    await Promise.all([
      readJson<User[]>(join(dataDir, "users.json")),
      readJson<Patient[]>(join(dataDir, "patients.json")),
      readJson<Provider[]>(join(dataDir, "providers.json")),
      readJson<Appointment[]>(join(dataDir, "appointments.json")),
      readJson<{
        catalog: Drug[];
        interactions: DrugInteraction[];
      }>(join(dataDir, "drugs.json")),
      readJson<LabResult[]>(join(dataDir, "labResults.json")),
      readJson<InsuranceRule[]>(join(dataDir, "insurance.json")),
      readJson<SymptomRule[]>(join(dataDir, "symptoms.json"))
    ]);

  for (const u of users) store.users.set(u.id, u);
  for (const p of patients) {
    store.patients.set(p.id, p);
    store.patientsByMrn.set(p.mrn, p.id);
  }
  for (const p of providers) store.providers.set(p.id, p);
  for (const a of appointments) store.appointments.set(a.id, a);
  for (const d of drugs.catalog) store.drugCatalog.set(d.name.toLowerCase(), d);
  store.drugInteractions = drugs.interactions;
  for (const l of labResults) store.labResults.push(l);
  for (const i of insurance) store.insuranceRules.push(i);
  for (const s of symptoms) store.symptomRules.push(s);
}

async function readJson<T>(path: string): Promise<T> {
  const text = await readFile(path, "utf8");
  return JSON.parse(text) as T;
}
