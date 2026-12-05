import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

// Guards the token contrast requirement: every text/background role pair >= 4.5:1.
// Reads the single token source so drift in tokens.css fails CI.
const css = fs.readFileSync("src/styles/tokens.css", "utf8");

function block(selector: string): Record<string, string> {
  const start = css.indexOf(selector);
  assert.ok(start >= 0, `missing ${selector}`);
  const open = css.indexOf("{", start);
  const close = css.indexOf("}", open);
  const body = css.slice(open + 1, close);
  const vars: Record<string, string> = {};
  for (const m of body.matchAll(/--color-([\w-]+):\s*(#[0-9a-fA-F]{6})/g)) vars[m[1]] = m[2];
  return vars;
}

function luminance(hex: string): number {
  const [r, g, b] = hex.replace("#", "").match(/../g)!.map((x) => parseInt(x, 16) / 255);
  const lin = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrast(fg: string, bg: string): number {
  const [hi, lo] = [luminance(fg), luminance(bg)].sort((a, b) => b - a);
  return (hi + 0.05) / (lo + 0.05);
}

// [foreground token, background token]
const PAIRS: [string, string][] = [
  ["on-surface", "surface"],
  ["on-surface-variant", "surface"],
  ["on-surface-variant", "surface-variant"],
  ["on-primary", "primary"],
  ["on-primary-container", "primary-container"],
  ["on-secondary-container", "secondary-container"],
  ["on-error", "error"],
  ["on-error-container", "error-container"],
  ["status-present", "status-present-bg"],
  ["status-late", "status-late-bg"],
  ["status-absent", "status-absent-bg"],
  ["status-excused", "status-excused-bg"],
];

for (const theme of ["light", "dark"] as const) {
  const vars = block(theme === "light" ? ":root" : ".dark");
  test(`${theme} token text/background pairs >= 4.5:1`, () => {
    for (const [fg, bg] of PAIRS) {
      assert.ok(vars[fg], `missing --color-${fg} (${theme})`);
      assert.ok(vars[bg], `missing --color-${bg} (${theme})`);
      const ratio = contrast(vars[fg], vars[bg]);
      assert.ok(ratio >= 4.5, `${theme} ${fg} on ${bg} = ${ratio.toFixed(2)} (< 4.5)`);
    }
  });
}
