// Symptom triage and specialist suggestion. Rule-based; intended as a placeholder
// for a future LLM-backed implementation per the deep research report.
import { z } from "zod";
import type { ToolModule } from "./registry.js";
import { ANY_CLINICAL, requireRole, requireUser } from "../auth/rbac.js";
import type { SymptomRule } from "../types.js";

function matchRule(rules: SymptomRule[], text: string): SymptomRule | undefined {
  const lc = text.toLowerCase();
  // prefer the rule with the most keyword hits (more specific match wins)
  let best: { rule: SymptomRule; hits: number } | undefined;
  for (const rule of rules) {
    let hits = 0;
    for (const kw of rule.keywords) {
      if (lc.includes(kw.toLowerCase())) hits++;
    }
    if (hits > 0 && (!best || hits > best.hits)) {
      best = { rule, hits };
    }
  }
  return best?.rule;
}

export const symptomTools: ToolModule = (server, ctx) => {
  server.registerTool(
    "analyze_symptoms",
    {
      title: "Analyze symptoms",
      description:
        "Triage symptoms against a rule-based knowledge base. Returns urgency, suggested specialty, and guidance.",
      inputSchema: z.object({
        userId: z.string(),
        symptoms: z.string(),
        age: z.number().optional(),
        medicalHistory: z.string().optional()
      })
    },
    async (input) => {
      const user = requireUser(ctx.store, input.userId);
      requireRole(user, ANY_CLINICAL);
      const match = matchRule(ctx.store.symptomRules, input.symptoms);
      if (!match) {
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(
                {
                  urgency: "low",
                  specialty: "primary care",
                  guidance:
                    "No high-confidence match. Default to a primary care visit for further evaluation.",
                  confidence: "low"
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
                urgency: match.urgency,
                specialty: match.specialty,
                guidance: match.guidance,
                age: input.age,
                medicalHistory: input.medicalHistory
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
    "suggest_specialist",
    {
      title: "Suggest specialist",
      description: "Recommend a specialty for a brief problem description.",
      inputSchema: z.object({
        userId: z.string(),
        description: z.string()
      })
    },
    async (input) => {
      const user = requireUser(ctx.store, input.userId);
      requireRole(user, ANY_CLINICAL);
      const match = matchRule(ctx.store.symptomRules, input.description);
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                specialty: match?.specialty ?? "primary care",
                matchedOn: match?.keywords ?? []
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
