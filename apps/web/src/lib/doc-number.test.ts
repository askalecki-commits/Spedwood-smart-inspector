import { describe, expect, it } from "vitest";
import { nextDocNumber } from "./doc-number";

describe("instruction document numbers", () => {
  it("starts at 001 per category", () => {
    expect(nextDocNumber("hse", [])).toBe("IB-001");
    expect(nextDocNumber("five_s", ["IB-004"])).toBe("I5S-001");
  });
  it("continues after the highest number of the same prefix", () => {
    expect(nextDocNumber("hse", ["IB-001", "IB-007", "IB-3", "BHP-GAS", "ISM-009"])).toBe("IB-008");
    expect(nextDocNumber("machine_operation", ["IS-002", "ISM-010"])).toBe("IS-003");
  });
  it("falls back to the custom prefix", () => {
    expect(nextDocNumber("unknown", ["IN-012"])).toBe("IN-013");
  });
});
