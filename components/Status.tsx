import type { Status } from "@/lib/engine";

export const STATUS_LABEL: Record<Status, string> = { confirmed: "CONFIRMED", unclear: "UNCLEAR", missing: "MISSING" };

export function tagOf(index: number, status: Status): string {
  return `${status === "confirmed" ? "C" : status === "unclear" ? "U" : "M"}${index + 1}`;
}

export function StatusIcon({ status }: { status: Status }) {
  const common = { width: 16, height: 16, viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: 1.6, "aria-hidden": true } as const;
  if (status === "confirmed")
    return (
      <svg {...common}>
        <circle cx="8" cy="8" r="6.5" />
        <path d="M5 8.2l2.1 2.1L11 6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  if (status === "unclear")
    return (
      <svg {...common}>
        <path d="M8 1.5L14.5 8 8 14.5 1.5 8z" strokeLinejoin="round" />
        <path d="M6.5 6.4a1.6 1.6 0 113 .5c-.4.7-1.5.9-1.5 1.9M8 11v.4" strokeLinecap="round" />
      </svg>
    );
  return (
    <svg {...common}>
      <circle cx="8" cy="8" r="6.5" strokeDasharray="1.6 2.2" />
      <path d="M5.8 5.8l4.4 4.4M10.2 5.8l-4.4 4.4" strokeLinecap="round" />
    </svg>
  );
}

export function StatusBadge({ status }: { status: Status }) {
  return (
    <span className={`inline-flex items-center gap-1 tag st-${status}`}>
      <StatusIcon status={status} />
      {STATUS_LABEL[status]}
    </span>
  );
}
