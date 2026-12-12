import type { BriefRow, ChecklistEntry, QuestionOut } from "@/lib/engine";

export type ExportFormat = "markdown" | "text" | "whatsapp";
export interface ExportData {
  packName: string;
  brief: BriefRow[];
  checklist: (ChecklistEntry & { done: boolean })[];
  questions: QuestionOut[];
}
export interface Include { brief: boolean; checklist: boolean; questions: boolean }

export function buildExport(fmt: ExportFormat, d: ExportData, inc: Include): string {
  const head = (t: string) => (fmt === "markdown" ? `## ${t}` : fmt === "whatsapp" ? `*${t}*` : t.toUpperCase());
  const bold = (t: string) => (fmt === "markdown" ? `**${t}**` : fmt === "whatsapp" ? `*${t}*` : t);
  const title = `Draft brief (${d.packName})`;
  const out = [fmt === "markdown" ? `# ${title}` : bold(title)];
  if (inc.brief) {
    out.push("", head("Brief"));
    for (const r of d.brief) out.push(`- ${bold(`${r.label}:`)} ${r.value ?? `To be confirmed${r.note ? ` (${r.note})` : ""}`}`);
  }
  if (inc.checklist) {
    out.push("", head("Checklist"));
    for (const c of d.checklist) out.push(`${fmt === "whatsapp" ? (c.done ? "✅" : "⬜") : `- [${c.done ? "x" : " "}]`} ${c.text}`);
  }
  if (inc.questions) {
    out.push("", head("Questions for the client"));
    out.push(...(d.questions.length ? d.questions.map((q, i) => `${i + 1}. ${q.text}`) : ["Nothing left to ask."]));
  }
  return out.join("\n");
}
