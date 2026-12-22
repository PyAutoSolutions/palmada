// Command line: node tools/analyse_wav.mjs recording.wav  (16-bit PCM WAV)
import { readFileSync } from "node:fs";
import { analyse } from "../js/dsp.js";

const buf = readFileSync(process.argv[2]);
if (buf.toString("latin1", 0, 4) !== "RIFF") throw new Error("Not a WAV file");
let pos = 12, fs = 0, channels = 1, samples = null;
while (pos + 8 <= buf.length) {
  const id = buf.toString("latin1", pos, pos + 4);
  const size = buf.readUInt32LE(pos + 4);
  if (id === "fmt ") {
    channels = buf.readUInt16LE(pos + 10);
    fs = buf.readUInt32LE(pos + 12);
    if (buf.readUInt16LE(pos + 22) !== 16) throw new Error("Only 16-bit WAV is supported");
  } else if (id === "data") {
    const n = Math.floor(Math.min(size, buf.length - pos - 8) / 2 / channels);
    samples = Float32Array.from({ length: n }, (_, i) => buf.readInt16LE(pos + 8 + i * 2 * channels) / 32768);
  }
  pos += 8 + size + (size % 2);
}
const { bands = [], ...result } = analyse(samples, fs);
result.bands = bands.map(({ curve, ...b }) => b);
console.log(JSON.stringify(result, null, 2));
