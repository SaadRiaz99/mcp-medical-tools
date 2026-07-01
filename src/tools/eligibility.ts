// Insurance eligibility and prior authorization tools.
import { z } from "zod";
import type { ToolModule } from "./registry.js";
import { requireRole, requireUser, WRITE_ACCESS } from "../auth/rbac.js";
import type { PriorAuthRequest } from "../types.js";

export const eligibilityTools: ToolModule = (server, ctx) => {
  server.registerTool(
    "check_eligibility",
    {
      title: "Check eligibility",
      description: "Verify insurance coverage and copay for a given payer and procedure code.",
      inputSchema: z.object({
        userId: z.string(),
        patientId: z.string(),
        procedure: z.string()
      })
    },
    async (input) => {
      const user = requireUser(ctx.store, input.userId);
      requireRole(user, WRITE_ACCESS);
      const patient = ctx.store.patients.get(input.patientId);
      if (!patient) {
        return { content: [{ type: "text", text: `Patient ${input.patientId} not found.` }] };
      }
      const rule = ctx.store.insuranceRules.find(
        (r) =>
          r.payer.toLowerCase() === patient.insurance.payer.toLowerCase() &&
          r.procedure.toUpperCase() === input.procedure.toUpperCase()
      );
      if (!rule) {
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(
                {
                  payer: patient.insurance.payer,
                  procedure: input.procedure,
                  covered: false,
                  note: "No rule found in policy table; manual verification required."
                },
                null,
                2
              )
            }
          ]
        };
      }
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                payer: rule.payer,
                procedure: rule.procedure,
                covered: rule.covered,
                copayUsd: rule.copayUsd,
                requiresPriorAuth: rule.requiresPriorAuth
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
    "create_prior_authorization_request",
    {
      title: "Create prior authorization",
      description: "Submit a prior authorization request for a procedure on behalf of a patient.",
      inputSchema: z.object({
        userId: z.string(),
        patientId: z.string(),
        procedure: z.string(),
        clinicalJustification: z.string()
      })
    },
    async (input) => {
      const user = requireUser(ctx.store, input.userId);
      requireRole(user, WRITE_ACCESS);
      const patient = ctx.store.patients.get(input.patientId);
      if (!patient) {
        return { content: [{ type: "text", text: `Patient ${input.patientId} not found.` }] };
      }
      const req: PriorAuthRequest = {
        id: ctx.store.nextId("pa"),
        patientId: patient.id,
        procedure: input.procedure,
        status: "submitted",
        submittedAt: new Date().toISOString()
      };
      ctx.store.priorAuths.set(req.id, req);
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                confirmation: "prior auth submitted",
                request: req,
                clinicalJustification: input.clinicalJustification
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
