"use client";
import { useState } from "react";
import type { Item, Status } from "@/lib/engine";
import { ItemCard } from "./ItemCard";

interface Props {
  items: Item[];
  tags: Map<string, string>;
  selected: string | null;
  onSelect: (id: string) => void;
  onStatus: (id: string, s: Status) => void;
  onValue: (id: string, v: string) => void;
}

export function ReviewBoard({ items, tags, selected, onSelect, onStatus, onValue }: Props) {
  const [filter, setFilter] = useState<"all" | Status>("all");
  const count = (s: Status) => items.filter((i) => i.status === s).length;
  const shown = filter === "all" ? items : items.filter((i) => i.status === filter);
  const chips: ["all" | Status, string][] = [["all", "All"], ["confirmed", "Confirmed"], ["unclear", "Unclear"], ["missing", "Missing"]];
  return (
    <section aria-labelledby="board-h">
      <h2 id="board-h" className="tag text-ink-soft">Review board</h2>
      <p className="mt-1 font-semibold">
        <span className="st-confirmed">{count("confirmed")} confirmed</span> · <span className="st-unclear">{count("unclear")} unclear</span> ·{" "}
        <span className="st-missing">{count("missing")} missing</span>
      </p>
      <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Filter items">
        {chips.map(([k, l]) => (
          <button
            key={k}
            type="button"
            aria-pressed={filter === k}
            onClick={() => setFilter(k)}
            className={`min-h-11 rounded-[3px] border px-3 text-sm ${filter === k ? "border-accent bg-accent text-[var(--on-accent)]" : "border-rule bg-sheet"}`}
          >
            {l}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-col gap-3">
        {shown.map((it) => (
          <ItemCard key={it.id} item={it} tag={tags.get(it.id) ?? ""} active={selected === it.id} onSelect={onSelect} onStatus={onStatus} onValue={onValue} />
        ))}
      </div>
    </section>
  );
}
