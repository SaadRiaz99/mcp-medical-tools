import { Server } from "@modelcontextprotocol/sdk/server";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio";
import { z } from "zod";

const toolDefinitions = [
  {
    name: "search_patient",
    description: "Search for a patient by name, DOB, or MRN",
    inputSchema: z
      .object({
        name: z.string().optional(),
        dob: z.string().optional(),
        mrn: z.string().optional()
      })
      .refine((params) => params.mrn !== undefined || (params.name !== undefined && params.dob !== undefined), {
        message: "Require either mrn or both name and dob."
      })
  },
  {
    name: "book_appointment",
    description: "Book an appointment for a patient with a provider",
    inputSchema: z.object({
      patientId: z.string(),
      providerId: z.string(),
      datetime: z.string(),
      reason: z.string().optional()
    })
  },
  {
    name: "create_prescription",
    description: "Create a prescription for a patient",
    inputSchema: z.object({
      patientId: z.string(),
      medication: z.string(),
      dosage: z.string(),
      frequency: z.string()
    })
  },
  {
    name: "check_drug_interaction",
    description: "Check for interactions among a list of medications",
    inputSchema: z.object({
      drugs: z.array(z.string())
    })
  },
  {
    name: "analyze_symptoms",
    description: "Analyze patient symptoms and suggest likely next steps",
    inputSchema: z.object({
      symptoms: z.string(),
      age: z.number().optional(),
      medicalHistory: z.string().optional()
    })
  }
];

const server = new Server(
  {
    name: "mco-healthcare-mcp",
    version: "0.1.0"
  },
  {
    capabilities: {
      tools: {}
    }
  }
);

server.setRequestHandler("tools/list", async () => {
  return {
    tools: toolDefinitions.map((tool) => ({
      name: tool.name,
      description: tool.description
    }))
  };
});

server.setRequestHandler("tools/call", async (request) => {
  const { name, input } = request.params;

  if (name === "search_patient") {
    const params = toolDefinitions[0].inputSchema.parse(input);
    return {
      content: [
        {
          type: "text",
          text: `Search received for patient ${params.mrn ?? `${params.name} / ${params.dob}`}. Returning placeholder data.`
        }
      ]
    };
  }

  if (name === "book_appointment") {
    const params = toolDefinitions[1].inputSchema.parse(input);
    return {
      content: [
        {
          type: "text",
          text: `Booked appointment for patient ${params.patientId} with provider ${params.providerId} at ${params.datetime}.`
        }
      ]
    };
  }

  if (name === "create_prescription") {
    const params = toolDefinitions[2].inputSchema.parse(input);
    return {
      content: [
        {
          type: "text",
          text: `Prescription created for patient ${params.patientId}: ${params.medication} ${params.dosage}, ${params.frequency}.`
        }
      ]
    };
  }

  if (name === "check_drug_interaction") {
    const params = toolDefinitions[3].inputSchema.parse(input);
    return {
      content: [
        {
          type: "text",
          text: `Checked drug interactions for: ${params.drugs.join(", ")}. No interactions found in placeholder logic.`
        }
      ]
    };
  }

  if (name === "analyze_symptoms") {
    const params = toolDefinitions[4].inputSchema.parse(input);
    return {
      content: [
        {
          type: "text",
          text: `Symptoms analysis placeholder: ${params.symptoms}. Recommend triage and follow-up.`
        }
      ]
    };
  }

  throw new Error(`Unknown tool: ${name}`);
});

const transport = new StdioServerTransport();

await server.connect(transport);
console.log("MCP server started on stdio transport.");
