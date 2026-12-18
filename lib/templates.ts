// Saved checklist templates, kept in this browser only (localStorage) and only when the person clicks Save.
const KEY = "briefready.templates.v1";
export interface Template { extras: string[]; removed: string[]; savedAt: string }
type Store = Pick<Storage, "getItem" | "setItem">;
const def = (): Store | undefined => (typeof window !== "undefined" ? window.localStorage : undefined);

const clean = (t: unknown): Template | undefined => {
  const x = t as Partial<Template> | undefined;
  if (!x || !Array.isArray(x.extras) || !Array.isArray(x.removed)) return undefined;
  return {
    extras: x.extras.filter((e): e is string => typeof e === "string").map((e) => e.slice(0, 200)).slice(0, 30),
    removed: x.removed.filter((e): e is string => typeof e === "string").map((e) => e.slice(0, 80)).slice(0, 60),
    savedAt: typeof x.savedAt === "string" ? x.savedAt.slice(0, 10) : "",
  };
};

export function loadTemplates(store: Store | undefined = def()): Record<string, Template> {
  try {
    const raw = store?.getItem(KEY);
    if (!raw) return {};
    const o = JSON.parse(raw) as Record<string, unknown>;
    const out: Record<string, Template> = {};
    for (const [k, v] of Object.entries(o)) {
      const t = clean(v);
      if (t) out[k.slice(0, 40)] = t;
    }
    return out;
  } catch {
    return {};
  }
}

export function saveTemplate(packId: string, t: Template, store: Store | undefined = def()): boolean {
  try {
    if (!store) return false;
    const all = loadTemplates(store);
    all[packId] = clean(t)!;
    store.setItem(KEY, JSON.stringify(all));
    return true;
  } catch {
    return false;
  }
}

export function forgetTemplate(packId: string, store: Store | undefined = def()): boolean {
  try {
    if (!store) return false;
    const all = loadTemplates(store);
    delete all[packId];
    store.setItem(KEY, JSON.stringify(all));
    return true;
  } catch {
    return false;
  }
}
