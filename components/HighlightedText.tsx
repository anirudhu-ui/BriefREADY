"use client";
import type { Item } from "@/lib/engine";
import { STATUS_LABEL } from "./Status";

interface Props {
  text: string;
  items: Item[];
  tags: Map<string, string>;
  selected: string | null;
  onSelect: (id: string) => void;
  from?: "original" | "reply"; // which text these offsets point into
}

export function HighlightedText({ text, items, tags, selected, onSelect, from = "original" }: Props) {
  const cps = Array.from(text);
  const reply = from === "reply";
  const marks = items
    .filter((i) => i.status !== "missing")
    .flatMap((i) => {
      const own = (i.origin === "reply") === reply && i.span ? [i] : [];
      const extras = (i.more ?? []).filter((m) => Boolean(m.reply) === reply).map((m) => ({ ...i, ...m, extra: true }));
      return [...own, ...extras] as (Item & { extra?: boolean })[];
    })
    .sort((a, b) => a.span![0] - b.span![0]);
  const nodes: React.ReactNode[] = [];
  let pos = 0;
  for (const it of marks) {
    const [a, b] = it.span!;
    if (a < pos) continue; // overlapping marks: the card still exists on the board
    if (a > pos) nodes.push(cps.slice(pos, a).join(""));
    const quote = cps.slice(a, b).join("");
    const label = `${STATUS_LABEL[it.status][0]}${STATUS_LABEL[it.status].slice(1).toLowerCase()}: ${quote}`;
    nodes.push(
      <mark
        key={`${it.id}-${a}`}
        id={it.extra ? undefined : `mark-${it.id}`}
        role="button"
        tabIndex={0}
        aria-label={label}
        className={`hl hl-${it.status} ${selected === it.id ? "hl-active" : ""}`}
        onClick={() => onSelect(it.id)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onSelect(it.id);
          }
        }}
      >
        {quote}
        <sup>{tags.get(it.id)}</sup>
      </mark>,
    );
    pos = b;
  }
  if (pos < cps.length) nodes.push(cps.slice(pos).join(""));
  return <div className="original">{nodes}</div>;
}
