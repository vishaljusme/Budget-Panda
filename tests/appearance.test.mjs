import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/style.css", import.meta.url), "utf8");
function readTokens(selector) {
  const start = css.indexOf(selector + " {");
  assert.notEqual(start, -1, selector);
  const block = css.slice(start, css.indexOf("}", start));
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[\da-f]+)/g)].map((match) => [match[1], match[2]]));
}

function luminance(hex) {
  const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = rgb.map((x) => x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
  return r * 0.2126 + g * 0.7152 + b * 0.0722;
}

for (const id of ["glacier","obsidian","pearl","emerald","graphite","aurora","eclipse", "cobalt", "violet", "forest", "midnight", "ocean", "copper"]) {
  test(`${id} text, buttons and keyboard focus retain accessible contrast`, () => {
    const base = readTokens(":root");
    const t = id === "violet" ? base : { ...base, ...readTokens(`:root[data-theme="${id}"]`) };
    const pairs = [
      ["ink", "bg"], ["ink", "white"], ["soft", "bg"], ["soft", "white"],
      ["soft", "muted-surface"], ["violet", "white"], ["violet", "softviolet"],
      ["on-primary", "primary"], ["on-primary", "primary-hover"],
      ["positive", "positive-surface"], ["warning", "warning-surface"],
      ["negative", "negative-surface"], ["blue", "blue-surface"], ["rose", "rose-surface"],
      ["hero-ink", "hero-end"], ["focus", "bg", 3], ["focus", "white", 3],
      ["control", "white", 3],
    ];
    for (const [fg, bg, minimum = 4.5] of pairs) {
      const x = luminance(t[fg]), y = luminance(t[bg]);
      const ratio = (Math.max(x, y) + .05) / (Math.min(x, y) + .05);
      assert.ok(ratio >= minimum, `${id} ${fg}/${bg}: ${ratio.toFixed(2)} < ${minimum}`);
    }
  });
}
