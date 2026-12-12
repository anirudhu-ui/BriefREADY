"use client";
import { useState } from "react";
import type { Item, Status } from "@/lib/engine";
import { StatusBadge } from "./Status";

interface Props {
  item: Item;
  tag: string;
  active: boolean;
  onSelect: (id: string) => void;
  onStatus: (id: string, s: Status) => void;
  onValue: (id: string, v: string) => void;
}

export function ItemCard({ item, tag, active, onSelect, onStatus, onValue }: Props) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const needsValue = item.status === "confirmed" && !(item.value || item.quote);

  const startEdit = () => {
    setDraft(item.value ?? [item.quote, ...(item.more ?? []).map((m) => m.quote)].filter(Boolean).join(", "));
    setEditing(true);
  };
  const save = () => {
    onValue(item.id, draft);
    setEditing(false);
  };

  return (
    <article
      id={`card-${item.id}`}
      className={`note note-${item.status} ${active ? "note-active" : ""}`}
      aria-label={`${item.status}: ${item.label}`}
      onClick={() => item.span && onSelect(item.id)}
    >
      <header className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="tag stamp st-inherit text-ink-soft">{tag}</span>
          <StatusBadge status={item.status} />
          <span className="font-semibold">{item.label}</span>
        </div>
        {item.edited && <span className="tag text-ink-soft">edited by you</span>}
      </header>

      {item.status === "missing" ? (
        <p className="mt-2 text-ink-soft">No mention: ask the client</p>
      ) : (
        <>
          {item.origin === "reply" && (
            <p className="tag mt-2 text-accent">
              From the client’s reply{item.previous ? ` · was ${item.previous.status}${item.previous.quote ? `: “${item.previous.quote}”` : ""}` : ""}
            </p>
          )}
          {item.quote && <p className="quote mt-2">“{item.quote}”</p>}
          {item.more?.map((m, i) => (
            <p key={`${m.span[0]}-${i}`} className="quote mt-1">
              “{m.quote}”{m.reply && <span className="tag ml-2 text-accent">from reply</span>}
            </p>
          ))}
          {item.value && <p className="mt-1 text-sm">You wrote: <span className="serif">{item.value}</span></p>}
          {item.status === "unclear" && item.reason && <p className="mt-1 text-sm text-ink-soft">{item.reason}</p>}
        </>
      )}
      {item.question && item.status !== "confirmed" && (
        <p className="mt-2 border-t border-dashed border-rule pt-2 text-sm">
          <span className="tag text-ink-soft">Will ask </span>
          {item.question}
        </p>
      )}

      {(editing || needsValue) && (
        <div className="mt-2" onClick={(e) => e.stopPropagation()}>
          <label className="tag text-ink-soft" htmlFor={`v-${item.id}`}>Confirmed value</label>
          <input
            id={`v-${item.id}`}
            className="field"
            value={editing ? draft : ""}
            autoFocus
            placeholder="Type what the client confirmed"
            onFocus={() => !editing && startEdit()}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") save();
              if (e.key === "Escape") setEditing(false);
            }}
          />
          <div className="mt-2 flex gap-2">
            <button className="btn-ghost" type="button" onClick={save}>Save</button>
            <button className="btn-ghost" type="button" onClick={() => setEditing(false)}>Cancel</button>
          </div>
        </div>
      )}

      <footer className="mt-3 flex flex-wrap items-center gap-2" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="link min-h-11 px-1 text-sm" onClick={startEdit}>Edit</button>
        <label className="sr-only" htmlFor={`s-${item.id}`}>Change label</label>
        <select
          id={`s-${item.id}`}
          className="min-h-11 rounded-[3px] border border-rule bg-sheet px-2 text-sm text-ink"
          value={item.status}
          onChange={(e) => {
            const s = e.target.value as Status;
            onStatus(item.id, s);
            if (s === "confirmed" && !(item.value || item.quote)) startEdit();
          }}
        >
          <option value="confirmed">Confirmed</option>
          <option value="unclear">Unclear</option>
          <option value="missing">Missing</option>
        </select>
      </footer>
    </article>
  );
}
