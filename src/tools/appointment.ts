// Appointment scheduling tools.
import { z } from "zod";
import type { ToolModule } from "./registry.js";
import { ANY_CLINICAL, WRITE_ACCESS, requireRole, requireUser } from "../auth/rbac.js";
import type { Appointment } from "../types.js";

export const appointmentTools: ToolModule = (server, ctx) => {
  server.registerTool(
    "find_available_slots",
    {
      title: "Find available slots",
      description: "List currently available appointment slots, optionally filtered by specialty.",
      inputSchema: z.object({
        userId: z.string(),
        specialty: z.string().optional()
      })
    },
    async (input) => {
      const user = requireUser(ctx.store, input.userId);
      requireRole(user, ANY_CLINICAL);
      const providers = [...ctx.store.providers.values()].filter(
        (p) => !input.specialty || p.specialty.toLowerCase() === input.specialty.toLowerCase()
      );
      const slots = providers.flatMap((p) =>
        p.availableSlots.map((slot) => ({
          providerId: p.id,
          providerName: p.name,
          specialty: p.specialty,
          datetime: slot
        }))
      );
      return {
        content: [{ type: "text", text: JSON.stringify(slots, null, 2) }]
      };
    }
  );

  server.registerTool(
    "book_appointment",
    {
      title: "Book appointment",
      description: "Schedule a new appointment for a patient with a provider at a chosen slot.",
      inputSchema: z.object({
        userId: z.string(),
        patientId: z.string(),
        providerId: z.string(),
        datetime: z.string(),
        reason: z.string()
      })
    },
    async (input) => {
      const user = requireUser(ctx.store, input.userId);
      requireRole(user, WRITE_ACCESS);
      const patient = ctx.store.patients.get(input.patientId);
      if (!patient) {
        return { content: [{ type: "text", text: `Patient ${input.patientId} not found.` }] };
      }
      const provider = ctx.store.providers.get(input.providerId);
      if (!provider) {
        return { content: [{ type: "text", text: `Provider ${input.providerId} not found.` }] };
      }
      if (!provider.availableSlots.includes(input.datetime)) {
        return {
          content: [
            {
              type: "text",
              text: `Slot ${input.datetime} not available for ${provider.name}.`
            }
          ]
        };
      }
      const appt: Appointment = {
        id: ctx.store.nextId("a"),
        patientId: patient.id,
        providerId: provider.id,
        datetime: input.datetime,
        reason: input.reason,
        status: "scheduled"
      };
      ctx.store.appointments.set(appt.id, appt);
      provider.availableSlots = provider.availableSlots.filter((s) => s !== input.datetime);
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({ confirmation: "appointment booked", appointment: appt }, null, 2)
          }
        ]
      };
    }
  );

  server.registerTool(
    "reschedule_appointment",
    {
      title: "Reschedule appointment",
      description: "Move an existing appointment to a new datetime on the same provider.",
      inputSchema: z.object({
        userId: z.string(),
        appointmentId: z.string(),
        datetime: z.string()
      })
    },
    async (input) => {
      const user = requireUser(ctx.store, input.userId);
      requireRole(user, WRITE_ACCESS);
      const appt = ctx.store.appointments.get(input.appointmentId);
      if (!appt) {
        return {
          content: [{ type: "text", text: `Appointment ${input.appointmentId} not found.` }]
        };
      }
      const provider = ctx.store.providers.get(appt.providerId);
      if (!provider || !provider.availableSlots.includes(input.datetime)) {
        return {
          content: [
            {
              type: "text",
              text: `New slot ${input.datetime} not available for ${provider?.name ?? "provider"}.`
            }
          ]
        };
      }
      provider.availableSlots = provider.availableSlots.filter((s) => s !== input.datetime);
      provider.availableSlots.push(appt.datetime);
      appt.datetime = input.datetime;
      return {
        content: [
          { type: "text", text: JSON.stringify({ confirmation: "rescheduled", appointment: appt }, null, 2) }
        ]
      };
    }
  );
};
