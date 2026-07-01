// Prescription and drug-interaction tools.
import { z } from "zod";
import type { ToolModule } from "./registry.js";
import {
  ANY_CLINICAL,
  PHARMACY_ACCESS,
  WRITE_ACCESS,
  requireRole,
  requireUser
} from "../auth/rbac.js";
import type { DrugInteraction, Prescription } from "../types.js";

export const prescriptionTools: ToolModule = (server, ctx) => {
  server.registerTool(
    "get_active_medications",
    {
      title: "Active medications",
      description: "Return the active medication list for a patient.",
      inputSchema: z.object({
        userId: z.string(),
        patientId: z.string()
      })
    },
    async (input) => {
      const user = requireUser(ctx.store, input.userId);
      requireRole(user, ANY_CLINICAL);
      const patient = ctx.store.patients.get(input.patientId);
      if (!patient) {
        return { content: [{ type: "text", text: `Patient ${input.patientId} not found.` }] };
      }
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              { patientId: patient.id, activeMedications: patient.activeMedications },
              null,
              2
            )
          }
        ]
      };
    }
  );

  server.registerTool(
    "check_drug_interaction",
    {
      title: "Check drug interactions",
      description:
        "Check for known interactions among a list of drugs and a patient's active medications.",
      inputSchema: z.object({
        userId: z.string(),
        patientId: z.string().optional(),
        drugs: z.array(z.string())
      })
    },
    async (input) => {
      const user = requireUser(ctx.store, input.userId);
      requireRole(user, PHARMACY_ACCESS);
      const pool = new Set(input.drugs.map((d) => d.toLowerCase()));
      if (input.patientId) {
        const patient = ctx.store.patients.get(input.patientId);
        if (patient) {
          for (const m of patient.activeMedications) pool.add(m.toLowerCase());
        }
      }
      const allDrugs = [...pool];
      const found: Array<DrugInteraction & { drugs: [string, string] }> = [];
      for (let i = 0; i < allDrugs.length; i++) {
        for (let j = i + 1; j < allDrugs.length; j++) {
          const a = allDrugs[i];
          const b = allDrugs[j];
          const match = ctx.store.drugInteractions.find((it) => {
            const [p1, p2] = it.pair;
            return (
              (p1.toLowerCase() === a && p2.toLowerCase() === b) ||
              (p1.toLowerCase() === b && p2.toLowerCase() === a)
            );
          });
          if (match) {
            found.push({ ...match, drugs: [a, b] });
          }
        }
      }
      return {
        content: [{ type: "text", text: JSON.stringify({ interactions: found }, null, 2) }]
      };
    }
  );

  server.registerTool(
    "create_prescription",
    {
      title: "Create prescription",
      description:
        "Record a new prescription for a patient. Surfaces allergy and interaction warnings before saving.",
      inputSchema: z.object({
        userId: z.string(),
        patientId: z.string(),
        medication: z.string(),
        dosage: z.string(),
        frequency: z.string()
      })
    },
    async (input) => {
      const user = requireUser(ctx.store, input.userId);
      requireRole(user, WRITE_ACCESS);
      const patient = ctx.store.patients.get(input.patientId);
      if (!patient) {
        return { content: [{ type: "text", text: `Patient ${input.patientId} not found.` }] };
      }
      const medLower = input.medication.toLowerCase();
      const warnings: string[] = [];
      for (const allergy of patient.allergies) {
        if (medLower.includes(allergy.toLowerCase())) {
          warnings.push(`ALLERGY: patient is allergic to ${allergy}.`);
        }
      }
      const candidate = [medLower, ...patient.activeMedications.map((m) => m.toLowerCase())];
      for (let i = 0; i < candidate.length; i++) {
        for (let j = i + 1; j < candidate.length; j++) {
          const a = candidate[i];
          const b = candidate[j];
          const match = ctx.store.drugInteractions.find((it) => {
            const [p1, p2] = it.pair;
            return (
              (p1.toLowerCase() === a && p2.toLowerCase() === b) ||
              (p1.toLowerCase() === b && p2.toLowerCase() === a)
            );
          });
          if (match) {
            warnings.push(
              `INTERACTION (${match.severity}): ${match.description} [${a} + ${b}]`
            );
          }
        }
      }
      const rx: Prescription = {
        id: ctx.store.nextId("rx"),
        patientId: patient.id,
        prescriberId: user.id,
        medication: input.medication,
        dosage: input.dosage,
        frequency: input.frequency,
        createdAt: new Date().toISOString()
      };
      ctx.store.prescriptions.set(rx.id, rx);
      patient.activeMedications.push(input.medication);
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              { prescription: rx, warnings, requiresAcknowledgement: warnings.length > 0 },
              null,
              2
            )
          }
        ]
      };
    }
  );
};
