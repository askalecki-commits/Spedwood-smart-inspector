import type { InstructionCategory } from "@/lib/types";

/** Document number prefixes per instruction category (continues the numbering used in the demo data, e.g. IB-001). */
export const DOC_PREFIX: Record<InstructionCategory, string> = {
  workstation: "IST", hse: "IB", machine_operation: "IS", production: "IP", quality: "IJ", smed: "ISM", tpm: "IT",
  five_s: "I5S", warehouse: "IMG", packing_loading: "IM", emergency: "IA", custom: "IN",
};

/** Next free number for the category: highest PREFIX-<n> in the organization + 1, three digits (IB-001, IB-002 …). */
export function nextDocNumber(category: string, existing: readonly string[]): string {
  const prefix = DOC_PREFIX[category as InstructionCategory] ?? DOC_PREFIX.custom;
  const re = new RegExp(`^${prefix}-(\\d+)$`, "i");
  const max = existing.reduce((m, d) => {
    const x = re.exec(d.trim());
    return x ? Math.max(m, parseInt(x[1], 10)) : m;
  }, 0);
  return `${prefix}-${String(max + 1).padStart(3, "0")}`;
}
