// Colour tokens as documented on /design-system. Values mirror globals.css
// (light under :root, dark under [data-theme="dark"]); a test in
// src/lib/theme-contrast.test.ts fails if the two ever disagree.
export const COLOR_TOKENS = [
  { name: "cream", light: "#F2EBDD", dark: "#16120F", note: "page background" },
  { name: "cream-deep", light: "#E8DFCC", dark: "#221C17", note: "raised surface" },
  { name: "ink", light: "#1A1512", dark: "#ECE4D5", note: "primary text" },
  { name: "ink-soft", light: "#3A322C", dark: "#C3B8A8", note: "secondary text" },
  { name: "ink-muted", light: "#6B5E52", dark: "#958976", note: "meta text · floor, don't darken" },
  { name: "wine", light: "#6B1F2B", dark: "#C66074", note: "brand accent · links" },
  { name: "wine-deep", light: "#4A1520", dark: "#D67A8C", note: "hover / pressed step" },
  { name: "rule", light: "#C9BEA8", dark: "#473F37", note: "dividers only" },
  { name: "input-border", light: "#857962", dark: "#7A6E62", note: "form control boundary · 3:1" },
  { name: "danger", light: "#A3262B", dark: "#EE7F7A", note: "error text" },
] as const;
