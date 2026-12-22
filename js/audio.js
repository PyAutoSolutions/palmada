// Palmada - microphone, files and playback.
import { deskImpulse, energies } from "./room.js";

let context;
export function audioContext() {
  context ??= new (window.AudioContext || window.webkitAudioContext)();
  return context;
}

// Opens the microphone and calls onSamples(Float32Array) with raw sound.
// Returns { fs, processed, close }.
export async function openMic(onSamples, { raw = true, onLost } = {}) {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error("no-mic");
  const ctx = audioContext();
  await ctx.resume();
  // Phones clean up the sound for calls. That would erase the echo, so turn it off.
  const audio = raw ? { echoCancellation: false, noiseSuppression: false, autoGainControl: false } : true;
  const stream = await navigator.mediaDevices.getUserMedia({ audio });
  const track = stream.getAudioTracks()[0];
  let source, node;
  const close = () => {
    if (node) node.port.onmessage = null;
    source?.disconnect();
    stream.getTracks().forEach((t) => t.stop());
  };
  try {
    await ctx.audioWorklet.addModule(new URL("./recorder-worklet.js", import.meta.url));
    source = ctx.createMediaStreamSource(stream);
    node = new AudioWorkletNode(ctx, "recorder", { numberOfOutputs: 0 });
    node.port.onmessage = ({ data }) => onSamples(data);
    track.addEventListener("ended", () => { close(); onLost?.(); }, { once: true });
    source.connect(node);
  } catch (error) { close(); throw error; }
  const s = track.getSettings();
  return { fs: ctx.sampleRate, close, processed: Boolean(s.noiseSuppression || s.autoGainControl || s.echoCancellation) };
}

// Records for a fixed time. Returns { samples, fs, processed }.
export async function record(seconds, { onLevel, onStart, signal, raw = true } = {}) {
  const samples = new Float32Array(Math.round(seconds * audioContext().sampleRate));
  let filled = 0, mic;
  try {
    let finish, fail;
    const done = new Promise((resolve, reject) => { finish = resolve; fail = reject; });
    done.catch(() => {}); // handled below, even if it fails while the mic is opening
    signal?.addEventListener("abort", () => fail(signal.reason), { once: true });
    mic = await openMic((data) => {
      if (filled === 0) onStart?.();
      const part = data.subarray(0, samples.length - filled);
      samples.set(part, filled);
      filled += part.length;
      let peak = 0;
      for (const v of part) peak = Math.max(peak, Math.abs(v));
      onLevel?.(peak);
      if (filled >= samples.length) finish();
    }, { raw, onLost: () => fail(new Error("mic-lost")) });
    await done;
    return { samples, fs: mic.fs, processed: mic.processed };
  } finally { mic?.close(); }
}

export async function decode(arrayBuffer) {
  const buffer = await audioContext().decodeAudioData(arrayBuffer);
  return { samples: buffer.getChannelData(0), fs: buffer.sampleRate };
}
const files = new Map();
export async function load(name) {
  if (!files.has(name)) {
    const res = await fetch(new URL(`../audio/${name}`, import.meta.url));
    if (!res.ok) throw new Error(`${name}: ${res.status}`);
    files.set(name, await decode(await res.arrayBuffer()));
  }
  return files.get(name);
}

// The voice as heard from a desk = voice convolved with the echo of that desk,
// plus background noise at the level the model expects.
export async function voiceAtDesk({ samples, fs }, room, rt, distance, levels) {
  const ir = deskImpulse(room, rt, distance, fs);
  const ctx = new OfflineAudioContext(1, samples.length + ir.length, fs);
  const buffer = (data) => { const b = ctx.createBuffer(1, data.length, fs); b.copyToChannel(data, 0); return b; };
  const source = ctx.createBufferSource();
  source.buffer = buffer(samples);
  const convolver = ctx.createConvolver();
  convolver.normalize = false;
  convolver.buffer = buffer(ir);
  source.connect(convolver).connect(ctx.destination);
  source.start();
  const out = (await ctx.startRendering()).getChannelData(0);

  let power = 0, loud = 0;
  for (const v of samples) if (Math.abs(v) > 0.01) { power += v * v; loud++; }
  const level = Math.sqrt((power / (loud || 1)) * energies(room, rt, distance, levels).noise);
  let low = 0;
  for (let n = 0; n < out.length; n++) {
    low += 0.12 * (Math.random() * 2 - 1 - low); // dull hiss, closer to a street than to a radio
    out[n] += level * low * 6.9; // 6.9 brings the filtered noise back to power 1
  }
  return { samples: out, fs };
}

let playing;
export function stop() {
  if (playing) { playing.onended = null; playing.stop(); playing = null; }
}
// Everything is played at the same peak level, so only clarity changes.
export async function play({ samples, fs }, onEnd) {
  stop();
  const ctx = audioContext();
  await ctx.resume();
  let peak = 0;
  for (const v of samples) peak = Math.max(peak, Math.abs(v));
  const buffer = ctx.createBuffer(1, samples.length, fs);
  buffer.copyToChannel(samples, 0);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const gain = ctx.createGain();
  gain.gain.value = 0.8 / (peak || 1);
  source.connect(gain).connect(ctx.destination);
  source.onended = () => { playing = null; onEnd?.(); };
  source.start();
  playing = source;
}
