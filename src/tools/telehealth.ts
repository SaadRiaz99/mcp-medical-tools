// Telehealth session creation and link delivery. Stand-in for Zoom/Teams/Doxy.me
// integration described in the report — we return a mock URL and queue the
// notification in memory.
import { z } from "zod";
import type { ToolModule } from "./registry.js";
import { WRITE_ACCESS, requireRole, requireUser } from "../auth/rbac.js";
import type { TelehealthSession } from "../types.js";

export const telehealthTools: ToolModule = (server, ctx) => {
  server.registerTool(
    "create_telehealth_session",
    {
      title: "Create telehealth session",
      description:
        "Create a telehealth video session for a patient/provider pair and return a joinable URL.",
      inputSchema: z.object({
        userId: z.string(),
        patientId: z.string(),
        providerId: z.string(),
        scheduledFor: z.string()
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
      const session: TelehealthSession = {
        id: ctx.store.nextId("th"),
        patientId: patient.id,
        providerId: provider.id,
        url: `https://telehealth.example.invalid/r/${ctx.store.nextId("r")}`,
        scheduledFor: input.scheduledFor
      };
      ctx.store.telehealthSessions.set(session.id, session);
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              { confirmation: "telehealth session created", session },
              null,
              2
            )
          }
        ]
      };
    }
  );

  server.registerTool(
    "send_telehealth_link",
    {
      title: "Send telehealth link",
      description: "Queue a telehealth session link for delivery to the patient (stub).",
      inputSchema: z.object({
        userId: z.string(),
        sessionId: z.string()
      })
    },
    async (input) => {
      const user = requireUser(ctx.store, input.userId);
      requireRole(user, WRITE_ACCESS);
      const session = ctx.store.telehealthSessions.get(input.sessionId);
      if (!session) {
        return {
          content: [{ type: "text", text: `Session ${input.sessionId} not found.` }]
        };
      }
      // Stub: real impl would call Twilio / WhatsApp / SMS.
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              { delivered: true, channel: "stub-sms", sessionId: session.id },
              null,
              2
            )
          }
        ]
      };
    }
  );
};
