// Lab result retrieval and interpretation.
import { z } from "zod";
import type { ToolModule } from "./registry.js";
import { ANY_CLINICAL, requireRole, requireUser } from "../auth/rbac.js";
import type { LabResult } from "../types.js";

export const labTools: ToolModule = (server, ctx) => {
  server.registerTool(
    "get_recent_lab_results",
    {
      title: "Recent lab results",
      description: "Return the most recent lab results for a patient, optionally filtered by test name.",
      inputSchema: z.object({
        userId: z.string(),
        patientId: z.string(),
        test: z.string().optional(),
        limit: z.number().int().positive().max(50).optional()
      })
    },
    async (input) => {
      const user = requireUser(ctx.store, input.userId);
      requireRole(user, ANY_CLINICAL);
      const patient = ctx.store.patients.get(input.patientId);
      if (!patient) {
        return { content: [{ type: "text", text: `Patient ${input.patientId} not found.` }] };
      }
      const limit = input.limit ?? 10;
      let results = ctx.store.labResults
        .filter((r) => r.patientId === patient.id)
        .filter((r) => !input.test || r.test.toLowerCase().includes(input.test.toLowerCase()))
        .sort((a, b) => b.collectedAt.localeCompare(a.collectedAt))
        .slice(0, limit);
      return {
        content: [{ type: "text", text: JSON.stringify(results, null, 2) }]
      };
    }
  );

  server.registerTool(
    "analyze_lab_results",
    {
      title: "Analyze lab results",
      description:
        "Summarize a patient's lab results: counts, abnormal flags, critical values, and a short narrative.",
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
      const results: LabResult[] = ctx.store.labResults.filter(
        (r) => r.patientId === patient.id
      );
      const abnormal = results.filter((r) => r.flagged !== "normal");
      const critical = results.filter((r) => r.flagged === "critical");
      const narrative = abnormal.length === 0
        ? `All ${results.length} result(s) within reference range.`
        : `${abnormal.length} of ${results.length} result(s) outside reference range.` +
          (critical.length ? ` ${critical.length} critical value(s) require attention.` : "");
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              { total: results.length, abnormal, critical, narrative },
              null,
              2
            )
          }
        ]
      };
    }
  );
};
