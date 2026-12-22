// Writes the Spanish texts into index.html, so the page has content before the
// scripts load: nothing jumps, and it opens faster. Run after editing i18n.js.
import { readFileSync, writeFileSync } from "node:fs";
import { TEXT } from "../js/i18n.js";
const file = new URL("../index.html", import.meta.url);
const safe = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export const prefill = (html) => html
  .replace(/(<(\w+)[^>]*\sdata-t="(\w+)"[^>]*>)[^<]*(<\/\2>)/g, (_, open, tag, key, close) => open + safe(TEXT.es[key]) + close)
  .replace(/(<ol id="tips"[^>]*>).*?(<\/ol>)/s, (_, a, b) => a + TEXT.es.tips.map((x) => `<li>${safe(x)}</li>`).join("") + b);
if (process.argv[1]?.endsWith("prefill.mjs")) writeFileSync(file, prefill(readFileSync(file, "utf8")));
