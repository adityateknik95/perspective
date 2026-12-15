import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { COLOR_TOKENS } from "@/app/design-system/tokens";

// WCAG 2.1 AA contrast floors for the theme tokens, read straight from
// globals.css so a token change can't silently regress them. Several pairs
// clear their threshold by very little (ink-muted, dark wine), so these are
// floors: don't darken those tokens further without revisiting this file.
//
//   4.5:1 — normal-size text (1.4.3)
//   3:1   — boundaries of form controls (1.4.11)

type RGB = [number, number, number];
type Theme = Record<string, RGB>;

function parseThemes(): { light: Theme; dark: Theme } {
  const css = readFileSync(path.resolve(__dirname, "../app/globals.css"), "utf8");
  const block = (selector: string) => {
    const start = css.indexOf(`${selector} {`);
    if (start < 0) throw new Error(`no ${selector} block in globals.css`);
    const body = css.slice(start, css.indexOf("}", start));
    const theme: Theme = {};
    for (const m of Array.from(body.matchAll(/--color-([a-z-]+):\s*(\d+)\s+(\d+)\s+(\d+)/g))) {
      theme[m[1]] = [Number(m[2]), Number(m[3]), Number(m[4])];
    }
    return theme;
  };
  const light = block(":root");
  // Dark mode overrides only what changes; everything else inherits.
  return { light, dark: { ...light, ...block('[data-theme="dark"]') } };
}

function luminance([r, g, b]: RGB): number {
  const [R, G, B] = [r, g, b].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * R + 0.7152 * G + 0.0722 * B;
}

function contrast(a: RGB, b: RGB): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const themes = parseThemes();

// [foreground, background, minimum, why]
const PAIRS: Array<[string, string, number, string]> = [
  ["ink", "cream", 4.5, "body text"],
  ["ink-soft", "cream", 4.5, "secondary text"],
  ["ink-muted", "cream", 4.5, "eyebrows, meta, footer"],
  ["ink-muted", "cream-deep", 4.5, "meta on raised surfaces"],
  ["wine", "cream", 4.5, "links and accent text"],
  ["cream", "wine", 4.5, "primary button label"],
  ["cream", "wine-deep", 4.5, "primary button label on hover"],
  ["danger", "cream", 4.5, "error text"],
  ["danger", "cream-deep", 4.5, "error text on raised surfaces"],
  ["input-border", "cream", 3, "input / chip boundary"],
  ["input-border", "cream-deep", 3, "input / chip boundary on raised surfaces"],
];

for (const [name, theme] of Object.entries(themes)) {
  describe(`${name} theme contrast`, () => {
    it.each(PAIRS)("%s on %s ≥ %s (%s)", (fg, bg, min) => {
      expect(theme[fg], `--color-${fg} missing`).toBeDefined();
      expect(theme[bg], `--color-${bg} missing`).toBeDefined();
      expect(contrast(theme[fg], theme[bg])).toBeGreaterThanOrEqual(min);
    });
  });
}

describe("contrast()", () => {
  it("matches the WCAG reference extremes", () => {
    expect(contrast([0, 0, 0], [255, 255, 255])).toBeCloseTo(21, 5);
    expect(contrast([118, 118, 118], [255, 255, 255])).toBeCloseTo(4.54, 2);
  });
});

describe("/design-system colour docs", () => {
  const hex = ([r, g, b]: RGB) =>
    `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`.toUpperCase();

  it.each(COLOR_TOKENS.map((t) => [t.name, t] as const))(
    "%s matches globals.css in both themes",
    (name, token) => {
      expect(token.light).toBe(hex(themes.light[name]));
      expect(token.dark).toBe(hex(themes.dark[name]));
    },
  );

  it("documents every colour token defined in globals.css", () => {
    expect(COLOR_TOKENS.map((t) => t.name).sort()).toEqual(Object.keys(themes.light).sort());
  });
});
