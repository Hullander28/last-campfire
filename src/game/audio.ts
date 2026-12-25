export class AudioBus {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private fireGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private fireSrc: AudioBufferSourceNode | null = null;
  private windSrc: AudioBufferSourceNode | null = null;
  muted = false;
  started = false;

  async unlock(): Promise<void> {
    if (this.started) {
      if (this.ctx?.state === "suspended") await this.ctx.resume();
      return;
    }
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.7;
    this.master.connect(this.ctx.destination);
    this.startFire();
    this.startWind();
    this.started = true;
    if (this.ctx.state === "suspended") await this.ctx.resume();
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.7;
  }

  setFire(level: number): void {
    if (this.fireGain) this.fireGain.gain.value = Math.max(0, Math.min(1, level)) * 0.35;
  }

  setWind(level: number): void {
    if (this.windGain) this.windGain.gain.value = Math.max(0, Math.min(1, level)) * 0.28;
  }

  click(): void {
    this.blip(720, 0.04, 0.08, "square");
  }

  chop(): void {
    this.noiseBurst(0.08, 0.22, 900);
    this.blip(140, 0.06, 0.12, "triangle");
  }

  bow(): void {
    this.blip(420, 0.05, 0.1, "sawtooth");
    this.blip(180, 0.08, 0.08, "triangle");
  }

  growl(): void {
    this.blip(90, 0.22, 0.16, "sawtooth");
    this.blip(70, 0.28, 0.12, "square");
  }

  trap(): void {
    this.noiseBurst(0.06, 0.28, 1800);
    this.blip(220, 0.05, 0.14, "square");
  }

  hurt(): void {
    this.blip(160, 0.1, 0.14, "sawtooth");
  }

  pickup(): void {
    this.blip(640, 0.05, 0.08, "sine");
    this.blip(880, 0.06, 0.06, "sine");
  }

  private startFire(): void {
    if (!this.ctx || !this.master) return;
    const buf = this.noiseBuffer(2.4);
    this.fireSrc = this.ctx.createBufferSource();
    this.fireSrc.buffer = buf;
    this.fireSrc.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 900;
    filter.Q.value = 0.7;
    this.fireGain = this.ctx.createGain();
    this.fireGain.gain.value = 0.12;
    this.fireSrc.connect(filter);
    filter.connect(this.fireGain);
    this.fireGain.connect(this.master);
    this.fireSrc.start();
  }

  private startWind(): void {
    if (!this.ctx || !this.master) return;
    const buf = this.noiseBuffer(3.2);
    this.windSrc = this.ctx.createBufferSource();
    this.windSrc.buffer = buf;
    this.windSrc.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 420;
    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0.04;
    this.windSrc.connect(filter);
    filter.connect(this.windGain);
    this.windGain.connect(this.master);
    this.windSrc.start();
  }

  private noiseBuffer(seconds: number): AudioBuffer {
    const ctx = this.ctx!;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = last * 0.96 + white * 0.04;
      data[i] = last * 3.2;
    }
    return buf;
  }

  private blip(freq: number, dur: number, vol: number, type: OscillatorType): void {
    if (!this.ctx || !this.master || this.muted) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.value = vol;
    g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
    o.connect(g);
    g.connect(this.master);
    o.start();
    o.stop(this.ctx.currentTime + dur);
  }

  private noiseBurst(dur: number, vol: number, freq: number): void {
    if (!this.ctx || !this.master || this.muted) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer(dur);
    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.value = vol;
    g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start();
  }
}
