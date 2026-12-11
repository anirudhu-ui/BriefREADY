import { analyze } from "../lib/engine";
import { SAMPLE_REQUEST } from "../lib/sample";
const r = await analyze(SAMPLE_REQUEST);
console.log(r.mode, r.pack, r.readiness);
for (const i of r.items) console.log(i.id, i.status.padEnd(9), i.priority, i.slot.padEnd(16), JSON.stringify(i.quote), i.reason ?? "");
console.log(r.questions.map(q=>`P${q.priority} ${q.text}`).join("\n"));
console.log(r.brief.map(b=>`${b.label}: ${b.value ?? "TBC"} ${b.note??""}`).join("\n"));
