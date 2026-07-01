// Patient lookup and history tools.
import { z } from "zod";
import type { ToolModule } from "./registry.js";
import { ANY_CLINICAL, requireRole, requireUser } from "../auth/rbac.js";

export const patientTools: ToolModule = (server, ctx) => {
  server.registerTool(
    "search_patient",
    {
      title: "Search patient",
      description: "Search for a patient by MRN, or by first/last name plus DOB.",
      inputSchema: z.object({
        userId: z.string(),
        mrn: z.string().optional(),
        firstName: z.string().optional(),
        lastName: z.string().optional(),
        dob: z.string().optional()
      })
    },
    async (input) => {
      const user = requireUser(ctx.store, input.userId);
      requireRole(user, ANY_CLINICAL);
      const patientIdByMrn = input.mrn ? ctx.store.patientsByMrn.get(input.mrn) : undefined;
      const patient = (patientIdByMrn ? ctx.store.patients.get(patientIdByMrn) : undefined)
        ?? [...ctx.store.patients.values()].find((p) => {
          if (input.mrn) return p.mrn === input.mrn;
          const nameMatch =
            (!input.firstName || p.firstName.toLowerCase() === input.firstName.toLowerCase()) &&
            (!input.lastName || p.lastName.toLowerCase() === input.lastName.toLowerCase());
          const dobMatch = !input.dob || p.dob === input.dob;
          return nameMatch && dobMatch;
        });

      if (!patient) {
        return {
          content: [{ type: "text", text: "No patient found matching the given criteria." }]
        };
      }

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                patientId: patient.id,
                mrn: patient.mrn,
                name: `${patient.firstName} ${patient.lastName}`,
                dob: patient.dob,
                gender: patient.gender,
                insurance: patient.insurance
              },
              null,
              2
            )
          }
        ]
      };
    }
  );

  server.registerTool(
    "get_patient_history",
    {
      title: "Patient history",
      description:
        "Retrieve recent appointments, active medications, and conditions for a patient.",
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
      const appointments = [...ctx.store.appointments.values()].filter(
        (a) => a.patientId === patient.id
      );
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                patient: `${patient.firstName} ${patient.lastName}`,
                conditions: patient.conditions,
                activeMedications: patient.activeMedications,
                allergies: patient.allergies,
                appointments
              },
              null,
              2
            )
          }
        ]
      };
    }
  );
};
