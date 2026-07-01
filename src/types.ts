// Shared domain types for the healthcare MCP server.

export type Role =
  | "clinician"
  | "nurse"
  | "receptionist"
  | "pharmacist"
  | "admin";

export interface User {
  id: string;
  name: string;
  role: Role;
}

export interface Patient {
  id: string;
  mrn: string;
  firstName: string;
  lastName: string;
  dob: string;
  gender: string;
  allergies: string[];
  activeMedications: string[];
  conditions: string[];
  insurance: {
    payer: string;
    memberId: string;
  };
}

export interface Provider {
  id: string;
  name: string;
  specialty: string;
  availableSlots: string[];
}

export interface Appointment {
  id: string;
  patientId: string;
  providerId: string;
  datetime: string;
  reason: string;
  status: "scheduled" | "completed" | "cancelled";
}

export interface DrugInteraction {
  pair: [string, string];
  severity: "low" | "moderate" | "high";
  description: string;
}

export interface Drug {
  name: string;
  class: string;
  commonDosages: string[];
}

export interface LabResult {
  id: string;
  patientId: string;
  test: string;
  value: number;
  unit: string;
  referenceLow: number;
  referenceHigh: number;
  collectedAt: string;
  flagged: "normal" | "low" | "high" | "critical";
}

export interface InsuranceRule {
  payer: string;
  procedure: string;
  covered: boolean;
  copayUsd: number;
  requiresPriorAuth: boolean;
}

export interface SymptomRule {
  keywords: string[];
  urgency: "low" | "moderate" | "high" | "emergency";
  specialty: string;
  guidance: string;
}

export interface Prescription {
  id: string;
  patientId: string;
  prescriberId: string;
  medication: string;
  dosage: string;
  frequency: string;
  createdAt: string;
}

export interface PriorAuthRequest {
  id: string;
  patientId: string;
  procedure: string;
  status: "submitted" | "approved" | "denied" | "pending";
  submittedAt: string;
}

export interface TelehealthSession {
  id: string;
  patientId: string;
  providerId: string;
  url: string;
  scheduledFor: string;
}
