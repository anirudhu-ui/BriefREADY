import type { Item, Status } from "./types";

export function changeStatus(items: Item[], id: string, status: Status): Item[] {
  return items.map((it) => (it.id === id ? { ...it, status, edited: true } : it));
}

// Typing a value confirms the item: the human decides. Clearing it sends the item back.
export function setValue(items: Item[], id: string, value: string): Item[] {
  return items.map((it) => {
    if (it.id !== id) return it;
    const v = value.trim();
    if (v) return { ...it, value: v, status: "confirmed", edited: true };
    return { ...it, value: undefined, status: it.quote ? "unclear" : "missing", edited: true };
  });
}
