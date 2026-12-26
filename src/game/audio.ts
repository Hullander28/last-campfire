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
  private silenced = false;
  private unlockBound = false;
  muted = false;
  started = false;

  constructor() {
    this.bindLifecycle();
    this.bindFirstGesture();
  }

  async unlock(): Promise<void> {
    if (this.started) {
      if (!this.silenced && this.ctx?.state === "suspended") await this.ctx.resume();
      if (!this.silenced) this.ensureMusic();
      return;
    }
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new Ctx();
    const compressor = this.ctx.createDynamicsCompressor();
    compressor.threshold.value = -18;
    compressor.knee.value = 12;
    compressor.ratio.value = 3.2;
    compressor.attack.value = 0.006;
    compressor.release.value = 0.18;
    compressor.connect(this.ctx.destination);

    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted || this.silenced ? 0 : 0.78;
    this.master.connect(compressor);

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
    if (!this.silenced) this.ensureMusic();
  }

  setMuted(m: boolean): void {
    this.muted = m;
    this.applyMasterGain(0.04);
  }

  setMood(mood: MusicMood): void {
    if (this.mood === mood) return;
    this.mood = mood;
    this.retunePad();
  }

  setFire(level: number): void {
    if (this.fireGain) this.fireGain.gain.value = Math.max(0, Math.min(1, level)) * 0.14;
  }

  setWind(level: number): void {
    if (this.windGain) this.windGain.gain.value = Math.max(0, Math.min(1, level)) * 0.12;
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

  sizzle(): void {
    this.noiseBurst(0.22, 0.18, 2400);
    this.blip(310, 0.12, 0.06, "triangle");
  }

  howl(): void {
    this.blip(220, 0.42, 0.12, "sawtooth");
    this.blip(164, 0.5, 0.1, "triangle");
  }

  splash(): void {
    this.noiseBurst(0.16, 0.16, 700);
    this.blip(240, 0.08, 0.07, "sine");
  }

  forge(): void {
    this.noiseBurst(0.1, 0.2, 1400);
    this.blip(180, 0.08, 0.1, "square");
  }

  debugState(): { started: boolean; muted: boolean; silenced: boolean; ctx: string; master: number; music: number } {
    return {
      started: this.started,
      muted: this.muted,
      silenced: this.silenced,
      ctx: this.ctx?.state ?? "none",
      master: this.master?.gain.value ?? 0,
      music: this.music?.gain.value ?? 0,
    };
  }

  private bindFirstGesture(): void {
    if (this.unlockBound || typeof window === "undefined") return;
    this.unlockBound = true;
    const unlock = (): void => {
      void this.unlock();
    };
    window.addEventListener("pointerdown", unlock, { capture: true });
    window.addEventListener("touchstart", unlock, { capture: true, passive: true });
    window.addEventListener("keydown", unlock, { capture: true });
  }

  private bindLifecycle(): void {
    if (typeof window === "undefined") return;
    document.addEventListener("visibilitychange", this.onVisibility);
    window.addEventListener("pagehide", this.onLeave);
    window.addEventListener("pageshow", this.onReturn);
    window.addEventListener("blur", this.onLeave);
    window.addEventListener("focus", this.onReturn);
  }

  private onVisibility = (): void => {
    if (document.hidden) this.leaveAudio();
    else this.returnAudio();
  };

  private onLeave = (): void => {
    this.leaveAudio();
  };

  private onReturn = (): void => {
    if (document.hidden) return;
    this.returnAudio();
  };

  private leaveAudio(): void {
    this.silenced = true;
    this.pauseMusicTimer();
    if (this.master && this.ctx) {
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setValueAtTime(0, now);
      this.master.gain.value = 0;
    }
    if (this.music && this.ctx) {
      const now = this.ctx.currentTime;
      this.music.gain.cancelScheduledValues(now);
      this.music.gain.setValueAtTime(0.0001, now);
      this.music.gain.value = 0.0001;
    }
    if (this.ctx && this.ctx.state === "running") void this.ctx.suspend();
  }

  private returnAudio(): void {
    this.silenced = false;
    if (!this.started || !this.ctx) return;
    const resume = (): void => {
      if (this.silenced || document.hidden) return;
      this.applyMasterGain(0.05);
      this.ensureMusic();
    };
    if (this.ctx.state === "suspended") {
      void this.ctx.resume().then(resume).catch(() => {
        /* next gesture will unlock */
      });
    }
    resume();
  }

  private applyMasterGain(ramp: number): void {
    if (!this.master || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    const target = this.muted || this.silenced ? 0 : 0.78;
    if (ramp <= 0) this.master.gain.setValueAtTime(target, now);
    else this.master.gain.setTargetAtTime(target, now, ramp);
  }

  private pauseMusicTimer(): void {
    if (this.musicTimer !== null) {
      window.clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private ensureMusic(): void {
    if (!this.ctx || !this.music || this.silenced || this.musicTimer !== null) return;
    const now = this.ctx.currentTime;
    this.music.gain.cancelScheduledValues(now);
    this.music.gain.setTargetAtTime(0.62, now, 0.55);
    this.startPad();
    this.nextNoteTime = now + 0.12;
    this.musicStep = 0;
    this.scheduleMusic();
  }

  private scheduleMusic(): void {
    if (!this.ctx || this.silenced) {
      this.musicTimer = null;
      return;
    }
    const lookAhead = 0.4;
    while (this.nextNoteTime < this.ctx.currentTime + lookAhead) {
      this.playMusicStep(this.musicStep, this.nextNoteTime);
      this.musicStep += 1;
      this.nextNoteTime += this.beatDur();
    }
    this.musicTimer = window.setTimeout(() => this.scheduleMusic(), 70);
  }

  private beatDur(): number {
    if (this.mood === "blizzard") return 0.56;
    if (this.mood === "night") return 0.5;
    return 0.36;
  }

  private playMusicStep(step: number, time: number): void {
    if (this.mood === "day") this.playDayStep(step, time);
    else this.playNightStep(step, time);
  }

  private playDayStep(step: number, time: number): void {
    const chords = [
      { bass: 98.0, tones: [196.0, 246.94, 293.66, 392.0], melody: [392.0, 440.0, 493.88, 587.33] },
      { bass: 87.31, tones: [174.61, 220.0, 261.63, 349.23], melody: [349.23, 392.0, 440.0, 523.25] },
      { bass: 82.41, tones: [164.81, 196.0, 246.94, 329.63], melody: [329.63, 392.0, 440.0, 493.88] },
      { bass: 73.42, tones: [146.83, 185.0, 220.0, 293.66], melody: [293.66, 369.99, 440.0, 493.88] },
    ];
    const chord = chords[Math.floor(step / 8) % chords.length]!;
    const beat = step % 8;
    if (beat === 0 || beat === 4) this.bass(time, chord.bass, 0.7, 0.26);
    if (beat === 0) this.padChord(time, chord.tones.slice(0, 3), 2.6, 0.09);
    const arp = chord.tones[beat % chord.tones.length]!;
    this.guitar(time, arp, 0.42, beat % 2 === 0 ? 0.2 : 0.16);
    if (beat === 2 || beat === 5 || (beat === 7 && step % 16 < 8)) {
      const note = chord.melody[(step + beat) % chord.melody.length]!;
      this.guitar(time + 0.02, note, 0.55, 0.22, true);
    }
    if (beat === 6) this.guitar(time, chord.tones[1]! * 2, 0.28, 0.14);
  }

  private playNightStep(step: number, time: number): void {
    const storm = this.mood === "blizzard";
    const chords = [
      { bass: 73.42, tones: [146.83, 174.61, 220.0], melody: [293.66, 349.23, 329.63, 261.63] },
      { bass: 65.41, tones: [130.81, 155.56, 196.0], melody: [261.63, 311.13, 293.66, 246.94] },
      { bass: 58.27, tones: [116.54, 146.83, 174.61], melody: [233.08, 293.66, 261.63, 220.0] },
      { bass: 69.3, tones: [138.59, 174.61, 207.65], melody: [277.18, 349.23, 311.13, 246.94] },
    ];
    const chord = chords[Math.floor(step / 8) % chords.length]!;
    const beat = step % 8;
    if (beat === 0) {
      this.bass(time, chord.bass, storm ? 1.15 : 0.95, 0.28);
      this.padChord(time, chord.tones, storm ? 3.8 : 3.3, storm ? 0.11 : 0.095);
    }
    if (beat === 4) this.bass(time, chord.bass * 1.5, 0.7, 0.18);
    if (beat === 1 || beat === 3 || beat === 6) {
      this.lowString(time, chord.tones[beat % chord.tones.length]!, 0.85, 0.16);
    }
    if (beat === 2 || beat === 5 || (beat === 7 && Math.random() < 0.7)) {
      const note = chord.melody[(step + (storm ? 1 : 0)) % chord.melody.length]!;
      this.guitar(time, note, storm ? 0.72 : 0.64, storm ? 0.2 : 0.18, true);
    }
  }

  private startPad(): void {
    if (!this.ctx || !this.music) return;
    this.stopPad();
    const freqs = this.mood === "day" ? [98.0, 146.83, 196.0] : [49.0, 73.42, 110.0];
    for (const freq of freqs) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      osc.type = this.mood === "day" ? "triangle" : "sine";
      osc.frequency.value = freq;
      filter.type = "lowpass";
      filter.frequency.value = this.mood === "day" ? 920 : 380;
      gain.gain.value = this.mood === "day" ? 0.07 : 0.09;
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.music);
      osc.start();
      this.padNodes.push({ osc, gain });
    }
  }

  private retunePad(): void {
    if (!this.ctx || this.padNodes.length === 0) return;
    const freqs = this.mood === "day" ? [98.0, 146.83, 196.0] : [49.0, 73.42, 110.0];
    const now = this.ctx.currentTime;
    this.padNodes.forEach((node, i) => {
      node.osc.frequency.setTargetAtTime(freqs[i] ?? freqs[0]!, now, 0.8);
      node.osc.type = this.mood === "day" ? "triangle" : "sine";
      node.gain.gain.setTargetAtTime(this.mood === "day" ? 0.07 : 0.095, now, 0.9);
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
      filter.frequency.value = this.mood === "day" ? 1100 : 460;
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.exponentialRampToValueAtTime(vol, time + 0.28);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.music);
      osc.start(time);
      osc.stop(time + dur + 0.05);
    }
  }

  private guitar(time: number, freq: number, dur: number, vol: number, melody = false): void {
    if (!this.ctx || !this.music) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    osc.type = melody ? "triangle" : "sawtooth";
    osc.frequency.setValueAtTime(freq, time);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.992, time + dur);
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(melody ? 2400 : 1650, time);
    filter.frequency.exponentialRampToValueAtTime(melody ? 620 : 380, time + dur);
    filter.Q.value = 0.8;
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(vol, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(vol * 0.42, time + dur * 0.28);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.music);
    osc.start(time);
    osc.stop(time + dur + 0.04);

    const body = this.ctx.createOscillator();
    const bodyGain = this.ctx.createGain();
    body.type = "sine";
    body.frequency.value = freq * 0.5;
    bodyGain.gain.setValueAtTime(0.0001, time);
    bodyGain.gain.exponentialRampToValueAtTime(vol * 0.38, time + 0.018);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, time + dur * 0.85);
    body.connect(bodyGain);
    bodyGain.connect(this.music);
    body.start(time);
    body.stop(time + dur);

    const pick = this.ctx.createBufferSource();
    pick.buffer = this.noiseBuffer(0.03);
    const pickFilter = this.ctx.createBiquadFilter();
    pickFilter.type = "bandpass";
    pickFilter.frequency.value = melody ? 2800 : 1900;
    const pickGain = this.ctx.createGain();
    pickGain.gain.setValueAtTime(vol * 0.22, time);
    pickGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.035);
    pick.connect(pickFilter);
    pickFilter.connect(pickGain);
    pickGain.connect(this.music);
    pick.start(time);
  }

  private bass(time: number, freq: number, dur: number, vol: number): void {
    if (!this.ctx || !this.music) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, time);
    filter.type = "lowpass";
    filter.frequency.value = 420;
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(vol, time + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.music);
    osc.start(time);
    osc.stop(time + dur + 0.04);

    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = "sine";
    sub.frequency.value = freq * 0.5;
    subGain.gain.setValueAtTime(0.0001, time);
    subGain.gain.exponentialRampToValueAtTime(vol * 0.55, time + 0.03);
    subGain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    sub.connect(subGain);
    subGain.connect(this.music);
    sub.start(time);
    sub.stop(time + dur + 0.02);
  }

  private lowString(time: number, freq: number, dur: number, vol: number): void {
    if (!this.ctx || !this.music) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    osc.type = "sawtooth";
    osc.frequency.value = freq;
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(540, time);
    filter.frequency.exponentialRampToValueAtTime(180, time + dur);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(vol, time + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.music);
    osc.start(time);
    osc.stop(time + dur + 0.04);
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
    this.fireGain.gain.value = 0.08;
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
    this.windGain.gain.value = 0.03;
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
    if (!this.ctx || !this.sfx || this.muted || this.silenced) return;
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
    if (!this.ctx || !this.sfx || this.muted || this.silenced) return;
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
