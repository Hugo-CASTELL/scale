import { describe, expect, it } from "vitest";
import { safeReturnTo, withAuthError } from "./return-to";

describe("safeReturnTo", () => {
  it("keeps same-site absolute paths", () => {
    expect(safeReturnTo("/fr/tdee")).toBe("/fr/tdee");
    expect(safeReturnTo("/en?x=1#y")).toBe("/en?x=1#y");
  });

  it.each([null, undefined, 42, "", "fr/tdee", "https://evil.com", "//evil.com", "/\\evil.com", "/a\nb", "/api/auth/google", "/api"])(
    "falls back for %j",
    (value) => {
      expect(safeReturnTo(value)).toBe("/");
    },
  );

  it("rejects overly long values", () => {
    expect(safeReturnTo("/" + "a".repeat(600))).toBe("/");
  });
});

describe("withAuthError", () => {
  it("adds the error code to the query string", () => {
    expect(withAuthError("/fr/tdee", "cancelled")).toBe("/fr/tdee?auth_error=cancelled");
    expect(withAuthError("/en?x=1", "invalid_state")).toBe("/en?x=1&auth_error=invalid_state");
  });
});
