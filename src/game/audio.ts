export type MusicMood = "day" | "night" | "blizzard";

export class AudioBus {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfx: GainNode | null = null;
  private music: GainNode | null = null;
  private fireGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private fireSrc: AudioBufferSourceNode | null = null;
  private windSrc: AudioBufferSourceNode | null = null;
  private musicTimer: number | null = null;
  private nextNoteTime = 0;
  private musicStep = 0;
  private mood: MusicMood = "day";
  private padNodes: { osc: OscillatorNode; gain: GainNode }[] = [];
  muted = false;
  started = false;

  async unlock(): Promise<void> {
    if (this.started) {
      if (this.ctx?.state === "suspended") await this.ctx.resume();
      this.ensureMusic();
      return;
    }
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.7;
    this.master.connect(this.ctx.destination);
    this.sfx = this.ctx.createGain();
    this.sfx.gain.value = 1;
    this.sfx.connect(this.master);
    this.music = this.ctx.createGain();
    this.music.gain.value = 0.0001;
    this.music.connect(this.master);
    this.startFire();
    this.startWind();
    this.started = true;
    if (this.ctx.state === "suspended") await this.ctx.resume();
    this.ensureMusic();
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (this.master && this.ctx) {
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(m ? 0 : 0.7, now, 0.04);
    }
  }

  setMood(mood: MusicMood): void {
    if (this.mood === mood) return;
    this.mood = mood;
    this.retunePad();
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

  private ensureMusic(): void {
    if (!this.ctx || !this.music || this.musicTimer !== null) return;
    const now = this.ctx.currentTime;
    this.music.gain.cancelScheduledValues(now);
    this.music.gain.setTargetAtTime(0.22, now, 0.8);
    this.startPad();
    this.nextNoteTime = now + 0.18;
    this.musicStep = 0;
    this.scheduleMusic();
  }

  private scheduleMusic(): void {
    if (!this.ctx) return;
    const lookAhead = 0.35;
    while (this.nextNoteTime < this.ctx.currentTime + lookAhead) {
      this.playMusicStep(this.musicStep, this.nextNoteTime);
      this.musicStep += 1;
      this.nextNoteTime += this.beatDur();
    }
    this.musicTimer = window.setTimeout(() => this.scheduleMusic(), 80);
  }

  private beatDur(): number {
    if (this.mood === "blizzard") return 1.12;
    if (this.mood === "night") return 0.98;
    return 0.74;
  }

  private playMusicStep(step: number, time: number): void {
    const night = this.mood !== "day";
    const bar = night ? 8 : 6;
    const beat = step % bar;
    if (!night) {
      if (beat === 0 || beat === 3) this.padChord(time, this.dayChord(step), 2.4, 0.045);
      if (beat === 1 || beat === 4 || (beat === 5 && Math.random() < 0.45)) {
        this.pluck(time, this.dayNote(step), 0.9, 0.07);
      }
      if (beat === 2 && Math.random() < 0.35) this.pluck(time + 0.18, this.dayNote(step + 3), 0.55, 0.04);
    } else {
      if (beat === 0) this.padChord(time, this.nightChord(step), 3.6, this.mood === "blizzard" ? 0.06 : 0.05);
      if (beat === 3 || (beat === 6 && Math.random() < 0.55)) {
        this.pluck(time, this.nightNote(step), 1.35, 0.045, true);
      }
    }
  }

  private dayChord(step: number): number[] {
    const chords = [
      [196.0, 246.94, 293.66],
      [174.61, 220.0, 261.63],
      [146.83, 196.0, 246.94],
      [164.81, 207.65, 246.94],
    ];
    return chords[Math.floor(step / 6) % chords.length]!;
  }

  private nightChord(step: number): number[] {
    const chords = [
      [73.42, 110.0, 146.83],
      [65.41, 98.0, 130.81],
      [82.41, 123.47, 164.81],
      [61.74, 92.5, 123.47],
    ];
    return chords[Math.floor(step / 8) % chords.length]!;
  }

  private dayNote(step: number): number {
    const scale = [293.66, 329.63, 369.99, 392.0, 440.0, 493.88, 587.33];
    return scale[(step * 3 + (step % 5)) % scale.length]!;
  }

  private nightNote(step: number): number {
    const scale = [146.83, 164.81, 174.61, 196.0, 220.0, 233.08];
    return scale[(step * 2 + 1) % scale.length]!;
  }

  private startPad(): void {
    if (!this.ctx || !this.music) return;
    this.stopPad();
    const freqs = this.mood === "day" ? [98.0, 146.83] : [49.0, 73.42];
    for (const freq of freqs) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      osc.type = this.mood === "day" ? "sine" : "triangle";
      osc.frequency.value = freq;
      filter.type = "lowpass";
      filter.frequency.value = this.mood === "day" ? 680 : 320;
      gain.gain.value = this.mood === "day" ? 0.035 : 0.05;
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.music);
      osc.start();
      this.padNodes.push({ osc, gain });
    }
  }

  private retunePad(): void {
    if (!this.ctx || this.padNodes.length === 0) return;
    const freqs = this.mood === "day" ? [98.0, 146.83] : [49.0, 73.42];
    const now = this.ctx.currentTime;
    this.padNodes.forEach((node, i) => {
      node.osc.frequency.setTargetAtTime(freqs[i] ?? freqs[0]!, now, 0.8);
      node.osc.type = this.mood === "day" ? "sine" : "triangle";
      node.gain.gain.setTargetAtTime(this.mood === "day" ? 0.035 : 0.055, now, 0.9);
    });
  }

  private stopPad(): void {
    for (const node of this.padNodes) {
      try {
        node.osc.stop();
      } catch {
        /* already stopped */
      }
    }
    this.padNodes = [];
  }

  private padChord(time: number, freqs: number[], dur: number, vol: number): void {
    if (!this.ctx || !this.music) return;
    for (const freq of freqs) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      osc.type = "sine";
      osc.frequency.value = freq;
      filter.type = "lowpass";
      filter.frequency.value = this.mood === "day" ? 900 : 420;
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.exponentialRampToValueAtTime(vol, time + 0.35);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.music);
      osc.start(time);
      osc.stop(time + dur + 0.05);
    }
  }

  private pluck(time: number, freq: number, dur: number, vol: number, dark = false): void {
    if (!this.ctx || !this.music) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    osc.type = dark ? "sine" : "triangle";
    osc.frequency.setValueAtTime(freq, time);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.985, time + dur);
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(dark ? 700 : 1800, time);
    filter.frequency.exponentialRampToValueAtTime(dark ? 240 : 520, time + dur);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(vol, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.music);
    osc.start(time);
    osc.stop(time + dur + 0.04);

    if (!dark) {
      const body = this.ctx.createOscillator();
      const bodyGain = this.ctx.createGain();
      body.type = "sine";
      body.frequency.value = freq * 0.5;
      bodyGain.gain.setValueAtTime(0.0001, time);
      bodyGain.gain.exponentialRampToValueAtTime(vol * 0.35, time + 0.02);
      bodyGain.gain.exponentialRampToValueAtTime(0.0001, time + dur * 0.8);
      body.connect(bodyGain);
      bodyGain.connect(this.music);
      body.start(time);
      body.stop(time + dur);
    }
  }

  private startFire(): void {
    if (!this.ctx || !this.sfx) return;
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
    this.fireGain.connect(this.sfx);
    this.fireSrc.start();
  }

  private startWind(): void {
    if (!this.ctx || !this.sfx) return;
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
    this.windGain.connect(this.sfx);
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
    if (!this.ctx || !this.sfx || this.muted) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.value = vol;
    g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
    o.connect(g);
    g.connect(this.sfx);
    o.start();
    o.stop(this.ctx.currentTime + dur);
  }

  private noiseBurst(dur: number, vol: number, freq: number): void {
    if (!this.ctx || !this.sfx || this.muted) return;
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
    g.connect(this.sfx);
    src.start();
  }
}
