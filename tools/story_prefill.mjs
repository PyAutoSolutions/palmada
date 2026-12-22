// Writes the calculated numbers into historia/index.html, so they can be read
// even before the scripts load. Run after tools/story_data.mjs.
import { readFileSync, writeFileSync } from "node:fs";
import { DATOS } from "../historia/js/datos.js";
const file = new URL("../historia/index.html", import.meta.url);
writeFileSync(file, readFileSync(file, "utf8")
  .replace(/(<(\w+) data-d="(\w+)"(?: data-dec="(\d)")?>)[^<]*(<\/\2>)/g, (_, a, t, k, dec, b) => a + (dec ? DATOS[k].toFixed(+dec) : DATOS[k]) + b)
  .replace(/(<span data-f="(\d)">)[^<]*(<\/span>)/g, (_, a, k, b) => a + DATOS.filas[k].directa + b));
