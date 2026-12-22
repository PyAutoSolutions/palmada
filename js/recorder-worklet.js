// Runs on the audio thread and hands every raw microphone sample to the app.
// (MediaRecorder would compress the sound and spoil the quiet end of the echo.)
class Recorder extends AudioWorkletProcessor {
  process(inputs) {
    const channel = inputs[0][0];
    if (channel) this.port.postMessage(channel.slice());
    return true;
  }
}
registerProcessor("recorder", Recorder);
