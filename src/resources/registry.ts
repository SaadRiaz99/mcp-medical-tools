import { ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { ToolContext } from "../tools/registry.js";

export function registerResources(server: McpServer, ctx: ToolContext): void {
  const patientTemplate = new ResourceTemplate("mco://patients/{patientId}", {
    list: async () => ({
      resources: [...ctx.store.patients.values()].map(p => ({
        uri: `mco://patients/${p.id}`,
        name: `Patient: ${p.firstName} ${p.lastName}`,
        description: `MRN: ${p.mrn}, DOB: ${p.dob}`,
        mimeType: "application/json"
      }))
    })
  });
  server.registerResource(
    "patient",
    patientTemplate,
    { description: "Patient demographics and insurance information", mimeType: "application/json" },
    async (uri, variables) => {
      const patient = ctx.store.patients.get(variables.patientId as string);
      if (!patient) throw new Error(`Patient ${variables.patientId} not found`);
      return { contents: [{ uri: uri.href, mimeType: "application/json", text: JSON.stringify(patient, null, 2) }] };
    }
  );

  const patientHistoryTemplate = new ResourceTemplate("mco://patients/{patientId}/history", {
    list: async () => ({
      resources: [...ctx.store.patients.values()].map(p => ({
        uri: `mco://patients/${p.id}/history`,
        name: `History: ${p.firstName} ${p.lastName}`,
        description: "Conditions, medications, and appointments",
        mimeType: "application/json"
      }))
    })
  });
  server.registerResource(
    "patient-history",
    patientHistoryTemplate,
    { description: "Clinical history: conditions, active medications, allergies, and appointments", mimeType: "application/json" },
    async (uri, variables) => {
      const patient = ctx.store.patients.get(variables.patientId as string);
      if (!patient) throw new Error(`Patient ${variables.patientId} not found`);
      const appointments = [...ctx.store.appointments.values()].filter(a => a.patientId === patient.id);
      return {
        contents: [{
          uri: uri.href, mimeType: "application/json",
          text: JSON.stringify({
            patient: `${patient.firstName} ${patient.lastName}`,
            conditions: patient.conditions,
            activeMedications: patient.activeMedications,
            allergies: patient.allergies,
            appointments
          }, null, 2)
        }]
      };
    }
  );

  const labTemplate = new ResourceTemplate("mco://patients/{patientId}/labs", {
    list: async () => ({
      resources: [...ctx.store.patients.values()].map(p => ({
        uri: `mco://patients/${p.id}/labs`,
        name: `Labs: ${p.firstName} ${p.lastName}`,
        description: "Recent lab results",
        mimeType: "application/json"
      }))
    })
  });
  server.registerResource(
    "patient-labs",
    labTemplate,
    { description: "Lab results for a patient, most recent first", mimeType: "application/json" },
    async (uri, variables) => {
      const patient = ctx.store.patients.get(variables.patientId as string);
      if (!patient) throw new Error(`Patient ${variables.patientId} not found`);
      const results = ctx.store.labResults
        .filter(r => r.patientId === patient.id)
        .sort((a, b) => b.collectedAt.localeCompare(a.collectedAt));
      return {
        contents: [{ uri: uri.href, mimeType: "application/json", text: JSON.stringify(results, null, 2) }]
      };
    }
  );

  const providerTemplate = new ResourceTemplate("mco://providers/{providerId}", {
    list: async () => ({
      resources: [...ctx.store.providers.values()].map(p => ({
        uri: `mco://providers/${p.id}`,
        name: `Provider: ${p.name}`,
        description: `Specialty: ${p.specialty}`,
        mimeType: "application/json"
      }))
    })
  });
  server.registerResource(
    "provider",
    providerTemplate,
    { description: "Provider information and available appointment slots", mimeType: "application/json" },
    async (uri, variables) => {
      const provider = ctx.store.providers.get(variables.providerId as string);
      if (!provider) throw new Error(`Provider ${variables.providerId} not found`);
      return { contents: [{ uri: uri.href, mimeType: "application/json", text: JSON.stringify(provider, null, 2) }] };
    }
  );

  const appointmentTemplate = new ResourceTemplate("mco://appointments/{appointmentId}", {
    list: async () => ({
      resources: [...ctx.store.appointments.values()].map(a => ({
        uri: `mco://appointments/${a.id}`,
        name: `Appointment: ${a.id}`,
        description: `Patient ${a.patientId} with provider ${a.providerId} on ${a.datetime}`,
        mimeType: "application/json"
      }))
    })
  });
  server.registerResource(
    "appointment",
    appointmentTemplate,
    { description: "Appointment details including status and reason", mimeType: "application/json" },
    async (uri, variables) => {
      const appt = ctx.store.appointments.get(variables.appointmentId as string);
      if (!appt) throw new Error(`Appointment ${variables.appointmentId} not found`);
      return { contents: [{ uri: uri.href, mimeType: "application/json", text: JSON.stringify(appt, null, 2) }] };
    }
  );

  const drugTemplate = new ResourceTemplate("mco://drugs/{drugName}", {
    list: async () => ({
      resources: [...ctx.store.drugCatalog.values()].map(d => ({
        uri: `mco://drugs/${encodeURIComponent(d.name)}`,
        name: `Drug: ${d.name}`,
        description: `Class: ${d.class}`,
        mimeType: "application/json"
      }))
    })
  });
  server.registerResource(
    "drug",
    drugTemplate,
    { description: "Drug catalog information including class and common dosages", mimeType: "application/json" },
    async (uri, variables) => {
      const drug = ctx.store.drugCatalog.get((variables.drugName as string).toLowerCase());
      if (!drug) throw new Error(`Drug ${variables.drugName} not found`);
      return { contents: [{ uri: uri.href, mimeType: "application/json", text: JSON.stringify(drug, null, 2) }] };
    }
  );

  const summaryTemplate = new ResourceTemplate("mco://summary/{patientId}", {
    list: async () => ({
      resources: [...ctx.store.patients.values()].map(p => ({
        uri: `mco://summary/${p.id}`,
        name: `Summary: ${p.firstName} ${p.lastName}`,
        description: "Comprehensive clinical summary",
        mimeType: "application/json"
      }))
    })
  });
  server.registerResource(
    "clinical-summary",
    summaryTemplate,
    { description: "Comprehensive clinical summary: demographics, history, labs, prescriptions", mimeType: "application/json" },
    async (uri, variables) => {
      const patient = ctx.store.patients.get(variables.patientId as string);
      if (!patient) throw new Error(`Patient ${variables.patientId} not found`);
      const appointments = [...ctx.store.appointments.values()].filter(a => a.patientId === patient.id);
      const labs = ctx.store.labResults.filter(r => r.patientId === patient.id).sort((a, b) => b.collectedAt.localeCompare(a.collectedAt));
      const prescriptions = [...ctx.store.prescriptions.values()].filter(rx => rx.patientId === patient.id);
      const priorAuths = [...ctx.store.priorAuths.values()].filter(pa => pa.patientId === patient.id);
      return {
        contents: [{
          uri: uri.href, mimeType: "application/json",
          text: JSON.stringify({
            patient: {
              id: patient.id, mrn: patient.mrn,
              name: `${patient.firstName} ${patient.lastName}`,
              dob: patient.dob, gender: patient.gender,
              insurance: patient.insurance
            },
            conditions: patient.conditions,
            allergies: patient.allergies,
            activeMedications: patient.activeMedications,
            appointments,
            recentLabs: labs.slice(0, 20),
            prescriptions,
            priorAuths
          }, null, 2)
        }]
      };
    }
  );
}
