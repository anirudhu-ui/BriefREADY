"use client";
import type { Template } from "@/lib/templates";

export function TemplateBar({ packName, template, onSave, onApply, onForget, message }: { packName: string; template?: Template; onSave: () => void; onApply: () => void; onForget: () => void; message: string }) {
  return (
    <section aria-labelledby="tp-h" className="mt-4 print:hidden">
      <h2 id="tp-h" className="tag text-ink-soft">My checklist template ({packName})</h2>
      <p className="mt-1 text-sm text-ink-soft">Keep the checklist items you add or remove as your own starting point for {packName.toLowerCase()} jobs. Saved in this browser only, when you click Save.</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" className="btn-ghost" onClick={onSave}>Save my edits as template</button>
        <button type="button" className="btn-ghost" disabled={!template} onClick={onApply}>{template ? `Apply my template (${template.extras.length} added, ${template.removed.length} removed)` : "No template saved yet"}</button>
        <button type="button" className="link min-h-11 px-2 text-sm" disabled={!template} onClick={onForget}>Forget template</button>
      </div>
      <p role="status" aria-live="polite" className="mt-1 text-sm text-ink-soft">{message}</p>
    </section>
  );
}
