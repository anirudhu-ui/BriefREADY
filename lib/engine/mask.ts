import { cpLen } from "./text";

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const PHONE = /\+?\d[\d\s().-]{7,}\d/g;

// Length-preserving (in code points) so offsets stay valid.
export function maskPII(text: string): string {
  return text
    .replace(EMAIL, (m) => "x".repeat(cpLen(m)))
    .replace(PHONE, (m) => {
      const digits = m.replace(/\D/g, "").length;
      return digits >= 9 && digits <= 15 ? m.replace(/[^\s]/g, "#") : m;
    });
}
