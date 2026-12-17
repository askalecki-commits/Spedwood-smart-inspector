import { describe, expect, it } from "vitest";
import { displayLogin, isValidLogin, LOGIN_DOMAIN, normalizeLogin, toAuthEmail } from "./login";

describe("logins without e-mail", () => {
  it("normalizes Polish names", () => {
    expect(normalizeLogin("  Łukasz Żółć ")).toBe("lukasz.zolc");
    expect(normalizeLogin("jan..kowalski!")).toBe("jan.kowalski");
  });
  it("maps a login to an auth e-mail and back", () => {
    expect(toAuthEmail("Jan Kowalski")).toBe(`jan.kowalski@${LOGIN_DOMAIN}`);
    expect(toAuthEmail("Jan@Firma.pl")).toBe("jan@firma.pl");
    expect(displayLogin(`jan.kowalski@${LOGIN_DOMAIN}`)).toBe("jan.kowalski");
    expect(displayLogin("jan@firma.pl")).toBe("jan@firma.pl");
  });
  it("validates", () => {
    expect(isValidLogin("jk")).toBe(false);
    expect(isValidLogin("jan.k")).toBe(true);
    expect(isValidLogin("jan@firma.pl")).toBe(true);
    expect(isValidLogin(`x@${LOGIN_DOMAIN}`)).toBe(false);
    expect(isValidLogin("zły@")).toBe(false);
  });
});
