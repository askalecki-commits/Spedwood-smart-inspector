import { describe, expect, it } from "vitest";
import { evaluate, matchScan, tokenFromPayload, validate, type ControlPoint, type Item, type Result, type Walk } from "./field-rules";

const item = (id: string, item_type: string, extra: Partial<Item> = {}): Item => ({
  id, question: id, item_type, required: true, in_random_pool: false, help_text: null, unit: null, options: [],
  min_value: null, max_value: null, weight: 1, condition: null, photo_on_fail: false, ...extra,
});
const cp = (id: string, tokens: string[], extra: Partial<ControlPoint> = {}): ControlPoint => ({
  id, code: id.toUpperCase(), name: id, location: null, department: null, description: null, inspection_scope: [],
  checklist: [item("t", "temperature", { min_value: 10, max_value: 60 })], qr_tokens: tokens,
  require_photo: false, require_photo_on_nok: true, require_comment_on_nok: true, expected_duration_seconds: 60, instruction_id: null, ...extra,
});
const A = cp("a", ["AAAAAAAAAAAAAAAAAAAAAA"]), B = cp("b", ["BBBBBBBBBBBBBBBBBBBBBB"]);
const walk: Walk = { id: "w", title: "w", status: "planned", due_start: "", due_end: "", enforce_order: true, walk_type: null, walk_type_color: null, note: null,
  points: [{ control_point_id: "a", position: 1, required: true }, { control_point_id: "b", position: 2, required: true }], random_items: {}, done: [] };
const res = (extra: Partial<Result>): Result => ({ client_uuid: "u", walk_id: "w", control_point_id: "a", status: "ok", qr_token: A.qr_tokens[0], scan_method: "camera",
  scanned_at: "2026-01-01T10:00:00Z", started_at: "2026-01-01T10:00:00Z", finished_at: "2026-01-01T10:00:30Z", comment: null, na_reason: null, skip_reason: null,
  answers: { t: 20 }, photo_count: 0, ...extra });

describe("field rules (mirror of sync_walk)", () => {
  it("parses QR payloads and rejects foreign codes", () => {
    expect(tokenFromPayload("https://x.vercel.app/q/AAAAAAAAAAAAAAAAAAAAAA")).toBe("AAAAAAAAAAAAAAAAAAAAAA");
    expect(tokenFromPayload("https://shop.example/p/1")).toBeNull();
  });
  it("enforces route order and detects foreign / repeated points", () => {
    const cps = { a: A, b: B };
    expect(matchScan(B.qr_tokens[0], walk, cps, new Set()).check).toBe("wrong_order");
    expect(matchScan(A.qr_tokens[0], walk, cps, new Set()).check).toBe("ok");
    expect(matchScan(A.qr_tokens[0], walk, cps, new Set(["a"])).check).toBe("already_done");
    expect(matchScan("ZZZZZZZZZZZZZZZZZZZZZZ", walk, cps, new Set()).check).toBe("unknown");
  });
  it("validates results with server reason codes", () => {
    expect(validate(res({}), A, A.checklist)).toBeNull();
    expect(validate(res({ answers: { t: 70 } }), A, A.checklist)).toBe("ok_with_failed_answers");
    expect(validate(res({ answers: {} }), A, A.checklist)).toBe("required_answers_missing");
    expect(validate(res({ status: "nok", answers: { t: 70 } }), A, A.checklist)).toBe("comment_required");
    expect(validate(res({ status: "nok", answers: { t: 70 }, comment: "x" }), A, A.checklist)).toBe("photo_required");
    expect(validate(res({ status: "nok", answers: { t: 70 }, comment: "x", photo_count: 1 }), A, A.checklist)).toBeNull();
    expect(validate(res({ status: "na", answers: {} }), A, A.checklist)).toBe("na_reason_required");
    expect(validate(res({ qr_token: B.qr_tokens[0] }), A, A.checklist)).toBe("qr_mismatch");
  });
  it("scores weighted answers", () => {
    expect(evaluate([item("x", "yes_no"), item("y", "yes_no")], { x: true, y: false }).score).toBe(50);
  });
});
