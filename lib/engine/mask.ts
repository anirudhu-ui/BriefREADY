import { cpLen } from "./text";

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const UPI = /\b[\w.-]{2,}@[a-z]{2,}\b/gi; // payment handles such as name@okaxis
const PAN = /\b[A-Z]{5}\d{4}[A-Z]\b/g; // Indian tax id
const PHONE = /\+?\d[\d\s().-]{7,}\d/g; // phone numbers, Aadhaar and card numbers (9 to 19 digits)
const URL_TAIL = /(https?:\/\/[^\s?#]+)([?#]\S*)/gi; // query strings and fragments can carry tokens

const hide = (m: string) => "#".repeat(cpLen(m));

// Length-preserving (in code points) so offsets stay valid. Applied before any text leaves for an AI service.
export function maskPII(text: string): string {
  return text
    .replace(EMAIL, (m) => "x".repeat(cpLen(m)))
    .replace(UPI, (m) => "x".repeat(cpLen(m)))
    .replace(URL_TAIL, (_m, base: string, tail: string) => base + hide(tail))
    .replace(PAN, hide)
    .replace(PHONE, (m) => {
      const digits = m.replace(/\D/g, "").length;
      return digits >= 9 && digits <= 19 ? m.replace(/[^\s]/g, "#") : m;
    });
}
