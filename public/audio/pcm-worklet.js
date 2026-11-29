class HotelPCM extends AudioWorkletProcessor {
  constructor() { super(); this.samples = []; this.position = 0; }
  process(inputs) {
    const channel = inputs[0]?.[0];
    if (!channel) return true;
    const ratio = sampleRate / 16000;
    for (const value of channel) {
      this.position++;
      if (this.position >= ratio) {
        this.position -= ratio;
        this.samples.push(Math.max(-32768, Math.min(32767, Math.round(value * 32767))));
      }
      if (this.samples.length >= 1600) {
        const buffer = new ArrayBuffer(this.samples.length * 2); const view = new DataView(buffer);
        this.samples.forEach((n, i) => view.setInt16(i * 2, n, true));
        this.port.postMessage(buffer, [buffer]); this.samples = [];
      }
    }
    return true;
  }
}
registerProcessor("hotel-pcm", HotelPCM);