import { beforeAll, describe, expect, it } from "vitest";

beforeAll(() => { process.env.NEXT_PUBLIC_APP_URL = "https://inspector.example.com"; });

describe("QR payload", async () => {
  const { qrPayload, qrMatrix, qrLabelSvg } = await import("./qr");
  it("encodes only the public URL and the opaque token", () => {
    expect(qrPayload("AbCdEfGhIjKlMnOpQrSt12")).toBe("https://inspector.example.com/q/AbCdEfGhIjKlMnOpQrSt12");
  });
  it("produces a scannable matrix", () => {
    const m = qrMatrix("AbCdEfGhIjKlMnOpQrSt12");
    expect(m.size).toBeGreaterThanOrEqual(21);
    // finder pattern corner is dark
    expect(m.get(0, 0)).toBe(true);
  });
  it("escapes label text in SVG", () => {
    const svg = qrLabelSvg("AbCdEfGhIjKlMnOpQrSt12", "<script>x</script>", "Hala & \"A\"");
    expect(svg).not.toContain("<script>");
    expect(svg).toContain("&lt;script&gt;");
    expect(svg).toContain("Hala &amp; &quot;A&quot;");
  });
});
