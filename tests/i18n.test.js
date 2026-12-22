import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { TEXT, fill } from "../js/i18n.js";

const holes = (t) => [...String(t).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join();

test("Spanish and English have the same texts and the same blanks", () => {
  assert.deepEqual(Object.keys(TEXT.es).sort(), Object.keys(TEXT.en).sort());
  for (const k of Object.keys(TEXT.es)) assert.equal(holes(TEXT.es[k]), holes(TEXT.en[k]), k);
});

test("every text used in the page exists", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  for (const [, key] of html.matchAll(/data-t(?:-ph)?="(\w+)"/g)) assert.ok(key in TEXT.es, key);
});

test("fill replaces blanks and leaves unknown ones visible", () => {
  assert.equal(fill("{a} and {b}", { a: 0 }), "0 and {b}");
});

test("the offline list names only files that exist", () => {
  const sw = readFileSync(new URL("../sw.js", import.meta.url), "utf8");
  const files = [...sw.matchAll(/"\.\/([^"]+)"/g)].map((m) => m[1]);
  assert.ok(files.length > 8);
  for (const f of files) readFileSync(new URL(`../${f}`, import.meta.url));
});

test("index.html carries the current Spanish texts (run tools/prefill.mjs)", async () => {
  const { prefill } = await import("../tools/prefill.mjs");
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.equal(prefill(html), html);
});
