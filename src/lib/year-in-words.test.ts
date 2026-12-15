import { describe, expect, it } from "vitest";
import { numberInWords } from "./year-in-words";
import { LENSES } from "./lenses";

describe("numberInWords", () => {
  it.each([
    [0, "zero"],
    [13, "thirteen"],
    [18, "eighteen"],
    [20, "twenty"],
    [42, "forty two"],
    [99, "ninety nine"],
  ])("%i → %s", (n, words) => {
    expect(numberInWords(n)).toBe(words);
  });

  it("falls back to numerals outside 0-99", () => {
    expect(numberInWords(100)).toBe("100");
    expect(numberInWords(-1)).toBe("-1");
    expect(numberInWords(1.5)).toBe("1.5");
  });

  it("covers the lens count the landing page states", () => {
    // The heading said "Thirteen" while 18 lenses were listed.
    expect(numberInWords(LENSES.length)).toBe("eighteen");
  });
});
