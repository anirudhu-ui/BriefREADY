export type Status = "confirmed" | "unclear" | "missing";
export type Priority = 1 | 2 | 3;
export type HitKind = "date" | "duration" | "money" | "responsibility" | "vague" | "hedge" | "pattern";

export interface Item {
  id: string;
  slot: string;
  label: string;
  status: Status;
  quote?: string;
  span?: [number, number]; // code-point offsets in the ORIGINAL text
  more?: { quote: string; span: [number, number]; reply?: boolean }[]; // extra mentions for list slots; reply = offsets are in the client's reply
  reason?: string;
  question?: string;
  why?: string;
  topic?: string;
  value?: string; // text typed by the user; wins over quote in the brief
  vague?: boolean;
  priority: Priority;
  source: "rule" | "llm" | "client-reply" | "user";
  edited?: boolean;
  origin?: "reply"; // span and quote point into the client's reply, not the original request
  previous?: { status: Status; quote?: string }; // what this point was before the reply settled it
}

// What a later message from the client does to the brief.
export type ChangeKind = "answers" | "changes" | "new" | "vague";
export interface Change {
  id: string;
  kind: ChangeKind;
  slot: string;
  label: string;
  quote: string; // the client's words, from the reply
  span: [number, number]; // offsets in the (accumulated) reply text
  previous?: string; // what the brief says now for this point
  note?: string;
  value?: string; // text the brief should print (set when the client's words are a short answer such as "yes" or "the second one")
  nudge?: string; // a sharper question to send back when the reply is still vague
}

export interface QuestionOut {
  itemId: string;
  text: string;
  why: string;
  priority: Priority;
}

export interface BriefRow {
  slot: string;
  label: string;
  value?: string; // only ever set for confirmed items
  note?: string;
  confirmed: boolean;
  edited?: boolean;
  evidence?: string; // the client's own words, when `value` is a translation of them
}

export interface ChecklistEntry {
  id: string;
  text: string;
  kind: "deliver" | "confirm";
}

export interface Readiness {
  confirmed: number;
  total: number;
}

export interface View {
  questions: QuestionOut[];
  brief: BriefRow[];
  checklist: ChecklistEntry[];
  readiness: Readiness;
}

export interface AnalyzeResponse extends View {
  mode: "ai" | "basic";
  pack: string;
  packName: string;
  items: Item[];
}

export interface PackSlot {
  slot: string;
  label: string;
  priority: Priority;
  question: string;
  why?: string;
  kinds?: ("date" | "duration" | "money" | "responsibility")[];
  patterns?: string[]; // a match is a firm mention (still checked by the vague/hedge gates)
  vaguePatterns?: string[]; // a match means the client touched the point but left it open ("not sure", "somewhere around"); a firm match wins over it
  deliverable?: boolean;
  stable?: boolean; // a plain fact (who the client is, what is delivered): a hedge elsewhere in the clause does not make it vague
}

export interface Pack {
  id: string;
  name: string;
  detectKeywords: string[];
  strongKeywords?: string[]; // keywords that name the deliverable itself; they count 3x when detecting the pack
  slots: PackSlot[];
}

export interface LexEntry {
  id: string;
  kind: "vague" | "hedge";
  terms?: string[];
  pattern?: string;
  why: string;
  question: string; // may contain {quote}
  slot?: string;
}

export interface Hit {
  kind: HitKind;
  span: [number, number];
  quote: string;
  sentence: number;
  certain?: boolean;
  entry?: LexEntry;
}
