import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { ToolContext } from "../tools/registry.js";

export function registerPrompts(server: McpServer, ctx: ToolContext): void {

  server.registerPrompt(
    "patient-summary",
    {
      description: "Generate a comprehensive clinical summary for a patient, including demographics, conditions, medications, allergies, recent labs, and appointments.",
      argsSchema: {
        patientId: z.string().describe("The patient ID")
      }
    },
    async (args) => {
      const patient = ctx.store.patients.get(args.patientId);
      if (!patient) {
        return { messages: [{ role: "user", content: { type: "text", text: `Patient ${args.patientId} not found.` } }] };
      }
      const appointments = [...ctx.store.appointments.values()].filter(a => a.patientId === patient.id);
      const labs = ctx.store.labResults.filter(r => r.patientId === patient.id).sort((a, b) => b.collectedAt.localeCompare(a.collectedAt));
      const recentLabs = labs.slice(0, 5);
      const abnormalLabs = labs.filter(r => r.flagged !== "normal");
      return {
        messages: [{
          role: "user",
          content: {
            type: "text",
            text: [
              `## Patient Summary: ${patient.firstName} ${patient.lastName}`,
              ``,
              `**MRN:** ${patient.mrn}  |  **DOB:** ${patient.dob}  |  **Gender:** ${patient.gender}`,
              `**Insurance:** ${patient.insurance.payer} (ID: ${patient.insurance.memberId})`,
              ``,
              `### Conditions`,
              patient.conditions.length ? patient.conditions.map(c => `- ${c}`).join("\n") : "None recorded",
              ``,
              `### Allergies`,
              patient.allergies.length ? patient.allergies.map(a => `- ${a}`).join("\n") : "None recorded",
              ``,
              `### Active Medications`,
              patient.activeMedications.length ? patient.activeMedications.map(m => `- ${m}`).join("\n") : "None",
              ``,
              `### Recent Labs (${recentLabs.length})`,
              recentLabs.length ? recentLabs.map(l => `- ${l.test}: ${l.value} ${l.unit} (${l.flagged})`).join("\n") : "None",
              ``,
              `### Abnormal Flags`,
              abnormalLabs.length ? abnormalLabs.map(l => `- ${l.test}: ${l.value} ${l.unit} (**${l.flagged}**)`).join("\n") : "All results within normal range",
              ``,
              `### Upcoming Appointments`,
              appointments.filter(a => a.status === "scheduled").length
                ? appointments.filter(a => a.status === "scheduled").map(a => `- ${a.datetime}: ${a.reason}`).join("\n")
                : "None scheduled"
            ].join("\n")
          }
        }]
      };
    }
  );

  server.registerPrompt(
    "appointment-prep",
    {
      description: "Prepare for an upcoming patient appointment. Includes patient history, recent labs, active medications, and suggested discussion points.",
      argsSchema: {
        patientId: z.string().describe("The patient ID"),
        appointmentId: z.string().optional().describe("Specific appointment ID to focus on")
      }
    },
    async (args) => {
      const patient = ctx.store.patients.get(args.patientId);
      if (!patient) {
        return { messages: [{ role: "user", content: { type: "text", text: `Patient ${args.patientId} not found.` } }] };
      }
      const appt = args.appointmentId ? ctx.store.appointments.get(args.appointmentId) : null;
      const recentLabs = ctx.store.labResults.filter(r => r.patientId === patient.id).sort((a, b) => b.collectedAt.localeCompare(a.collectedAt)).slice(0, 5);
      return {
        messages: [{
          role: "user",
          content: {
            type: "text",
            text: [
              `## Appointment Preparation`,
              ``,
              `**Patient:** ${patient.firstName} ${patient.lastName} (MRN: ${patient.mrn})`,
              appt ? `**Appointment:** ${appt.datetime} — ${appt.reason}` : "",
              appt ? `**Provider ID:** ${appt.providerId}` : "",
              ``,
              `### Current Conditions`,
              patient.conditions.join(", ") || "None",
              ``,
              `### Active Medications`,
              patient.activeMedications.join(", ") || "None",
              ``,
              `### Allergies`,
              patient.allergies.join(", ") || "None",
              ``,
              `### Recent Labs`,
              recentLabs.length ? recentLabs.map(l => `- ${l.test}: ${l.value} ${l.unit} (ref: ${l.referenceLow}-${l.referenceHigh}, ${l.flagged})`).join("\n") : "No recent labs",
              ``,
              `### Discussion Points`,
              `1. Review current condition status`,
              patient.activeMedications.length ? `2. Medication adherence and refill needs` : "",
              recentLabs.some(l => l.flagged !== "normal") ? `3. Abnormal lab results — consider follow-up` : "",
              `4. Address any new symptoms or concerns`
            ].filter(Boolean).join("\n")
          }
        }]
      };
    }
  );

  server.registerPrompt(
    "prescription-check",
    {
      description: "Check a proposed new prescription against the patient's allergy list and existing medications for interactions.",
      argsSchema: {
        patientId: z.string().describe("The patient ID"),
        medication: z.string().describe("Name of the proposed medication"),
        dosage: z.string().describe("Dosage (e.g., 500mg)"),
        frequency: z.string().describe("Frequency (e.g., BID, daily)")
      }
    },
    async (args) => {
      const patient = ctx.store.patients.get(args.patientId);
      if (!patient) {
        return { messages: [{ role: "user", content: { type: "text", text: `Patient ${args.patientId} not found.` } }] };
      }
      const medLower = args.medication.toLowerCase();
      const allergyWarnings = patient.allergies.filter(a => medLower.includes(a.toLowerCase()));
      const drugInfo = ctx.store.drugCatalog.get(medLower);
      const allMeds = [medLower, ...patient.activeMedications.map(m => m.toLowerCase())];
      const interactionWarnings: string[] = [];
      for (let i = 0; i < allMeds.length; i++) {
        for (let j = i + 1; j < allMeds.length; j++) {
          const a = allMeds[i], b = allMeds[j];
          const match = ctx.store.drugInteractions.find(it =>
            (it.pair[0].toLowerCase() === a && it.pair[1].toLowerCase() === b) ||
            (it.pair[0].toLowerCase() === b && it.pair[1].toLowerCase() === a)
          );
          if (match) interactionWarnings.push(`- **${match.severity.toUpperCase()}** interaction: ${match.description}`);
        }
      }
      return {
        messages: [{
          role: "user",
          content: {
            type: "text",
            text: [
              `## Prescription Check`,
              ``,
              `**Patient:** ${patient.firstName} ${patient.lastName}`,
              `**Proposed:** ${args.medication} ${args.dosage}, ${args.frequency}`,
              ``,
              drugInfo ? `**Drug Class:** ${drugInfo.class}` : `**Note:** ${args.medication} not found in drug catalog.`,
              drugInfo ? `**Common Dosages:** ${drugInfo.commonDosages.join(", ")}` : "",
              ``,
              `### Allergy Check`,
              allergyWarnings.length
                ? `⚠️ **ALLERGY ALERT:** Patient is allergic to: ${allergyWarnings.join(", ")}`
                : "No known allergies to this medication",
              ``,
              `### Interaction Check`,
              interactionWarnings.length ? interactionWarnings.join("\n") : "No known interactions with current medications",
              ``,
              `### Current Medications`,
              patient.activeMedications.length ? patient.activeMedications.map(m => `- ${m}`).join("\n") : "None",
              ``,
              (interactionWarnings.length > 0 || allergyWarnings.length > 0)
                ? "**Action required:** Review warnings above before prescribing."
                : "**Clear to prescribe** — no warnings found."
            ].filter(Boolean).join("\n")
          }
        }]
      };
    }
  );

  server.registerPrompt(
    "morning-huddle",
    {
      description: "Generate a morning huddle overview of today's scheduled appointments across all providers."
    },
    async () => {
      const today = new Date().toISOString().slice(0, 10);
      const todayAppts = [...ctx.store.appointments.values()]
        .filter(a => a.datetime.startsWith(today) && a.status === "scheduled")
        .sort((a, b) => a.datetime.localeCompare(b.datetime));
      const byProvider = new Map<string, typeof todayAppts>();
      for (const a of todayAppts) {
        const list = byProvider.get(a.providerId) ?? [];
        list.push(a);
        byProvider.set(a.providerId, list);
      }
      const lines: string[] = [`# Morning Huddle — ${today}`, ``];
      let totalPatients = 0;
      for (const [providerId, appts] of byProvider) {
        const provider = ctx.store.providers.get(providerId);
        lines.push(`## ${provider?.name ?? providerId} (${provider?.specialty ?? "?"})`);
        lines.push(`Total: ${appts.length} appointment(s)`);
        for (const a of appts) {
          const p = ctx.store.patients.get(a.patientId);
          lines.push(`- **${a.datetime.slice(11, 16)}** — ${p ? `${p.firstName} ${p.lastName} (MRN: ${p.mrn})` : a.patientId} — ${a.reason}`);
          if (p?.activeMedications.length) lines.push(`  - Meds: ${p.activeMedications.join(", ")}`);
          if (p?.allergies.length) lines.push(`  - Allergies: ${p.allergies.join(", ")}`);
        }
        totalPatients += appts.length;
        lines.push(``);
      }
      if (totalPatients === 0) {
        lines.push("No appointments scheduled for today.");
      }
      return {
        messages: [{ role: "user", content: { type: "text", text: lines.join("\n") } }]
      };
    }
  );

  server.registerPrompt(
    "handoff",
    {
      description: "Generate an end-of-shift handoff summary for one or more patients, including outstanding issues and action items.",
      argsSchema: {
        patientIds: z.string().describe("Comma-separated list of patient IDs to include in the handoff")
      }
    },
    async (args) => {
      const ids = args.patientIds.split(",").map(s => s.trim());
      const sections: string[] = [`# End-of-Shift Handoff`, ``, `**Generated:** ${new Date().toISOString()}`, ``];
      for (const pid of ids) {
        const patient = ctx.store.patients.get(pid);
        if (!patient) {
          sections.push(`## Patient ${pid} — *Not found*`, ``);
          continue;
        }
        const appointments = [...ctx.store.appointments.values()].filter(a => a.patientId === pid && a.status !== "cancelled");
        const criticalLabs = ctx.store.labResults.filter(r => r.patientId === pid && r.flagged === "critical");
        const pendingRx = [...ctx.store.prescriptions.values()].filter(rx => rx.patientId === pid);
        const pendingAuths = [...ctx.store.priorAuths.values()].filter(pa => pa.patientId === pid && pa.status === "submitted");
        sections.push(`## ${patient.firstName} ${patient.lastName} (MRN: ${patient.mrn})`);
        sections.push(`**DOB:** ${patient.dob} | **Gender:** ${patient.gender}`);
        sections.push(``);
        sections.push(`### Conditions`);
        sections.push(patient.conditions.length ? patient.conditions.map(c => `- ${c}`).join("\n") : "None recorded");
        sections.push(``);
        sections.push(`### Active Medications`);
        sections.push(patient.activeMedications.length ? patient.activeMedications.map(m => `- ${m}`).join("\n") : "None");
        sections.push(``);
        if (criticalLabs.length) {
          sections.push(`### Critical Labs`);
          criticalLabs.forEach(l => sections.push(`- ${l.test}: ${l.value} ${l.unit} (collected ${l.collectedAt})`));
          sections.push(``);
        }
        if (pendingRx.length) {
          sections.push(`### Recent Prescriptions`);
          pendingRx.slice(-3).forEach(rx => sections.push(`- ${rx.medication} ${rx.dosage}, ${rx.frequency} (${rx.createdAt.slice(0, 10)})`));
          sections.push(``);
        }
        if (pendingAuths.length) {
          sections.push(`### Pending Prior Authorizations`);
          pendingAuths.forEach(pa => sections.push(`- ${pa.procedure} (submitted ${pa.submittedAt.slice(0, 10)})`));
          sections.push(``);
        }
        sections.push(`---`, ``);
      }
      return {
        messages: [{ role: "user", content: { type: "text", text: sections.join("\n") } }]
      };
    }
  );

  server.registerPrompt(
    "lab-review",
    {
      description: "Generate a narrative review of a patient's lab results, highlighting abnormalities and trends.",
      argsSchema: {
        patientId: z.string().describe("The patient ID")
      }
    },
    async (args) => {
      const patient = ctx.store.patients.get(args.patientId);
      if (!patient) {
        return { messages: [{ role: "user", content: { type: "text", text: `Patient ${args.patientId} not found.` } }] };
      }
      const labs = ctx.store.labResults.filter(r => r.patientId === patient.id).sort((a, b) => b.collectedAt.localeCompare(a.collectedAt));
      const total = labs.length;
      const abnormal = labs.filter(r => r.flagged !== "normal");
      const critical = labs.filter(r => r.flagged === "critical");
      const normal = labs.filter(r => r.flagged === "normal");
      return {
        messages: [{
          role: "user",
          content: {
            type: "text",
            text: [
              `## Lab Review: ${patient.firstName} ${patient.lastName}`,
              ``,
              `**Total Results:** ${total}  |  **Abnormal:** ${abnormal.length}  |  **Critical:** ${critical.length}  |  **Normal:** ${normal.length}`,
              ``,
              critical.length ? [
                `### Critical Values`,
                critical.map(l => `- **${l.test}:** ${l.value} ${l.unit} (ref: ${l.referenceLow}-${l.referenceHigh}) — collected ${l.collectedAt}`).join("\n"),
                ``
              ].join("\n") : "",
              abnormal.filter(l => l.flagged !== "critical").length ? [
                `### Abnormal (Non-Critical)`,
                abnormal.filter(l => l.flagged !== "critical").map(l => `- **${l.test}:** ${l.value} ${l.unit} (${l.flagged}, ref: ${l.referenceLow}-${l.referenceHigh})`).join("\n"),
                ``
              ].join("\n") : "",
              normal.length ? [
                `### Normal Results`,
                normal.map(l => `- ${l.test}: ${l.value} ${l.unit}`).join("\n")
              ].join("\n") : "No normal results recorded.",
              ``,
              `### Summary`,
              total === 0 ? "No lab results on record." :
              abnormal.length === 0 ? "All results within normal reference ranges." :
              `**${abnormal.length} of ${total} result(s)** fall outside reference range. ${critical.length ? `${critical.length} critical value(s) require immediate attention.` : "Follow-up recommended for abnormal values."}`
            ].filter(Boolean).join("\n")
          }
        }]
      };
    }
  );
}
